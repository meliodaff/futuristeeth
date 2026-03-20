import BillingActionCards from "./_components/BillingActionCards";
import BillingInsightsCards from "./_components/BillingInsightsCards";
import BillingRecordsTable from "./_components/BillingRecordsTable";
import { BillRecord } from "./_components/billingUtils";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function BillingPage() {
  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .from("bills")
    .select("*")
    .order("issued_at", { ascending: false })
    .limit(200);

  const bills = (data as BillRecord[] | null) ?? [];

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

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
          Failed to load billing records: {error.message}
        </div>
      )}

      {/* <BillingRecordsTable bills={bills} /> */}
    </div>
  );
}
