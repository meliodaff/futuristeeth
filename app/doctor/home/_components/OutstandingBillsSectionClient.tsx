"use client";

import { useEffect, useState } from "react";
import OutstandingBills from "./OutstandingBills";

type OutstandingBillRow = {
  bill_id: string;
  display_id?: string;
  patient_name: string;
  appointment_type: string;
  amount_due: number;
  total_amount: number;
  amount_paid: number;
  payment_status: string;
  days_old: number;
  issued_at?: string | null;
};

const OUTSTANDING_BILLS_TTL_MS = 60_000;

let outstandingBillsCache = new Map<
  string,
  {
    data: OutstandingBillRow[];
    fetchedAt: number;
  }
>();
let outstandingBillsRequestInFlight = new Map<
  string,
  Promise<OutstandingBillRow[]>
>();

export default function OutstandingBillsSectionClient() {
  const [data, setData] = useState<OutstandingBillRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadOutstandingBills = async () => {
      const cacheKey = "home|outstanding-bills";
      const cachedEntry = outstandingBillsCache.get(cacheKey);
      const hasFreshCache =
        !!cachedEntry &&
        cachedEntry.fetchedAt + OUTSTANDING_BILLS_TTL_MS > Date.now();
      const hasLoadedData = data.length > 0;
      const shouldShowLoading = !hasLoadedData;

      if (shouldShowLoading) {
        setLoading(true);
      }

      try {
        if (hasFreshCache && cachedEntry) {
          setData(cachedEntry.data);
          setLoading(false);
          return;
        }

        if (!outstandingBillsRequestInFlight.has(cacheKey)) {
          const request = fetch(
            "/api/billing/outstanding-bills",
            {
              method: "GET",
              cache: "no-store",
            },
          ).then(async (res): Promise<OutstandingBillRow[]> => {
            if (!res.ok) throw new Error("Failed to fetch outstanding bills");
            return res.json();
          });

          outstandingBillsRequestInFlight.set(cacheKey, request);
          request.finally(() => {
            outstandingBillsRequestInFlight.delete(cacheKey);
          });
        }

        const bills = await outstandingBillsRequestInFlight.get(cacheKey)!;
        outstandingBillsCache.set(cacheKey, {
          data: bills,
          fetchedAt: Date.now(),
        });

        setData(bills);
      } catch (err) {
        console.error("Failed to load outstanding bills:", err);
        if (shouldShowLoading) {
          setData([]);
        }
      } finally {
        if (shouldShowLoading) {
          setLoading(false);
        }
      }
    };

    void loadOutstandingBills();
  }, []);

  return <OutstandingBills bills={data} loading={loading} />;
}
