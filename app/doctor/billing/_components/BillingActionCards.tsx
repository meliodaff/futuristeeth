import Link from "next/link";
import { FaStore, FaFileInvoice, FaClockRotateLeft } from "react-icons/fa6";

const formatAmount = (amount: number) => {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(amount);
};

type BillingActionCardsProps = {
  todaysSales: number;
  invoicesToday: number;
  recordCount: number;
};

export default function BillingActionCards({
  todaysSales,
  invoicesToday,
  recordCount,
}: BillingActionCardsProps) {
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
}
