"use client";

import { BillingRecord } from "./types";
import { FaTimes, FaUser, FaFileInvoice, FaCalendar } from "react-icons/fa";

interface BillingDetailModalProps {
  bill: BillingRecord;
  onClose: () => void;
}

function StatusBadge({ status }: { status: string }) {
  const statusConfig: Record<
    string,
    { bg: string; text: string; dot: string; label: string }
  > = {
    paid: {
      bg: "bg-[#22C55E]/10",
      text: "text-[#22C55E]",
      dot: "bg-[#22C55E]",
      label: "Paid",
    },
    partial: {
      bg: "bg-[#3B82F6]/10",
      text: "text-[#3B82F6]",
      dot: "bg-[#3B82F6]",
      label: "Partial",
    },
    pending: {
      bg: "bg-[#EAB308]/10",
      text: "text-[#EAB308]",
      dot: "bg-[#EAB308]",
      label: "Pending",
    },
    overdue: {
      bg: "bg-[#EF4444]/10",
      text: "text-[#EF4444]",
      dot: "bg-[#EF4444]",
      label: "Overdue",
    },
    unpaid: {
      bg: "bg-[#EF4444]/10",
      text: "text-[#EF4444]",
      dot: "bg-[#EF4444]",
      label: "Unpaid",
    },
  };

  const config = statusConfig[status] || statusConfig.pending;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${config.bg} ${config.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}

export default function BillingDetailModal({
  bill,
  onClose,
}: BillingDetailModalProps) {
  const patientName = bill.patients
    ? `${bill.patients.first_name} ${bill.patients.last_name}`
    : "Unknown Patient";

  const invoiceDate = new Date(bill.invoice_date).toLocaleDateString();
  const dueDate = bill.due_date
    ? new Date(bill.due_date).toLocaleDateString()
    : "No due date";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#EF4444]/20 bg-[#EF4444]/5 px-5 py-4">
          <h2 className="text-lg font-semibold text-[#EF4444]">
            Invoice Details
          </h2>
          <button
            onClick={onClose}
            className="text-[#EF4444]/50 transition-colors hover:text-[#EF4444]"
          >
            <FaTimes className="text-lg" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="space-y-3 p-5">

          {/* Patient Info */}
          <div className="rounded-lg bg-gray-50 px-4 py-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-2">
              Patient Information
            </h3>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm">
                <FaUser className="text-[#3B82F6] shrink-0 text-xs" />
                <span className="text-gray-500 w-24 shrink-0">Name</span>
                <span className="font-medium text-gray-900">{patientName}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <span className="w-3 shrink-0" />
                <span className="text-gray-500 w-24 shrink-0">Patient ID</span>
                <span className="font-medium text-gray-900">
                  {bill.patients?.display_id || "N/A"}
                </span>
              </div>
            </div>
          </div>

          {/* Invoice Details */}
          <div className="rounded-lg bg-gray-50 px-4 py-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-2">
              Invoice Details
            </h3>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm">
                <FaFileInvoice className="text-[#EF4444] shrink-0 text-xs" />
                <span className="text-gray-500 w-24 shrink-0">Invoice ID</span>
                <span className="font-medium text-gray-900">{bill.display_id}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <FaCalendar className="text-[#14B8A6] shrink-0 text-xs" />
                <span className="text-gray-500 w-24 shrink-0">Date</span>
                <span className="font-medium text-gray-900">{invoiceDate}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <FaCalendar className="text-[#EAB308] shrink-0 text-xs" />
                <span className="text-gray-500 w-24 shrink-0">Due Date</span>
                <span className="font-medium text-gray-900">{dueDate}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <span className="w-3 shrink-0" />
                <span className="text-gray-500 w-24 shrink-0">Status</span>
                <StatusBadge status={bill.status} />
              </div>
            </div>
          </div>

          {/* Payment Summary */}
          <div className="rounded-lg bg-gray-50 px-4 py-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-2">
              Payment Summary
            </h3>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500">Total Amount</span>
                <span className="font-semibold text-gray-900">
                  ₱{bill.total_amount.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500">Amount Paid</span>
                <span className="font-semibold text-[#22C55E]">
                  ₱{bill.amount_paid.toLocaleString()}
                </span>
              </div>
              <div className="border-t border-gray-200 pt-2 flex items-center justify-between text-sm">
                <span className="font-medium text-gray-700">Balance Due</span>
                <span
                  className={`font-bold text-base ${
                    bill.balance_due > 0 ? "text-[#EF4444]" : "text-[#22C55E]"
                  }`}
                >
                  ₱{bill.balance_due.toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex gap-2 border-t border-gray-100 px-5 py-4">
          <button
            onClick={onClose}
            className="flex-1 rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200"
          >
            Close
          </button>
          <button className="flex-1 rounded-lg bg-[#14B8A6] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#14B8A6]/90">
            Payment
          </button>
        </div>
      </div>
    </div>
  );
}