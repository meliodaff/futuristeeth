"use client";

import { BillingRecord } from "./types";
import { FaTimes } from "react-icons/fa";

interface BillingDetailModalProps {
  bill: BillingRecord;
  onClose: () => void;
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-md">
      <div className="max-h-96 w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-red-100 bg-gradient-to-r from-red-50 to-amber-50 p-4">
          <h2 className="text-xl font-semibold text-red-900">Invoice Details</h2>
          <button
            onClick={onClose}
            className="text-red-400 transition-colors hover:text-red-600"
          >
            <FaTimes className="text-lg" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="space-y-4 p-4">
          {/* Patient Info */}
          <div className="rounded-lg bg-gray-50 p-4">
            <h3 className="font-semibold text-gray-900">Patient Information</h3>
            <div className="mt-2 space-y-2 text-sm text-gray-600">
              <div>
                <span className="font-medium text-gray-700">Name:</span> {patientName}
              </div>
              <div>
                <span className="font-medium text-gray-700">Patient ID:</span>{" "}
                {bill.patients?.display_id || "N/A"}
              </div>
            </div>
          </div>

          {/* Invoice Details */}
          <div className="rounded-lg bg-gray-50 p-4">
            <h3 className="font-semibold text-gray-900">Invoice Details</h3>
            <div className="mt-2 space-y-2 text-sm text-gray-600">
              <div>
                <span className="font-medium text-gray-700">Invoice ID:</span>{" "}
                {bill.display_id}
              </div>
              <div>
                <span className="font-medium text-gray-700">Date:</span> {invoiceDate}
              </div>
              <div>
                <span className="font-medium text-gray-700">Due Date:</span> {dueDate}
              </div>
              <div>
                <span className="font-medium text-gray-700">Status:</span>{" "}
                <span className="rounded-full bg-blue-100 px-2 py-1 text-xs font-medium text-blue-600">
                  {bill.status}
                </span>
              </div>
            </div>
          </div>

          {/* Payment Summary */}
          <div className="rounded-lg bg-gray-50 p-4">
            <h3 className="font-semibold text-gray-900">Payment Summary</h3>
            <div className="mt-2 space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Total Amount:</span>
                <span className="font-semibold text-gray-900">
                  ₱{bill.total_amount.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Amount Paid:</span>
                <span className="font-semibold text-green-600">
                  ₱{bill.amount_paid.toLocaleString()}
                </span>
              </div>
              <div className="border-t border-gray-200 pt-2">
                <div className="flex justify-between">
                  <span className="font-medium text-gray-700">Balance Due:</span>
                  <span className="font-semibold text-red-600">
                    ₱{bill.balance_due.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex gap-2 border-t border-gray-200 p-4">
          <button
            onClick={onClose}
            className="flex-1 rounded-lg bg-gray-100 px-4 py-2 text-center font-medium text-gray-700 transition-colors hover:bg-gray-200"
          >
            Close
          </button>
          <button className="flex-1 rounded-lg bg-teal-600 px-4 py-2 text-center font-medium text-white transition-colors hover:bg-teal-700">
            Payment
          </button>
        </div>
      </div>
    </div>
  );
}
