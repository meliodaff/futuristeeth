import BillingActionCards from "./_components/BillingActionCards";
import BillingRecordsTable from "./_components/BillingRecordsTable";
import BillingSummaryCards from "./_components/BillingSummaryCards";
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

  const totals = bills.reduce(
    (acc, row) => {
      const totalAmount =
        typeof row.total_amount === "number" ? row.total_amount : 0;
      const amountPaid =
        typeof row.amount_paid === "number" ? row.amount_paid : 0;
      const balance = Math.max(totalAmount - amountPaid, 0);

      acc.billed += totalAmount;
      acc.paid += amountPaid;
      acc.outstanding += balance;

      return acc;
    },
    { billed: 0, paid: 0, outstanding: 0 },
  );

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

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
          Failed to load billing records: {error.message}
        </div>
      )}

      <BillingSummaryCards totals={totals} />
      <BillingRecordsTable bills={bills} />
    </div>
  );
}
