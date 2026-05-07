import Link from "next/link";
import { FaExclamationTriangle, FaFileInvoiceDollar } from "react-icons/fa";
import { LuPhilippinePeso } from "react-icons/lu";
import type { OutstandingBillRow } from "./types";
import { computeTotalOutstanding, sortOutstandingBills } from "./utils";

function formatCurrency(value: number): string {
  return "₱" + value.toLocaleString("en-PH", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function formatType(type: string): string {
  return type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

type Props = {
  bills: OutstandingBillRow[];
  totalCount: number;
};

export default function OutstandingBillsSection({ bills, totalCount }: Props) {
  const sorted = sortOutstandingBills(bills);
  const displayed = sorted.slice(0, 10);
  const totalOutstanding = computeTotalOutstanding(bills);
  const clinicMonthName = new Intl.DateTimeFormat("en-US", {
    month: "long",
    timeZone: "Asia/Manila",
  }).format(new Date());

  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
          <LuPhilippinePeso className="text-red-500 text-lg" />
          Outstanding Bills ({clinicMonthName})
        </h2>
        <Link
          href="/receptionist/billing/invoices"
          className="text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors"
        >
          View All →
        </Link>
      </div>

      {/* Total Outstanding Banner — teal-tinted for receptionist vs red-only for doctor */}
      <div className="bg-gradient-to-r from-slate-50 to-red-50 border border-red-200 rounded-xl p-4 mb-4">
        <p className="text-xs font-semibold text-red-600 uppercase tracking-wide mb-1">Total Outstanding</p>
        <p className="text-3xl font-bold text-red-800">{formatCurrency(totalOutstanding)}</p>
        {displayed.length > 0 && (
          <p className="text-xs text-red-500 mt-1">{displayed.length} unpaid bill{displayed.length !== 1 ? "s" : ""}</p>
        )}
      </div>

      {/* Bill Cards */}
      <div className="space-y-2">
        {displayed.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center mb-3">
              <FaFileInvoiceDollar className="text-gray-300 text-base" />
            </div>
            <p className="text-sm text-gray-400">No outstanding bills.</p>
          </div>
        ) : (
          displayed.map((bill) => (
            <Link key={bill.bill_id} href={`/receptionist/billing/invoices?billId=${bill.bill_id}`}>
              <div className="group flex items-center justify-between p-3 rounded-xl border border-gray-100 bg-gray-50 hover:bg-red-50 hover:border-red-200 transition-all duration-150 cursor-pointer">
                {/* Left */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                    <p className="text-sm font-semibold text-gray-900 truncate group-hover:text-red-900 transition-colors">
                      {bill.patient_name}
                    </p>
                    {bill.is_today_patient && (
                      <span className="shrink-0 text-[10px] font-semibold text-[#045458] bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded">
                        Today
                      </span>
                    )}
                    {bill.display_id && (
                      <span className="shrink-0 text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                        {bill.display_id}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 truncate">
                    {bill.payment_status === "partial" ? "Partial payment" : "Unpaid"}
                  </p>
                </div>

                {/* Right */}
                <div className="text-right shrink-0 ml-3">
                  <p className="text-sm font-bold text-red-600">{formatCurrency(bill.balance)}</p>
                  <p className="text-xs text-gray-400 mt-0.5 tabular-nums">
                    of {formatCurrency(bill.total_amount)}
                  </p>
                </div>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
