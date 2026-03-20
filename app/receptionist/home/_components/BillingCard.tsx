"use client";

import { useState } from "react";
import { FaUser, FaFileInvoice, FaCalendar } from "react-icons/fa";
import { BillingRecord } from "./types";
import BillingDetailModal from "./BillingDetailModal";

interface BillingCardProps {
  bill: BillingRecord;
}

function StatusBadge({ status }: { status: string }) {
  const statusConfig: Record<
    string,
    { bg: string; text: string; label: string }
  > = {
    paid: { bg: "bg-green-100", text: "text-green-700", label: "Paid" },
    pending: { bg: "bg-amber-100", text: "text-amber-700", label: "Pending" },
    overdue: { bg: "bg-red-100", text: "text-red-700", label: "Overdue" },
    partial: { bg: "bg-teal-100", text: "text-teal-700", label: "Partial" },
  };

  const config = statusConfig[status] || statusConfig.pending;

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${config.bg} ${config.text}`}
    >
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
        className="cursor-pointer rounded-lg border-2 border-red-100 bg-white p-5 shadow-sm transition-all hover:border-red-300 hover:shadow-md"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <FaFileInvoice className="text-red-600" />
              <h3 className="font-semibold text-gray-900">
                Invoice {bill.display_id}
              </h3>
            </div>
            <p className="mt-1 text-sm text-gray-600">{patientName}</p>
          </div>
          <StatusBadge status={bill.status} />
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <div>
            <p className="text-xs font-medium text-gray-500">Total Amount</p>
            <p className="mt-1 text-lg font-semibold text-gray-900">
              ₱{bill.total_amount.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-gray-500">Amount Paid</p>
            <p className="mt-1 text-lg font-semibold text-green-600">
              ₱{bill.amount_paid.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-gray-500">Balance Due</p>
            <p
              className={`mt-1 text-lg font-semibold ${
                bill.balance_due > 0 ? "text-red-600" : "text-green-600"
              }`}
            >
              ₱{bill.balance_due.toLocaleString()}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 text-xs text-gray-500">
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
