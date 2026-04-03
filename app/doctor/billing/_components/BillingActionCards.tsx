import Link from "next/link";
import { IoArrowForward } from "react-icons/io5";
import { FaStore, FaFileInvoice, FaClockRotateLeft } from "react-icons/fa6";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { unstable_noStore as noStore } from "next/cache";

const formatAmount = (amount: number) => {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(amount);
};

export default async function BillingActionCards() {
  noStore();
  try {
    const supabase = await createServerSupabaseClient();

    // Get today's date range
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Fetch all bills for today
    const { data: todayBills = [], error: billsError } = await supabase
      .from("bills")
      .select("total_amount, issued_at")
      .gte("issued_at", today.toISOString())
      .lt("issued_at", tomorrow.toISOString());

    // Fetch total payments count
    const { count: totalRecords, error: countError } = await supabase
      .from("payments")
      .select("*", { count: "exact", head: true });

    if (billsError || countError) {
      console.error("Error fetching billing data:", billsError || countError);
    }

    const todaysSales = Array.isArray(todayBills)
      ? todayBills.reduce(
          (sum, bill) =>
            sum +
            (typeof bill.total_amount === "number" ? bill.total_amount : 0),
          0,
        )
      : 0;

    const invoicesToday = Array.isArray(todayBills) ? todayBills.length : 0;
    const recordCount = typeof totalRecords === "number" ? totalRecords : 0;

    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Link
          href="/doctor/billing/pos"
          className="rounded-xl border border-gray-300 bg-white p-5 shadow-sm py-10"
        >
          <div className="flex justify-between items-start">
            <div className="bg-gray-100 border border-gray-300 rounded-xl p-3">
              <FaStore className="text-black text-4xl" />
            </div>
            <span className="text-xs font-bold uppercase tracking-widest text-black bg-gray-100 border border-gray-300 rounded-full px-3 py-1">
              POS SYSTEM
            </span>
          </div>
          <h2 className="mt-4 text-xl font-bold text-black">Launch POS</h2>
          <p className="mt-2 text-sm text-gray-700">
            Quick checkout for walk-ins
          </p>
          <div className="mt-4 pt-4 border-t border-gray-300">
            <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
              Today's Sales
            </p>
            <p className="mt-1 text-2xl font-bold text-black">
              {formatAmount(todaysSales)}
            </p>
          </div>
        </Link>

        <Link
          href="/doctor/billing/invoices"
          className="rounded-xl border border-gray-300 bg-white p-5 shadow-sm py-10"
        >
          <div className="flex justify-between items-start">
            <div className="bg-gray-100 border border-gray-300 rounded-xl p-3">
              <FaFileInvoice className="text-black text-4xl" />
            </div>
            <span className="text-xs font-bold uppercase tracking-widest text-black bg-gray-100 border border-gray-300 rounded-full px-3 py-1">
              RECORDS
            </span>
          </div>
          <h2 className="mt-4 text-xl font-bold text-black">Invoice Vault</h2>
          <p className="mt-2 text-sm text-gray-700">View all transactions</p>
          <div className="mt-4 pt-4 border-t border-gray-300">
            <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
              Generated Today
            </p>
            <p className="mt-1 text-2xl font-bold text-black">
              {invoicesToday}
            </p>
          </div>
        </Link>

        <Link
          href="/doctor/billing/payments-history"
          className="rounded-xl border border-gray-300 bg-white p-5 shadow-sm py-10"
        >
          <div className="flex justify-between items-start">
            <div className="bg-gray-100 border border-gray-300 rounded-xl p-3">
              <FaClockRotateLeft className="text-black text-4xl" />
            </div>
            <span className="text-xs font-bold uppercase tracking-widest text-black bg-gray-100 border border-gray-300 rounded-full px-3 py-1">
              HISTORY
            </span>
          </div>
          <h2 className="mt-4 text-xl font-bold text-black">Payments</h2>
          <p className="mt-2 text-sm text-gray-700">
            Check all payment history
          </p>
          <div className="mt-4 pt-4 border-t border-gray-300">
            <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
              Total Records
            </p>
            <p className="mt-1 text-2xl font-bold text-black">{recordCount}</p>
          </div>
        </Link>
      </div>
    );
  } catch (error) {
    console.error("Error rendering BillingActionCards:", error);
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-gray-300 bg-white p-4">
          <p className="text-sm text-black">Failed to load billing data</p>
        </div>
        <div className="rounded-lg border border-gray-300 bg-white p-4">
          <p className="text-sm text-black">Failed to load billing data</p>
        </div>
        <div className="rounded-lg border border-gray-300 bg-white p-4">
          <p className="text-sm text-black">Failed to load billing data</p>
        </div>
      </div>
    );
  }
}
