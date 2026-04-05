"use client";

import React, { useEffect, useMemo, useState } from "react";
import { IoPrintOutline, IoSearch } from "react-icons/io5";
import {
  buildFuturisTeethPrintHeaderHtml,
  getFuturisTeethLogoUrl,
} from "@/lib/printing/companyHeader";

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

const PAGE_SIZE = 10;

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

const getYearMonthValue = (dateString?: string | null) => {
  if (!dateString) return "";

  if (/^\d{4}-\d{2}-\d{2}/.test(dateString)) {
    return dateString.slice(0, 7);
  }

  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return "";

  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}`;
};

const escapeHtml = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");

const formatPersonName = (value?: string | null) => {
  const raw = String(value || "").trim();
  if (!raw) return "";

  return raw
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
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
  const [monthFilter, setMonthFilter] = useState("");
  const [sortBy, setSortBy] = useState("date");
  const [currentPage, setCurrentPage] = useState(1);
  const [isBulkPrinting, setIsBulkPrinting] = useState(false);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, methodFilter, monthFilter, sortBy, payments.length]);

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

    if (monthFilter) {
      filtered = filtered.filter((payment) => {
        const paymentMonth = getYearMonthValue(payment.paid_at);
        return paymentMonth === monthFilter;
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
  }, [payments, searchTerm, methodFilter, monthFilter, sortBy]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredAndSortedPayments.length / PAGE_SIZE),
  );
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const safeStartIndex = (safeCurrentPage - 1) * PAGE_SIZE;
  const safeEndIndex = safeStartIndex + PAGE_SIZE;

  const paginatedPayments = useMemo(() => {
    const start = (safeCurrentPage - 1) * PAGE_SIZE;
    return filteredAndSortedPayments.slice(start, start + PAGE_SIZE);
  }, [filteredAndSortedPayments, safeCurrentPage]);

  const hasDataForSelectedMonth = monthFilter
    ? payments.some((payment) => getYearMonthValue(payment.paid_at) === monthFilter)
    : false;

  const buildPaymentSectionHtml = (
    payment: PaymentRecord,
    options?: {
      keepTogether?: boolean;
      showDivider?: boolean;
    },
  ) => {
    const keepTogether = options?.keepTogether ?? true;
    const showDivider = options?.showDivider ?? true;
    const paymentId = String(payment.display_id || payment.payment_id || "-");
    const patientName =
      payment.patients
        ? [
            formatPersonName(payment.patients.first_name),
            formatPersonName(payment.patients.last_name),
          ]
            .filter(Boolean)
            .join(" ")
        : "N/A";
    const billId = String(payment.bills?.display_id || "N/A");
    const dueDate = formatDate(payment.bills?.due_date);
    const paidDate = formatDate(payment.paid_at);

    return `<section style="margin-bottom:16px;padding-bottom:12px;${showDivider ? "border-bottom:1px dashed #d1d5db;" : ""}${keepTogether ? "page-break-inside:avoid;" : ""}">
      <h2 style="margin:0 0 8px 0;font-size:16px;line-height:1.2;">Payment ${escapeHtml(paymentId)}</h2>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 16px;margin-bottom:8px;font-size:12px;">
        <div><strong>Patient:</strong> ${escapeHtml(patientName)}</div>
        <div><strong>Bill:</strong> ${escapeHtml(billId)}</div>
        <div><strong>Paid Date:</strong> ${escapeHtml(paidDate)}</div>
        <div><strong>Due Date:</strong> ${escapeHtml(dueDate)}</div>
        <div><strong>Method:</strong> ${escapeHtml(prettifyPaymentMethod(payment.payment_method))}</div>
        <div><strong>Reference:</strong> ${escapeHtml(payment.reference_no || "-")}</div>
      </div>
      <div style="border:1px solid #d1d5db;border-radius:7px;padding:8px;max-width:220px;">
        <p style="margin:0;font-size:10px;color:#6b7280;text-transform:uppercase;">Amount</p>
        <p style="margin:3px 0 0;font-weight:700;font-size:13px;">${escapeHtml(formatAmount(payment.amount))}</p>
      </div>
      ${payment.notes ? `<div style="margin-top:8px;font-size:11px;color:#374151;"><strong>Notes:</strong> ${escapeHtml(payment.notes)}</div>` : ""}
    </section>`;
  };

  const fetchPaymentsForPrint = async (scope: "page" | "month") => {
    if (scope === "month" && !monthFilter) {
      throw new Error("Select a month first.");
    }

    if (scope === "page") {
      return paginatedPayments;
    }

    return filteredAndSortedPayments.filter(
      (payment) => getYearMonthValue(payment.paid_at) === monthFilter,
    );
  };

  const handlePrintPayments = async (scope: "page" | "month") => {
    try {
      const sourcePayments = await fetchPaymentsForPrint(scope);

      if (sourcePayments.length === 0) {
        throw new Error("No payments available for the selected print scope.");
      }

      const printWindow = window.open("", "_blank", "width=1100,height=820");
      if (!printWindow) {
        throw new Error("Please allow pop-ups to print payments.");
      }

      setIsBulkPrinting(true);

      printWindow.document.open();
      printWindow.document.write(
        '<html><body style="font-family:Arial,sans-serif;padding:24px;">Preparing payments for print...</body></html>',
      );
      printWindow.document.close();

      const logoUrl = getFuturisTeethLogoUrl(window.location.origin);
      const companyHeader = buildFuturisTeethPrintHeaderHtml(
        logoUrl,
        "Billing and Payments",
      );

      const sortedForPrint = [...sourcePayments].sort((left, right) => {
        const leftTime = left.paid_at ? new Date(left.paid_at).getTime() : 0;
        const rightTime = right.paid_at ? new Date(right.paid_at).getTime() : 0;

        if (leftTime !== rightTime) {
          return leftTime - rightTime;
        }

        return String(left.display_id || left.payment_id || "").localeCompare(
          String(right.display_id || right.payment_id || ""),
          undefined,
          { numeric: true, sensitivity: "base" },
        );
      });

      const sections = sortedForPrint
        .map((payment) => buildPaymentSectionHtml(payment, { keepTogether: false }))
        .join("");

      const titleLabel =
        scope === "month" ? `Payments - ${monthFilter}` : `Payments - Page ${safeCurrentPage}`;
      const generatedAt = new Date().toLocaleString("en-US", {
        year: "numeric",
        month: "short",
        day: "2-digit",
        hour: "numeric",
        minute: "2-digit",
      });

      const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(titleLabel)}</title>
    <style>
      body { font-family: Arial, sans-serif; color: #111827; margin: 24px; }
      h1 { margin: 0 0 4px; font-size: 24px; }
      .muted { color: #6b7280; font-size: 12px; margin-bottom: 12px; }
      @media print { body { margin: 10mm; } }
    </style>
  </head>
  <body>
    ${companyHeader}
    <h1>${escapeHtml(titleLabel)}</h1>
    <p class="muted">Generated from FuturisTeeth Payments History on ${escapeHtml(generatedAt)}</p>
    ${sections}
  </body>
</html>`;

      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.focus();

      window.setTimeout(() => {
        printWindow.print();
      }, 180);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Failed to print payments.");
    } finally {
      setIsBulkPrinting(false);
    }
  };

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center">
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

        <input
          type="month"
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg bg-white text-black focus:outline-none focus:ring-2 focus:ring-gray-400"
        />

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

        <div className="ml-auto flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handlePrintPayments("page")}
            disabled={isBulkPrinting || paginatedPayments.length === 0}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isBulkPrinting ? "Preparing..." : "Print Page"}
          </button>

          <button
            type="button"
            onClick={() => void handlePrintPayments("month")}
            disabled={isBulkPrinting || !monthFilter || !hasDataForSelectedMonth}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isBulkPrinting ? "Preparing..." : "Print Month"}
          </button>
        </div>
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
              {paginatedPayments.length > 0 ? (
                paginatedPayments.map((payment) => {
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

      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
        <div className="text-xs text-slate-600">
          {filteredAndSortedPayments.length === 0
            ? "Showing 0 of 0"
            : `Showing ${safeStartIndex + 1}-${Math.min(safeEndIndex, filteredAndSortedPayments.length)} of ${filteredAndSortedPayments.length}`}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setCurrentPage(1)}
            disabled={safeCurrentPage === 1}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            First
          </button>
          <button
            type="button"
            onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
            disabled={safeCurrentPage === 1}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Previous
          </button>
          <div className="flex items-center gap-1">
            <span className="text-xs text-slate-600">
              Page {safeCurrentPage} of {totalPages}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
            disabled={safeCurrentPage === totalPages}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Next
          </button>
          <button
            type="button"
            onClick={() => setCurrentPage(totalPages)}
            disabled={safeCurrentPage === totalPages}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Last
          </button>
        </div>
      </div>
    </div>
  );
}
