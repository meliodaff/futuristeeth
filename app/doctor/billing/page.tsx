import BillingActionCards from "./_components/BillingActionCards";
import BillingInsightsCards from "./_components/BillingInsightsCards";
import BillingRecordsTable from "./_components/BillingRecordsTable";
import { BillRecord } from "./_components/billingUtils";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { unstable_noStore as noStore } from "next/cache";

const BILLING_CACHE_TTL_MS = 60_000;
const billingCache = new Map<
  string,
  { expiresAt: number; data: BillRecord[] }
>();
const billingRequestInFlight = new Map<string, Promise<BillRecord[]>>();

export default async function BillingPage() {
  noStore();
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let bills: BillRecord[] = [];
  let errorMessage: string | null = null;

  const cacheKey = `doctor-billing|${user?.id || "anonymous"}`;
  const now = Date.now();
  const cachedBills = billingCache.get(cacheKey);

  if (cachedBills && cachedBills.expiresAt > now) {
    bills = cachedBills.data;
  } else {
    if (!billingRequestInFlight.has(cacheKey)) {
      const request = (async () => {
        const { data, error } = await supabase
          .from("bills")
          .select("*")
          .order("issued_at", { ascending: false })
          .limit(200);

        if (error) {
          throw error;
        }

        return (data as BillRecord[] | null) ?? [];
      })();

      billingRequestInFlight.set(cacheKey, request);
      request.finally(() => {
        billingRequestInFlight.delete(cacheKey);
      });
    }

    try {
      bills = await billingRequestInFlight.get(cacheKey)!;
      billingCache.set(cacheKey, {
        expiresAt: Date.now() + BILLING_CACHE_TTL_MS,
        data: bills,
      });

      if (billingCache.size > 200) {
        for (const [key, value] of billingCache.entries()) {
          if (value.expiresAt <= Date.now()) {
            billingCache.delete(key);
          }
        }
      }
    } catch (error) {
      errorMessage =
        error instanceof Error
          ? error.message
          : "Failed to load billing records.";
      bills = cachedBills?.data ?? [];
    }
  }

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

      <BillingActionCards />
      <BillingInsightsCards bills={bills} />

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
          Failed to load billing records: {errorMessage}
        </div>
      )}

      {/* <BillingRecordsTable bills={bills} /> */}
    </div>
  );
}
