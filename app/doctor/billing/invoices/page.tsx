import Link from "next/link";
import { IoArrowBack } from "react-icons/io5";
import InvoiceTableClient from "./_components/InvoiceTableClient";
import BillingSummaryCards from "../_components/BillingSummaryCards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { BillRecord } from "../_components/billingUtils";

export default async function InvoiceVaultPage() {
  const supabase = await createServerSupabaseClient();

  const { data: bills = [], error } = await supabase
    .from("bills")
    .select("*, patients(first_name, last_name), appointments(type)")
    .order("issued_at", { ascending: false })
    .limit(500);

  if (error) {
    console.error("Error fetching invoices:", error);
  }

  const invoices = (bills as BillRecord[]) || [];
  const totals = invoices.reduce(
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
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3 mb-2"></div>
          <Link
            href="/doctor/billing"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
          >
            <IoArrowBack className="text-base" />
            <span>Back to Billing & Payments</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-black">
          Failed to load invoices: {error.message}
        </div>
      )}

      <BillingSummaryCards totals={totals} />

      {/* Invoice Table */}
      <InvoiceTableClient invoices={invoices} />
    </div>
  );
}
