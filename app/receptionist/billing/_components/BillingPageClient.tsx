"use client";

import { useCallback, useEffect, useState } from "react";
import BillingActionCards from "./BillingActionCards";
import BillingInsightsCards from "./BillingInsightsCards";
import type { BillRecord } from "./billingUtils";
import type { BillingPageData } from "../queries/getBillingPageData";

const BILLING_CACHE_TTL_MS = 60_000;
const RECEPTIONIST_BILLING_CACHE_INVALIDATION_KEY =
  "receptionist-billing-cache-invalidated";
const RECEPTIONIST_BILLING_OPTIMISTIC_UPDATE_EVENT =
  "receptionist-billing-optimistic-update";

const EMPTY_BILLING_DATA: BillingPageData = {
  bills: [],
  todaysSales: 0,
  invoicesToday: 0,
  recordCount: 0,
};

let billingCache = new Map<
  string,
  { expiresAt: number; data: BillingPageData }
>();
let billingRequestInFlight = new Map<string, Promise<BillingPageData>>();

type BillingOptimisticUpdate =
  | {
      cacheKey: string;
      type: "upsert";
      bill: BillRecord;
    }
  | {
      cacheKey: string;
      type: "remove";
      billId: string;
    };

function mergeBillingCache(cacheKey: string, data: BillingPageData) {
  billingCache.set(cacheKey, {
    expiresAt: Date.now() + BILLING_CACHE_TTL_MS,
    data,
  });
}

function recomputeBillingMetrics(bills: BillRecord[]): BillingPageData {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const todaysBills = bills.filter((bill) => {
    if (!bill.issued_at) {
      return false;
    }

    const issuedAt = new Date(bill.issued_at);
    return issuedAt >= today && issuedAt < tomorrow;
  });

  const todaysSales = todaysBills.reduce((sum, bill) => {
    const total = typeof bill.total_amount === "number" ? bill.total_amount : 0;
    return sum + total;
  }, 0);

  return {
    bills,
    todaysSales,
    invoicesToday: todaysBills.length,
    recordCount: bills.length,
  };
}

function applyOptimisticBillingUpdate(
  existing: BillingPageData,
  payload: BillingOptimisticUpdate,
): BillingPageData {
  if (payload.type === "remove") {
    const nextBills = existing.bills.filter(
      (bill) => bill.bill_id !== payload.billId,
    );
    return recomputeBillingMetrics(nextBills);
  }

  const billId = payload.bill.bill_id;
  if (!billId) {
    return existing;
  }

  const exists = existing.bills.some((bill) => bill.bill_id === billId);
  const nextBills = exists
    ? existing.bills.map((bill) =>
        bill.bill_id === billId ? { ...bill, ...payload.bill } : bill,
      )
    : [payload.bill, ...existing.bills];

  return recomputeBillingMetrics(nextBills);
}

async function fetchBillingDashboardData(): Promise<BillingPageData> {
  const response = await fetch("/api/receptionist/billing/dashboard", {
    method: "GET",
    cache: "no-store",
  });

  const payload = (await response.json()) as {
    success?: boolean;
    data?: BillingPageData;
    error?: string;
  };

  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.error || "Failed to load billing records.");
  }

  return payload.data;
}

export function invalidateReceptionistBillingCache(cacheKey?: string) {
  if (cacheKey) {
    billingCache.delete(cacheKey);
    billingRequestInFlight.delete(cacheKey);
  } else {
    billingCache.clear();
    billingRequestInFlight.clear();
  }

  if (typeof window !== "undefined") {
    localStorage.setItem(
      RECEPTIONIST_BILLING_CACHE_INVALIDATION_KEY,
      Date.now().toString(),
    );
  }
}

export function optimisticallyUpsertReceptionistBill(
  cacheKey: string,
  bill: BillRecord,
) {
  const existing = billingCache.get(cacheKey)?.data || EMPTY_BILLING_DATA;
  const nextData = applyOptimisticBillingUpdate(existing, {
    cacheKey,
    type: "upsert",
    bill,
  });

  mergeBillingCache(cacheKey, nextData);

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<BillingOptimisticUpdate>(
        RECEPTIONIST_BILLING_OPTIMISTIC_UPDATE_EVENT,
        {
          detail: {
            cacheKey,
            type: "upsert",
            bill,
          },
        },
      ),
    );
  }
}

export function optimisticallyRemoveReceptionistBill(
  cacheKey: string,
  billId: string,
) {
  const existing = billingCache.get(cacheKey)?.data || EMPTY_BILLING_DATA;
  const nextData = applyOptimisticBillingUpdate(existing, {
    cacheKey,
    type: "remove",
    billId,
  });

  mergeBillingCache(cacheKey, nextData);

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<BillingOptimisticUpdate>(
        RECEPTIONIST_BILLING_OPTIMISTIC_UPDATE_EVENT,
        {
          detail: {
            cacheKey,
            type: "remove",
            billId,
          },
        },
      ),
    );
  }
}

type Props = {
  cacheKey: string;
  initialData: BillingPageData;
};

export default function BillingPageClient({ cacheKey, initialData }: Props) {
  const [data, setData] = useState<BillingPageData>(initialData);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadData = useCallback(
    async ({ forceRefresh = false }: { forceRefresh?: boolean } = {}) => {
      const now = Date.now();
      const cached = billingCache.get(cacheKey);
      const hasFreshCache = !forceRefresh && cached && cached.expiresAt > now;

      if (hasFreshCache && cached) {
        setData(cached.data);
        return;
      }

      setErrorMessage(null);

      try {
        if (!billingRequestInFlight.has(cacheKey)) {
          const request = fetchBillingDashboardData();
          billingRequestInFlight.set(cacheKey, request);
          request.finally(() => {
            billingRequestInFlight.delete(cacheKey);
          });
        }

        const freshData = await billingRequestInFlight.get(cacheKey)!;
        mergeBillingCache(cacheKey, freshData);
        setData(freshData);
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Failed to load billing records.";
        setErrorMessage(message);

        if (!cached) {
          setData(EMPTY_BILLING_DATA);
        }
      }
    },
    [cacheKey],
  );

  useEffect(() => {
    mergeBillingCache(cacheKey, initialData);
    void loadData();
  }, [cacheKey, initialData, loadData]);

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key !== RECEPTIONIST_BILLING_CACHE_INVALIDATION_KEY) {
        return;
      }

      billingCache.delete(cacheKey);
      billingRequestInFlight.delete(cacheKey);
      void loadData({ forceRefresh: true });
    };

    const handleOptimisticUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<BillingOptimisticUpdate>;
      const payload = customEvent.detail;
      if (!payload || payload.cacheKey !== cacheKey) {
        return;
      }

      setData((previous) => {
        const next = applyOptimisticBillingUpdate(previous, payload);
        mergeBillingCache(cacheKey, next);
        return next;
      });
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener(
      RECEPTIONIST_BILLING_OPTIMISTIC_UPDATE_EVENT,
      handleOptimisticUpdate,
    );

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener(
        RECEPTIONIST_BILLING_OPTIMISTIC_UPDATE_EVENT,
        handleOptimisticUpdate,
      );
    };
  }, [cacheKey, loadData]);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900">
          Billing
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-1">
          Track invoice status, collections, and outstanding balances
        </p>
      </div>

      <BillingActionCards
        todaysSales={data.todaysSales}
        invoicesToday={data.invoicesToday}
        recordCount={data.recordCount}
      />
      <BillingInsightsCards bills={data.bills} />

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
          Failed to load billing records: {errorMessage}
        </div>
      )}
    </div>
  );
}
