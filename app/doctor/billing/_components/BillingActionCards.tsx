import Link from "next/link";
import { IoArrowForward } from "react-icons/io5";

export default function BillingActionCards() {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
      <Link
        href="/doctor/pos"
        className="group rounded-2xl border border-emerald-200 bg-linear-to-br from-emerald-500 via-emerald-500 to-teal-500 p-5 text-white shadow-sm transition-transform hover:-translate-y-0.5"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-50/90">
          Billing Action
        </p>
        <h2 className="mt-3 text-xl font-bold">Launch POS</h2>
        <p className="mt-2 text-sm text-emerald-50/90">
          Open the point-of-sale workspace to create charges and process
          walk-in transactions.
        </p>
        <div className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-white">
          <span>Open POS</span>
          <IoArrowForward className="text-base transition-transform group-hover:translate-x-0.5" />
        </div>
      </Link>

      <a
        href="#invoice-vault"
        className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-transform hover:-translate-y-0.5"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
          Billing Records
        </p>
        <h2 className="mt-3 text-xl font-bold text-slate-900">
          Invoice Vault
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Jump to the full invoice list to review bill IDs, due dates, and
          payment status.
        </p>
        <div className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
          <span>View invoices</span>
          <IoArrowForward className="text-base transition-transform group-hover:translate-x-0.5" />
        </div>
      </a>

      <a
        href="#payments-summary"
        className="group rounded-2xl border border-amber-200 bg-linear-to-br from-amber-50 to-white p-5 shadow-sm transition-transform hover:-translate-y-0.5"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">
          Collections
        </p>
        <h2 className="mt-3 text-xl font-bold text-slate-900">Payments</h2>
        <p className="mt-2 text-sm text-slate-600">
          Review billed, paid, and outstanding totals to track collection
          performance.
        </p>
        <div className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
          <span>Check totals</span>
          <IoArrowForward className="text-base transition-transform group-hover:translate-x-0.5" />
        </div>
      </a>
    </div>
  );
}
