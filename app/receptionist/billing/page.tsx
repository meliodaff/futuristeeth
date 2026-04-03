import BillingActionCards from "./_components/BillingActionCards";
import BillingInsightsCards from "./_components/BillingInsightsCards";
import BillingRecordsTable from "./_components/BillingRecordsTable";
import { BillRecord } from "./_components/billingUtils";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const BILLING_CACHE_TTL_MS = 60_000;
type BillingPageData = {
  bills: BillRecord[];
  todaysSales: number;
  invoicesToday: number;
  recordCount: number;
};

const billingCache = new Map<
  string,
  { expiresAt: number; data: BillingPageData }
>();
const billingRequestInFlight = new Map<string, Promise<BillingPageData>>();

export default async function BillingPage() {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let bills: BillRecord[] = [];
  let todaysSales = 0;
  let invoicesToday = 0;
  let recordCount = 0;
  let errorMessage: string | null = null;

  const cacheKey = `receptionist-billing|${user?.id || "anonymous"}`;
  const now = Date.now();
  const cachedBills = billingCache.get(cacheKey);

  if (cachedBills && cachedBills.expiresAt > now) {
    bills = cachedBills.data.bills;
    todaysSales = cachedBills.data.todaysSales;
    invoicesToday = cachedBills.data.invoicesToday;
    recordCount = cachedBills.data.recordCount;
  } else {
    if (!billingRequestInFlight.has(cacheKey)) {
      const request = (async () => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const [{ data, error }, { count, error: countError }] =
          await Promise.all([
            supabase
              .from("bills")
              .select("*")
              .order("issued_at", { ascending: false })
              .limit(200),
            supabase.from("payments").select("*", { count: "exact", head: true }),
          ]);

        if (error) {
          throw error;
        }
        if (countError) {
          throw countError;
        }

        const resolvedBills = (data as BillRecord[] | null) ?? [];
        const todaysBills = resolvedBills.filter((bill) => {
          if (!bill.issued_at) {
            return false;
          }
          const issuedAt = new Date(bill.issued_at);
          return issuedAt >= today && issuedAt < tomorrow;
        });

        const resolvedTodaySales = todaysBills.reduce((sum, bill) => {
          const total = typeof bill.total_amount === "number" ? bill.total_amount : 0;
          return sum + total;
        }, 0);

        return {
          bills: resolvedBills,
          todaysSales: resolvedTodaySales,
          invoicesToday: todaysBills.length,
          recordCount: typeof count === "number" ? count : 0,
        };
      })();

      billingRequestInFlight.set(cacheKey, request);
      request.finally(() => {
        billingRequestInFlight.delete(cacheKey);
      });
    }

    try {
      const resolvedData = await billingRequestInFlight.get(cacheKey)!;
      bills = resolvedData.bills;
      todaysSales = resolvedData.todaysSales;
      invoicesToday = resolvedData.invoicesToday;
      recordCount = resolvedData.recordCount;
      billingCache.set(cacheKey, {
        expiresAt: Date.now() + BILLING_CACHE_TTL_MS,
        data: resolvedData,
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
      bills = cachedBills?.data.bills ?? [];
      todaysSales = cachedBills?.data.todaysSales ?? 0;
      invoicesToday = cachedBills?.data.invoicesToday ?? 0;
      recordCount = cachedBills?.data.recordCount ?? 0;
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

      <BillingActionCards
        todaysSales={todaysSales}
        invoicesToday={invoicesToday}
        recordCount={recordCount}
      />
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
