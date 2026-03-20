import Link from "next/link";
import { IoArrowForward } from "react-icons/io5";
import { FaStore, FaFileInvoice, FaClockRotateLeft } from "react-icons/fa6";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const formatAmount = (amount: number) => {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(amount);
};

export default async function BillingActionCards() {
  const supabase = await createServerSupabaseClient();

  // Get today's date range
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  // Fetch all bills for today
  const { data: todayBills = [] } = await supabase
    .from("bills")
    .select("total_amount, issued_at")
    .gte("issued_at", today.toISOString())
    .lt("issued_at", tomorrow.toISOString());

  // Fetch total bills count
  const { count: totalRecords } = await supabase
    .from("bills")
    .select("*", { count: "exact", head: true });

  const todaysSales = todayBills.reduce(
    (sum, bill) =>
      sum + (typeof bill.total_amount === "number" ? bill.total_amount : 0),
    0,
  );

  const invoicesToday = todayBills.length;

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <Link
        href="/doctor/billing/pos"
        className="group rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:bg-slate-50"
      >
        <div className="flex justify-between items-center">
          <div className="bg-slate-100 border border-slate-200 rounded-lg p-2">
            <FaStore className="text-emerald-600 text-3xl" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 border border-slate-200 rounded px-2 py-1">
            POS SYSTEM
          </p>
        </div>
        <h2 className="mt-2 text-lg font-bold text-slate-900">Launch POS</h2>
        <p className="mt-1 text-sm text-slate-600">
          Quick checkout for walk-ins
        </p>
        <div className="mt-3 pt-3 border-t border-slate-200">
          <p className="text-xs text-slate-500">Today's Sales</p>
          <p className="text-lg font-semibold text-slate-900">
            {formatAmount(todaysSales)}
          </p>
        </div>
      </Link>

      <a
        href="#invoice-vault"
        className="group rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:bg-slate-50"
      >
        <div className="flex justify-between items-center">
          <div className="bg-slate-100 border border-slate-200 rounded-lg p-2">
            <FaFileInvoice className="text-emerald-600 text-3xl" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 border border-slate-200 rounded px-2 py-1">
            RECORDS
          </p>
        </div>
        <h2 className="mt-2 text-lg font-bold text-slate-900">Invoice Vault</h2>
        <p className="mt-1 text-sm text-slate-600">View all transactions</p>
        <div className="mt-3 pt-3 border-t border-slate-200">
          <p className="text-xs text-slate-500">Generated Today</p>
          <p className="text-lg font-semibold text-slate-900">
            {invoicesToday}
          </p>
        </div>
      </a>

      <a
        href="#payments-summary"
        className="group rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:bg-slate-50"
      >
        <div className="flex justify-between items-center">
          <div className="bg-slate-100 border border-slate-200 rounded-lg p-2">
            <FaClockRotateLeft className="text-emerald-600 text-3xl" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 border border-slate-200 rounded px-2 py-1">
            HISTORY
          </p>
        </div>
        <h2 className="mt-2 text-lg font-bold text-slate-900">Payments</h2>
        <p className="mt-1 text-sm text-slate-600">Check all payment history</p>
        <div className="mt-3 pt-3 border-t border-slate-200">
          <p className="text-xs text-slate-500">Total Records</p>
          <p className="text-lg font-semibold text-slate-900">
            {totalRecords ?? 0}
          </p>
        </div>
      </a>
    </div>
  );
}
