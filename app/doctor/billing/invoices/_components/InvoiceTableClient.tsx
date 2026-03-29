"use client";

import React, { useState, useMemo, useEffect } from "react";
import { BillRecord } from "../../_components/billingUtils";
import { IoSearch } from "react-icons/io5";
import {
  statusBadgeClass,
  prettifyEnumLabel,
} from "../../_components/billingUtils";

interface InvoiceTableClientProps {
  invoices: (BillRecord & {
    patients?: { first_name: string; last_name: string } | null;
    appointments?: { type: string } | null;
  })[];
}

const PAYMENT_METHODS = [
  "cash",
  "credit_card",
  "debit_card",
  "gcash",
  "maya",
  "insurance",
  "bank_transfer",
];

const formatAmount = (amount: number | null | undefined) => {
  // Handle null, undefined, NaN, or invalid values
  const validAmount = typeof amount === "number" && !isNaN(amount) ? amount : 0;

  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(validAmount);
};

const getStatusColor = (status: string | null | undefined) => {
  if (!status) {
    return "bg-gray-50 text-gray-700 border-gray-200";
  }

  // Use the utility function from billingUtils
  return statusBadgeClass(status);
};

const formatDate = (dateString: string | null | undefined) => {
  if (!dateString) return "N/A";

  try {
    const date = new Date(dateString);

    // Validate date
    if (isNaN(date.getTime())) {
      return "Invalid date";
    }

    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch (error) {
    console.error("Error formatting date:", error);
    return "Invalid date";
  }
};

export default function InvoiceTableClient({
  invoices,
}: InvoiceTableClientProps) {
  const [invoiceRows, setInvoiceRows] = useState(invoices);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("date");
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<
    | (BillRecord & {
        patients?: { first_name: string; last_name: string } | null;
        appointments?: { type: string } | null;
      })
    | null
  >(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [referenceNo, setReferenceNo] = useState("");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [payError, setPayError] = useState<string | null>(null);
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);

  useEffect(() => {
    setInvoiceRows(invoices);
  }, [invoices]);

  const openPayModal = (
    invoice: BillRecord & {
      patients?: { first_name: string; last_name: string } | null;
      appointments?: { type: string } | null;
    },
  ) => {
    const totalAmount =
      typeof invoice.total_amount === "number" && !isNaN(invoice.total_amount)
        ? invoice.total_amount
        : 0;
    const amountPaid =
      typeof invoice.amount_paid === "number" && !isNaN(invoice.amount_paid)
        ? invoice.amount_paid
        : 0;
    const balance = Math.max(totalAmount - amountPaid, 0);

    setSelectedInvoice(invoice);
    setPaymentAmount(balance > 0 ? String(balance) : "");
    setPaymentMethod("cash");
    setReferenceNo("");
    setPaymentNotes("");
    setPayError(null);
    setIsPayModalOpen(true);
  };

  const closePayModal = () => {
    if (isSubmittingPayment) return;
    setIsPayModalOpen(false);
    setSelectedInvoice(null);
    setPayError(null);
  };

  const handleSubmitPayment = async () => {
    if (!selectedInvoice?.bill_id) {
      setPayError("Missing bill reference.");
      return;
    }

    const totalAmount =
      typeof selectedInvoice.total_amount === "number" &&
      !isNaN(selectedInvoice.total_amount)
        ? selectedInvoice.total_amount
        : 0;
    const amountPaid =
      typeof selectedInvoice.amount_paid === "number" &&
      !isNaN(selectedInvoice.amount_paid)
        ? selectedInvoice.amount_paid
        : 0;
    const balance = Math.max(totalAmount - amountPaid, 0);

    const parsedAmount = Number(paymentAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setPayError("Enter a valid amount greater than 0.");
      return;
    }

    if (parsedAmount > balance) {
      setPayError("Payment amount cannot exceed remaining balance.");
      return;
    }

    setIsSubmittingPayment(true);
    setPayError(null);

    try {
      const response = await fetch("/api/billing/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bill_id: selectedInvoice.bill_id,
          amount: parsedAmount,
          payment_method: paymentMethod,
          reference_no: referenceNo.trim() || null,
          notes: paymentNotes.trim() || null,
        }),
      });

      const payload = await response.json();

      if (!response.ok || !payload?.success) {
        throw new Error(payload?.error || "Failed to record payment.");
      }

      const updatedBill = payload.bill as {
        bill_id: string;
        total_amount: number | null;
        amount_paid: number | null;
        payment_status: string | null;
      };

      setInvoiceRows((prev) =>
        prev.map((row) =>
          row.bill_id === updatedBill.bill_id
            ? {
                ...row,
                total_amount: updatedBill.total_amount,
                amount_paid: updatedBill.amount_paid,
                payment_status: updatedBill.payment_status,
              }
            : row,
        ),
      );

      setIsPayModalOpen(false);
      setSelectedInvoice(null);
    } catch (error) {
      setPayError(
        error instanceof Error ? error.message : "Failed to record payment.",
      );
    } finally {
      setIsSubmittingPayment(false);
    }
  };

  const filteredAndSortedInvoices = useMemo(() => {
    // Handle empty invoices array
    if (!Array.isArray(invoiceRows) || invoiceRows.length === 0) {
      return [];
    }

    let filtered = invoiceRows.filter((invoice) => {
      // Skip invalid invoice objects
      if (!invoice || typeof invoice !== "object") {
        return false;
      }
      return true;
    });

    // Search filter
    if (searchTerm && searchTerm.trim()) {
      const term = searchTerm.toLowerCase().trim();
      filtered = filtered.filter((invoice) => {
        const displayId = (invoice.display_id || "").toString().toLowerCase();
        const patientName = (invoice.patient_name || "")
          .toString()
          .toLowerCase();
        const appointmentType = (invoice.appointment_type || "")
          .toString()
          .toLowerCase();

        return (
          displayId.includes(term) ||
          patientName.includes(term) ||
          appointmentType.includes(term)
        );
      });
    }

    // Status filter
    if (statusFilter !== "all") {
      filtered = filtered.filter((invoice) => {
        const invoiceStatus = (invoice.payment_status || "")
          .toLowerCase()
          .trim();
        const filterStatus = statusFilter.toLowerCase().trim();
        return invoiceStatus === filterStatus;
      });
    }

    // Sorting
    filtered.sort((a, b) => {
      if (sortBy === "date") {
        const dateA = a?.issued_at
          ? new Date(a.issued_at).getTime()
          : Number.MAX_SAFE_INTEGER;
        const dateB = b?.issued_at
          ? new Date(b.issued_at).getTime()
          : Number.MAX_SAFE_INTEGER;
        return dateB - dateA;
      } else if (sortBy === "amount") {
        const amountA =
          typeof a?.total_amount === "number" && !isNaN(a.total_amount)
            ? a.total_amount
            : 0;
        const amountB =
          typeof b?.total_amount === "number" && !isNaN(b.total_amount)
            ? b.total_amount
            : 0;
        return amountB - amountA;
      } else if (sortBy === "patient") {
        const nameA = (a?.patient_name || "").toString().toLowerCase();
        const nameB = (b?.patient_name || "").toString().toLowerCase();
        return nameA.localeCompare(nameB);
      }
      return 0;
    });

    return filtered;
  }, [invoiceRows, searchTerm, statusFilter, sortBy]);

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
        {/* Search */}
        <div className="relative w-full sm:w-80">
          <IoSearch className="absolute left-3 top-3 text-gray-400 text-lg" />
          <input
            type="text"
            placeholder="Search by ID, patient, or type..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg bg-white text-black placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-gray-400"
          />
        </div>

        {/* Status Filter */}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg bg-white text-black focus:outline-none focus:ring-2 focus:ring-gray-400 min-w-max"
        >
          <option value="all">All Status</option>
          <option value="paid">Paid</option>
          <option value="partial">Partial</option>
          <option value="unpaid">Unpaid</option>
          <option value="waived">Waived</option>
          <option value="refunded">Refunded</option>
        </select>

        {/* Sort */}
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg bg-white text-black focus:outline-none focus:ring-2 focus:ring-gray-400 min-w-max"
        >
          <option value="date">Sort by Date</option>
          <option value="amount">Sort by Amount</option>
          <option value="patient">Sort by Patient</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-lg border border-gray-300 bg-white overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-300">
                <th className="px-6 py-3 text-left text-sm font-semibold text-black">
                  Invoice ID
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-black">
                  Patient
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-black">
                  Appt. Type
                </th>
                <th className="px-6 py-3 text-right text-sm font-semibold text-black">
                  Amount
                </th>
                <th className="px-6 py-3 text-right text-sm font-semibold text-black">
                  Paid
                </th>
                <th className="px-6 py-3 text-right text-sm font-semibold text-black">
                  Balance
                </th>
                <th className="px-6 py-3 text-center text-sm font-semibold text-black">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-black">
                  Issued
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-black">
                  Due Date
                </th>
                <th className="px-6 py-3 text-center text-sm font-semibold text-black">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredAndSortedInvoices.length > 0 ? (
                filteredAndSortedInvoices.map((invoice) => {
                  // Defensive checks for all required fields
                  if (!invoice || !invoice.bill_id) {
                    return null;
                  }

                  const totalAmount =
                    typeof invoice.total_amount === "number" &&
                    !isNaN(invoice.total_amount)
                      ? invoice.total_amount
                      : 0;
                  const amountPaid =
                    typeof invoice.amount_paid === "number" &&
                    !isNaN(invoice.amount_paid)
                      ? invoice.amount_paid
                      : 0;
                  const balance = Math.max(totalAmount - amountPaid, 0);
                  const normalizedStatus = String(invoice.payment_status || "")
                    .toLowerCase()
                    .trim();
                  const canCollectPayment =
                    balance > 0 &&
                    !["paid", "waived", "refunded"].includes(normalizedStatus);

                  return (
                    <tr
                      key={invoice.bill_id}
                      className="border-b border-gray-300 hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-6 py-4 text-sm font-semibold text-black">
                        {invoice.display_id
                          ? invoice.display_id
                          : invoice.bill_id
                            ? invoice.bill_id.substring(0, 8)
                            : "N/A"}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-700">
                        {invoice.patients
                          ? `${invoice.patients.first_name} ${invoice.patients.last_name}`
                          : "N/A"}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-700">
                        {invoice.appointments?.type
                          ? prettifyEnumLabel(invoice.appointments.type)
                          : "N/A"}
                      </td>
                      <td className="px-6 py-4 text-sm text-right text-black font-medium">
                        {formatAmount(totalAmount)}
                      </td>
                      <td className="px-6 py-4 text-sm text-right text-green-600 font-medium">
                        {formatAmount(amountPaid)}
                      </td>
                      <td className="px-6 py-4 text-sm text-right text-red-600 font-medium">
                        {formatAmount(balance)}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${getStatusColor(invoice.payment_status)}`}
                        >
                          {invoice.payment_status || "Unknown"}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-700">
                        {formatDate(invoice.issued_at)}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-700">
                        {formatDate(invoice.due_date)}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <button
                          type="button"
                          onClick={() => openPayModal(invoice)}
                          disabled={!canCollectPayment}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                        >
                          Pay
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={10} className="px-6 py-8 text-center">
                    <p className="text-gray-600">
                      {searchTerm || statusFilter !== "all"
                        ? "No invoices found matching your criteria"
                        : "No invoices available"}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Results Count */}
      <div className="text-sm text-gray-600">
        {invoiceRows.length === 0 ? (
          <span>No invoices in the system</span>
        ) : (
          <span>
            Showing {filteredAndSortedInvoices.length} of {invoiceRows.length}{" "}
            {invoiceRows.length === 1 ? "invoice" : "invoices"}
          </span>
        )}
      </div>

      {isPayModalOpen && selectedInvoice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={closePayModal}
        >
          <div
            className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-black">Record Payment</h3>
            <p className="mt-1 text-sm text-gray-600">
              {selectedInvoice.display_id || selectedInvoice.bill_id}
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Amount
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={paymentAmount}
                  onChange={(event) => setPaymentAmount(event.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-black focus:border-gray-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Payment Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(event) => setPaymentMethod(event.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-black focus:border-gray-400 focus:outline-none"
                >
                  {PAYMENT_METHODS.map((method) => (
                    <option key={method} value={method}>
                      {prettifyEnumLabel(method)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Reference No (Optional)
                </label>
                <input
                  type="text"
                  value={referenceNo}
                  onChange={(event) => setReferenceNo(event.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-black focus:border-gray-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Notes (Optional)
                </label>
                <textarea
                  rows={3}
                  value={paymentNotes}
                  onChange={(event) => setPaymentNotes(event.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-black focus:border-gray-400 focus:outline-none"
                />
              </div>

              {payError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {payError}
                </div>
              )}
            </div>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={closePayModal}
                className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmitPayment}
                disabled={isSubmittingPayment}
                className="flex-1 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-emerald-300"
              >
                {isSubmittingPayment ? "Saving..." : "Save Payment"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
