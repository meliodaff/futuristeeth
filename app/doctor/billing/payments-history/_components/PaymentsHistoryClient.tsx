"use client";

import React, { useState, useMemo } from "react";
import { IoSearch } from "react-icons/io5";

interface PaymentRecord {
  payment_id: string;
  display_id: string | null;
  bill_id: string;
  patient_id: string;
  amount: number;
  payment_method: string | null;
  reference_no: string | null;
  paid_at: string;
  notes: string | null;
  patients?: { first_name: string; last_name: string } | null;
  bills?: {
    display_id: string;
    total_amount: number;
    due_date?: string | null;
  } | null;
}

interface PaymentsHistoryClientProps {
  payments: PaymentRecord[];
}

const formatAmount = (amount: number | null | undefined) => {
  const validAmount = typeof amount === "number" && !isNaN(amount) ? amount : 0;

  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(validAmount);
};

const formatDate = (dateString: string | null | undefined) => {
  if (!dateString) return "N/A";

  try {
    const date = new Date(dateString);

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

const PAYMENT_METHODS = [
  "cash",
  "credit_card",
  "debit_card",
  "gcash",
  "maya",
  "insurance",
  "bank_transfer",
];

const prettifyPaymentMethod = (method: string | null | undefined) => {
  if (!method) return "N/A";

  // Convert snake_case or lowercase to Title Case
  return method
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
};

export default function PaymentsHistoryClient({
  payments,
}: PaymentsHistoryClientProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [methodFilter, setMethodFilter] = useState("all");
  const [sortBy, setSortBy] = useState("date");

  const filteredAndSortedPayments = useMemo(() => {
    if (!Array.isArray(payments) || payments.length === 0) {
      return [];
    }

    let filtered = payments.filter((payment) => {
      if (!payment || typeof payment !== "object") {
        return false;
      }
      return true;
    });

    // Search filter - search by payment ID, patient name, ref no, or bill ID
    if (searchTerm && searchTerm.trim()) {
      const term = searchTerm.toLowerCase().trim();
      filtered = filtered.filter((payment) => {
        const displayId = (payment.display_id || "").toString().toLowerCase();
        const patientName = payment.patients
          ? `${payment.patients.first_name} ${payment.patients.last_name}`.toLowerCase()
          : "";
        const refNo = (payment.reference_no || "").toString().toLowerCase();
        const billId = (payment.bills?.display_id || "")
          .toString()
          .toLowerCase();

        return (
          displayId.includes(term) ||
          patientName.includes(term) ||
          refNo.includes(term) ||
          billId.includes(term)
        );
      });
    }

    // Payment method filter
    if (methodFilter !== "all") {
      filtered = filtered.filter((payment) => {
        const paymentMethod = (payment.payment_method || "")
          .toLowerCase()
          .trim();
        const filterMethod = methodFilter.toLowerCase().trim();
        return paymentMethod === filterMethod;
      });
    }

    // Sorting
    filtered.sort((a, b) => {
      if (sortBy === "date") {
        const dateA = a?.paid_at
          ? new Date(a.paid_at).getTime()
          : Number.MAX_SAFE_INTEGER;
        const dateB = b?.paid_at
          ? new Date(b.paid_at).getTime()
          : Number.MAX_SAFE_INTEGER;
        return dateB - dateA;
      } else if (sortBy === "amount") {
        const amountA =
          typeof a?.amount === "number" && !isNaN(a.amount) ? a.amount : 0;
        const amountB =
          typeof b?.amount === "number" && !isNaN(b.amount) ? b.amount : 0;
        return amountB - amountA;
      } else if (sortBy === "patient") {
        const nameA = a.patients
          ? `${a.patients.first_name} ${a.patients.last_name}`.toLowerCase()
          : "";
        const nameB = b.patients
          ? `${b.patients.first_name} ${b.patients.last_name}`.toLowerCase()
          : "";
        return nameA.localeCompare(nameB);
      }
      return 0;
    });

    return filtered;
  }, [payments, searchTerm, methodFilter, sortBy]);

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
        {/* Search */}
        <div className="relative w-full sm:w-80">
          <IoSearch className="absolute left-3 top-3 text-gray-400 text-lg" />
          <input
            type="text"
            placeholder="Search by ID, patient, ref no..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg bg-white text-black placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-gray-400"
          />
        </div>

        {/* Payment Method Filter */}
        <select
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg bg-white text-black focus:outline-none focus:ring-2 focus:ring-gray-400 min-w-max"
        >
          <option value="all">All Methods</option>
          {PAYMENT_METHODS.map((method) => (
            <option key={method} value={method}>
              {prettifyPaymentMethod(method)}
            </option>
          ))}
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
                  Payment ID
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-black">
                  Patient
                </th>
                <th className="px-6 py-3 text-right text-sm font-semibold text-black">
                  Amount
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-black">
                  Payment Method
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-black">
                  Reference No
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-black">
                  Bill
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-black">
                  Due Date
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-black">
                  Paid Date
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredAndSortedPayments.length > 0 ? (
                filteredAndSortedPayments.map((payment) => {
                  if (!payment || !payment.payment_id) {
                    return null;
                  }

                  return (
                    <tr
                      key={payment.payment_id}
                      className="border-b border-gray-300 hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-6 py-4 text-sm font-semibold text-black">
                        {payment.display_id || "N/A"}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-700">
                        {payment.patients
                          ? `${payment.patients.first_name} ${payment.patients.last_name}`
                          : "N/A"}
                      </td>
                      <td className="px-6 py-4 text-sm text-right text-black font-medium">
                        {formatAmount(payment.amount)}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-700">
                        {prettifyPaymentMethod(payment.payment_method)}
                      </td>
                      <td className="px-6 py-4 text-sm font-mono text-gray-600">
                        {payment.reference_no || "—"}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-700 font-bold">
                        {payment.bills?.display_id || "N/A"}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-700">
                        {formatDate(payment.bills?.due_date)}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-700">
                        {formatDate(payment.paid_at)}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center">
                    <p className="text-gray-600">
                      {searchTerm || methodFilter !== "all"
                        ? "No payments found matching your criteria"
                        : "No payments available"}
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
        {payments.length === 0 ? (
          <span>No payments in the system</span>
        ) : (
          <span>
            Showing {filteredAndSortedPayments.length} of {payments.length}{" "}
            {payments.length === 1 ? "payment" : "payments"}
          </span>
        )}
      </div>
    </div>
  );
}
