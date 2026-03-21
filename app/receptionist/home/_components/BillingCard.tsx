"use client";

import { useState } from "react";
import { FaFileInvoice, FaCalendar } from "react-icons/fa";
import { BillingRecord } from "./types";
import BillingDetailModal from "./BillingDetailModal";

interface BillingCardProps {
  bill: BillingRecord;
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
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${config.bg} ${config.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}

export default function BillingCard({ bill }: BillingCardProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const dueDateLabel = bill.due_date
    ? new Date(bill.due_date).toLocaleDateString()
    : "No due date";

  const patientName = bill.patients
    ? `${bill.patients.first_name} ${bill.patients.last_name}`
    : "Unknown Patient";

  return (
    <>
      <div
        onClick={() => setIsModalOpen(true)}
        className="cursor-pointer rounded-lg border border-[#EF4444]/20 bg-white p-4 shadow-sm transition-all hover:border-[#EF4444]/50 hover:shadow-md"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <FaFileInvoice className="text-[#EF4444]" />
              <h3 className="font-semibold text-gray-900">
                Invoice {bill.display_id}
              </h3>
            </div>
            <p className="mt-0.5 text-sm text-gray-500">{patientName}</p>
          </div>
          <StatusBadge status={bill.status} />
        </div>

        <div className="mt-3 grid gap-3 grid-cols-3">
          <div>
            <p className="text-xs font-medium text-gray-400">Total</p>
            <p className="mt-0.5 text-base font-semibold text-gray-900">
              ₱{bill.total_amount.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-gray-400">Paid</p>
            <p className="mt-0.5 text-base font-semibold text-[#22C55E]">
              ₱{bill.amount_paid.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-gray-400">Balance</p>
            <p
              className={`mt-0.5 text-base font-semibold ${
                bill.balance_due > 0 ? "text-[#EF4444]" : "text-[#22C55E]"
              }`}
            >
              ₱{bill.balance_due.toLocaleString()}
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-1.5 text-xs text-gray-400">
          <FaCalendar />
          <span>Due: {dueDateLabel}</span>
        </div>
      </div>

      {isModalOpen && (
        <BillingDetailModal bill={bill} onClose={() => setIsModalOpen(false)} />
      )}
    </>
  );
}