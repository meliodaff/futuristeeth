import Link from "next/link";
import { FaFileInvoiceDollar } from "react-icons/fa";
import type { OutstandingBillRow } from "./types";
import { computeTotalOutstanding, sortOutstandingBills } from "./utils";

function formatCurrency(value: number): string {
  return "₱" + value.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatType(type: string): string {
  return type
    .replace(/_/g, " ")
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

const PAYMENT_STATUS_CONFIG: Record<string, { bg: string; text: string; dot: string }> = {
  unpaid:  { bg: "bg-red-50",   text: "text-red-700",   dot: "bg-red-500" },
  partial: { bg: "bg-amber-50", text: "text-amber-700", dot: "bg-amber-500" },
  paid:    { bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-500" },
};

function PaymentStatusBadge({ status }: { status: string }) {
  const cfg = PAYMENT_STATUS_CONFIG[status] ?? { bg: "bg-gray-100", text: "text-gray-600", dot: "bg-gray-400" };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${cfg.bg} ${cfg.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {formatType(status)}
    </span>
  );
}

type Props = {
  bills: OutstandingBillRow[];
  totalCount: number;
};

export default function OutstandingBillsSection({ bills, totalCount }: Props) {
  const sorted = sortOutstandingBills(bills);
  const displayed = sorted.slice(0, 10);
  const totalOutstanding = computeTotalOutstanding(bills);

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center">
            <FaFileInvoiceDollar className="text-red-500 text-sm" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-gray-900 leading-none">Outstanding Bills</h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Total balance:{" "}
              <span className="font-semibold text-red-600">{formatCurrency(totalOutstanding)}</span>
            </p>
          </div>
        </div>
        {totalCount > 10 && (
          <Link
            href="/receptionist/billing/invoices"
            className="text-xs font-medium text-[#045458] hover:text-[#0a6b70] transition-colors"
          >
            View all →
          </Link>
        )}
      </div>

      {/* Table header */}
      {displayed.length > 0 && (
        <div className="px-6 py-2.5 bg-gray-50 border-b border-gray-100 grid grid-cols-12 gap-3">
          <span className="col-span-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Patient</span>
          <span className="col-span-3 text-xs font-semibold text-gray-400 uppercase tracking-wider text-right">Total</span>
          <span className="col-span-3 text-xs font-semibold text-gray-400 uppercase tracking-wider text-right">Balance</span>
          <span className="col-span-2 text-xs font-semibold text-gray-400 uppercase tracking-wider text-right">Status</span>
        </div>
      )}

      <div className="divide-y divide-gray-50">
        {displayed.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center mb-3">
              <FaFileInvoiceDollar className="text-gray-300 text-base" />
            </div>
            <p className="text-sm text-gray-400">No outstanding bills.</p>
          </div>
        ) : (
          displayed.map((bill) => (
            <div
              key={bill.bill_id}
              className="px-6 py-3.5 grid grid-cols-12 gap-3 items-center hover:bg-gray-50/70 transition-colors"
            >
              {/* Patient */}
              <div className="col-span-4 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="text-sm font-medium text-gray-800 truncate">{bill.patient_name}</p>
                  {bill.is_today_patient && (
                    <span className="shrink-0 inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-teal-50 text-[#045458] border border-teal-200">
                      Today
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-400 mt-0.5 font-mono">{bill.display_id}</p>
              </div>

              {/* Total */}
              <div className="col-span-3 text-right">
                <p className="text-sm text-gray-600 tabular-nums">{formatCurrency(bill.total_amount)}</p>
                <p className="text-xs text-gray-400 mt-0.5 tabular-nums">paid {formatCurrency(bill.amount_paid)}</p>
              </div>

              {/* Balance */}
              <div className="col-span-3 text-right">
                <p className="text-sm font-semibold text-red-600 tabular-nums">{formatCurrency(bill.balance)}</p>
              </div>

              {/* Status */}
              <div className="col-span-2 flex justify-end">
                <PaymentStatusBadge status={bill.payment_status} />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
