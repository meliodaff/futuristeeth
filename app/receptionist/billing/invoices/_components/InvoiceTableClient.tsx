"use client";

import React, { useState, useMemo, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { BillRecord } from "../../_components/billingUtils";
import toast from "react-hot-toast";
import { FaSort, FaSortDown, FaSortUp } from "react-icons/fa";
import { IoCashOutline, IoPrintOutline, IoSearch } from "react-icons/io5";
import {
  buildFuturisTeethPrintHeaderHtml,
  getFuturisTeethLogoUrl,
} from "@/lib/printing/companyHeader";
import {
  statusBadgeClass,
  prettifyEnumLabel,
} from "../../_components/billingUtils";
import {
  invalidateReceptionistBillingCache,
  optimisticallyUpsertReceptionistBill,
} from "../../_components/BillingPageClient";

interface InvoiceTableClientProps {
  invoices: (BillRecord & {
    patients?: { first_name: string; last_name: string } | null;
    appointments?: { type: string } | null;
  })[];
  initialBreakdowns?: Record<
    string,
    {
      items: InvoiceBreakdownData["items"];
      payments: InvoiceBreakdownData["payments"];
      summary: InvoiceBreakdownData["summary"];
    }
  >;
  billingCacheKey?: string;
}

type InvoiceBreakdownData = {
  bill: {
    bill_id: string;
    display_id?: string | null;
    total_amount?: number | null;
    amount_paid?: number | null;
    balance?: number | null;
    payment_status?: string | null;
    issued_at?: string | null;
    due_date?: string | null;
    patients?: { first_name: string; last_name: string } | null;
    appointments?: { type: string } | null;
  };
  items: Array<{
    item_id: string;
    display_id?: string | null;
    treatment_id?: string | null;
    description?: string | null;
    quantity: number;
    unit_price: number;
    line_total: number;
    treatments?: { treatment_name: string | null } | null;
  }>;
  payments: Array<{
    payment_id: string;
    display_id?: string | null;
    amount?: number | null;
    payment_method?: string | null;
    reference_no?: string | null;
    paid_at?: string | null;
    notes?: string | null;
  }>;
  summary: {
    subtotal: number;
    discount?: number;
    tax?: number;
    total?: number;
    amount_paid: number;
    balance: number;
  };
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

const PAGE_SIZE = 10;

const formatAmount = (amount: number | null | undefined) => {
  // Handle null, undefined, NaN, or invalid values
  const validAmount = typeof amount === "number" && !isNaN(amount) ? amount : 0;

  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(validAmount);
};

const escapeHtml = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");

const getYearMonthValue = (dateString?: string | null) => {
  if (!dateString) return "";

  if (/^\d{4}-\d{2}-\d{2}/.test(dateString)) {
    return dateString.slice(0, 7);
  }

  const parsed = new Date(dateString);
  if (isNaN(parsed.getTime())) return "";

  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}`;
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
    // Keep DATE values (YYYY-MM-DD) timezone-neutral to avoid off-by-one display.
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      const [year, month, day] = dateString
        .split("-")
        .map((part) => Number(part));
      const date = new Date(Date.UTC(year, month - 1, day));

      return new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }).format(date);
    }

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

const formatDescription = (
  description: string | null | undefined,
  treatmentName: string | null | undefined,
) => {
  const raw = String(description || treatmentName || "").trim();
  if (!raw) return "No description";

  return raw
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .split(" ")
    .map((word) =>
      word.length <= 2
        ? word.toUpperCase()
        : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
    )
    .join(" ");
};

const getLineItemType = (item: {
  treatment_id?: string | null;
  treatments?: { treatment_name: string | null } | null;
}) => {
  const treatmentId = String(item.treatment_id || "").trim();
  if (treatmentId) {
    return "Treatment";
  }

  const treatmentName = String(item.treatments?.treatment_name || "").trim();
  if (treatmentName) {
    return "Treatment";
  }

  return "Clinic Product";
};

const formatPersonName = (value?: string | null) => {
  const raw = String(value || "").trim();
  if (!raw) return "";

  return raw
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
};

const resolveInvoiceApptType = (
  invoice: BillRecord & {
    patients?: { first_name: string; last_name: string } | null;
    appointments?: { type: string } | null;
  },
) => {
  const explicitType = String(
    invoice.appointments?.type || invoice.appointment_type || "",
  ).trim();

  if (explicitType) {
    return prettifyEnumLabel(explicitType);
  }

  const hasAppointment = Boolean(String(invoice.appointment_id || "").trim());
  if (hasAppointment) {
    return "Appointment";
  }

  if (String(invoice.customer_type || "").toLowerCase() === "walkin") {
    return "POS - Walk-in";
  }

  const hasRegisteredPatient = Boolean(String(invoice.patient_id || "").trim());

  return hasRegisteredPatient ? "POS - Registered" : "POS - Walk-in";
};

const resolveInvoicePatientName = (
  invoice: BillRecord & {
    patients?: { first_name: string; last_name: string } | null;
  },
) => {
  if (invoice.patients) {
    const fullName = [
      formatPersonName(invoice.patients.first_name),
      formatPersonName(invoice.patients.last_name),
    ]
      .filter(Boolean)
      .join(" ")
      .trim();

    if (fullName) return fullName;
  }

  const walkinName = String(invoice.walkin_name || "").trim();
  if (walkinName) {
    return formatPersonName(walkinName);
  }

  const walkinPhone = String(invoice.walkin_phone || "").trim();
  if (walkinPhone) {
    return `Walk-in (${walkinPhone})`;
  }

  return "N/A";
};

type SortKey =
  | "invoiceId"
  | "patient"
  | "apptType"
  | "amount"
  | "paid"
  | "balance"
  | "status"
  | "issued"
  | "dueDate";

type SortDirection = "asc" | "desc";

const getSortValue = (invoice: BillRecord, sortKey: SortKey) => {
  switch (sortKey) {
    case "invoiceId":
      return String(invoice.display_id || invoice.bill_id || "").toLowerCase();
    case "patient":
      return resolveInvoicePatientName(invoice).toLowerCase();
    case "apptType":
      return resolveInvoiceApptType(invoice).toLowerCase();
    case "amount":
      return typeof invoice.total_amount === "number" &&
        !isNaN(invoice.total_amount)
        ? invoice.total_amount
        : 0;
    case "paid":
      return typeof invoice.amount_paid === "number" &&
        !isNaN(invoice.amount_paid)
        ? invoice.amount_paid
        : 0;
    case "balance":
      return Math.max(
        (typeof invoice.total_amount === "number" &&
        !isNaN(invoice.total_amount)
          ? invoice.total_amount
          : 0) -
          (typeof invoice.amount_paid === "number" &&
          !isNaN(invoice.amount_paid)
            ? invoice.amount_paid
            : 0),
        0,
      );
    case "status":
      return String(invoice.payment_status || "").toLowerCase();
    case "issued":
      return invoice.issued_at ? new Date(invoice.issued_at).getTime() : 0;
    case "dueDate":
      return invoice.due_date ? new Date(invoice.due_date).getTime() : 0;
  }
};

const getSortIcon = (
  column: SortKey,
  sortKey: SortKey,
  sortDirection: SortDirection,
) => {
  if (sortKey !== column) {
    return <FaSort className="text-[10px] text-slate-400" aria-hidden="true" />;
  }

  return sortDirection === "asc" ? (
    <FaSortUp className="text-[10px] text-slate-600" aria-hidden="true" />
  ) : (
    <FaSortDown className="text-[10px] text-slate-600" aria-hidden="true" />
  );
};

export default function InvoiceTableClient({
  invoices,
  initialBreakdowns = {},
  billingCacheKey,
}: InvoiceTableClientProps) {
  const searchParams = useSearchParams();
  const [invoiceRows, setInvoiceRows] = useState(invoices);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("issued");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const [isBulkPrinting, setIsBulkPrinting] = useState(false);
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
  const [expandedBillId, setExpandedBillId] = useState<string | null>(null);
  const [isBreakdownLoading, setIsBreakdownLoading] = useState(false);
  const [breakdownError, setBreakdownError] = useState<string | null>(null);
  const [breakdownData, setBreakdownData] =
    useState<InvoiceBreakdownData | null>(null);
  const [hasAutoOpenedFromQuery, setHasAutoOpenedFromQuery] = useState(false);
  const [printingBillId, setPrintingBillId] = useState<string | null>(null);
  const [breakdownCache, setBreakdownCache] = useState<
    Record<string, InvoiceBreakdownData>
  >(() => {
    const seeded: Record<string, InvoiceBreakdownData> = {};

    invoices.forEach((invoice) => {
      const billId = String(invoice.bill_id || "").trim();
      if (!billId || !initialBreakdowns[billId]) return;

      seeded[billId] = {
        bill: {
          bill_id: billId,
          display_id: invoice.display_id || null,
          total_amount: invoice.total_amount ?? null,
          amount_paid: invoice.amount_paid ?? null,
          balance:
            typeof invoice.total_amount === "number" &&
            typeof invoice.amount_paid === "number"
              ? Math.max(invoice.total_amount - invoice.amount_paid, 0)
              : null,
          payment_status: invoice.payment_status || null,
          issued_at: invoice.issued_at || null,
          due_date: invoice.due_date || null,
          patients: invoice.patients || null,
          appointments: invoice.appointments || null,
        },
        items: initialBreakdowns[billId].items,
        payments: initialBreakdowns[billId].payments,
        summary: initialBreakdowns[billId].summary,
      };
    });

    return seeded;
  });

  useEffect(() => {
    setInvoiceRows(invoices);
  }, [invoices]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchTerm,
    statusFilter,
    monthFilter,
    sortKey,
    sortDirection,
    invoiceRows.length,
  ]);

  useEffect(() => {
    setBreakdownCache((prev) => {
      const next = { ...prev };

      invoices.forEach((invoice) => {
        const billId = String(invoice.bill_id || "").trim();
        if (!billId || !initialBreakdowns[billId]) return;

        if (!next[billId]) {
          next[billId] = {
            bill: {
              bill_id: billId,
              display_id: invoice.display_id || null,
              total_amount: invoice.total_amount ?? null,
              amount_paid: invoice.amount_paid ?? null,
              balance:
                typeof invoice.total_amount === "number" &&
                typeof invoice.amount_paid === "number"
                  ? Math.max(invoice.total_amount - invoice.amount_paid, 0)
                  : null,
              payment_status: invoice.payment_status || null,
              issued_at: invoice.issued_at || null,
              due_date: invoice.due_date || null,
              patients: invoice.patients || null,
              appointments: invoice.appointments || null,
            },
            items: initialBreakdowns[billId].items,
            payments: initialBreakdowns[billId].payments,
            summary: initialBreakdowns[billId].summary,
          };
        }
      });

      return next;
    });
  }, [invoices, initialBreakdowns]);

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
      const message = "Missing bill reference.";
      setPayError(message);
      toast.error(message);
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
      const message = "Enter a valid amount greater than 0.";
      setPayError(message);
      toast.error(message);
      return;
    }

    if (parsedAmount > balance) {
      const message = "Payment amount cannot exceed remaining balance.";
      setPayError(message);
      toast.error(message);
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
          source: "receptionist_invoices_table",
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
        balance: number | null;
        payment_status: string | null;
      };

      setInvoiceRows((prev) =>
        prev.map((row) =>
          row.bill_id === updatedBill.bill_id
            ? {
                ...row,
                total_amount: updatedBill.total_amount,
                amount_paid: updatedBill.amount_paid,
                balance: updatedBill.balance,
                payment_status: updatedBill.payment_status,
              }
            : row,
        ),
      );

      if (billingCacheKey) {
        optimisticallyUpsertReceptionistBill(billingCacheKey, {
          ...selectedInvoice,
          total_amount: updatedBill.total_amount,
          amount_paid: updatedBill.amount_paid,
          payment_status: updatedBill.payment_status,
        });
        invalidateReceptionistBillingCache(billingCacheKey);
      }

      if (breakdownData?.bill?.bill_id === updatedBill.bill_id) {
        await loadInvoiceBreakdown(updatedBill.bill_id);
      }

      toast.success("Payment saved successfully.");

      setIsPayModalOpen(false);
      setSelectedInvoice(null);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to record payment.";
      setPayError(message);
      toast.error(message);
    } finally {
      setIsSubmittingPayment(false);
    }
  };

  const loadInvoiceBreakdown = async (billId: string) => {
    setIsBreakdownLoading(true);
    setBreakdownError(null);

    try {
      const response = await fetch(`/api/billing/invoices/${billId}`, {
        cache: "no-store",
      });
      const payload = await response.json();

      if (!response.ok || !payload?.success) {
        throw new Error(payload?.error || "Failed to load invoice breakdown.");
      }

      const loadedData = payload.data as InvoiceBreakdownData;
      setBreakdownData(loadedData);
      setBreakdownCache((prev) => ({
        ...prev,
        [billId]: loadedData,
      }));
    } catch (error) {
      setBreakdownData(null);
      setBreakdownError(
        error instanceof Error
          ? error.message
          : "Failed to load invoice breakdown.",
      );
    } finally {
      setIsBreakdownLoading(false);
    }
  };

  const toggleBreakdown = async (billId: string) => {
    if (expandedBillId === billId) {
      setExpandedBillId(null);
      setBreakdownError(null);
      return;
    }

    setExpandedBillId(billId);

    const cachedData = breakdownCache[billId];
    if (cachedData) {
      setBreakdownData(cachedData);
      setBreakdownError(null);
      return;
    }

    await loadInvoiceBreakdown(billId);
  };

  const fetchInvoiceBreakdownForPrint = async (billId: string) => {
    const cachedData = breakdownCache[billId];
    if (cachedData) return cachedData;

    const response = await fetch(`/api/billing/invoices/${billId}`, {
      cache: "no-store",
    });
    const payload = await response.json();

    if (!response.ok || !payload?.success) {
      throw new Error(payload?.error || "Failed to load invoice breakdown.");
    }

    const loadedData = payload.data as InvoiceBreakdownData;
    setBreakdownCache((prev) => ({
      ...prev,
      [billId]: loadedData,
    }));

    return loadedData;
  };

  const buildInvoiceSectionHtml = (
    invoice: BillRecord & {
      patients?: { first_name: string; last_name: string } | null;
      appointments?: { type: string } | null;
    },
    breakdown: InvoiceBreakdownData,
    options?: {
      keepTogether?: boolean;
      showDivider?: boolean;
    },
  ) => {
    const keepTogether = options?.keepTogether ?? true;
    const showDivider = options?.showDivider ?? true;
    const invoiceId = String(invoice.display_id || invoice.bill_id || "-");
    const patientName = resolveInvoicePatientName(invoice);
    const appointmentType = resolveInvoiceApptType(invoice);
    const issuedDate = formatDate(invoice.issued_at);
    const dueDate = formatDate(invoice.due_date);

    const lineItemsHtml =
      breakdown.items.length === 0
        ? '<tr><td colspan="6" style="padding:10px;text-align:center;color:#666;">No line items found.</td></tr>'
        : breakdown.items
            .map((item) => {
              const lineItemType = getLineItemType(item);
              const itemId = String(item.item_id || "").trim();
              const displayItemId = String(item.display_id || "").trim();

              return `<tr>
                <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${escapeHtml(displayItemId || itemId.slice(0, 8) || "-")}</td>
                <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${escapeHtml(formatDescription(item.description, item.treatments?.treatment_name))}</td>
                <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${escapeHtml(lineItemType)}</td>
                <td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right;">${escapeHtml(item.quantity)}</td>
                <td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right;">${escapeHtml(formatAmount(item.unit_price))}</td>
                <td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right;">${escapeHtml(formatAmount(item.line_total))}</td>
              </tr>`;
            })
            .join("");

    const paymentsHtml =
      breakdown.payments.length === 0
        ? '<tr><td colspan="5" style="padding:10px;text-align:center;color:#666;">No payments yet.</td></tr>'
        : breakdown.payments
            .map((payment) => {
              const paymentId = String(payment.payment_id || "").trim();
              const displayPaymentId = String(payment.display_id || "").trim();

              return `<tr>
                <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${escapeHtml(displayPaymentId || paymentId.slice(0, 8) || "-")}</td>
                <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${escapeHtml(formatDate(payment.paid_at))}</td>
                <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${escapeHtml(prettifyEnumLabel(String(payment.payment_method || "-")))}</td>
                <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${escapeHtml(payment.reference_no || "-")}</td>
                <td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right;">${escapeHtml(formatAmount(payment.amount))}</td>
              </tr>`;
            })
            .join("");

    return `<section style="margin-bottom:16px;padding-bottom:12px;${showDivider ? "border-bottom:1px dashed #d1d5db;" : ""}${keepTogether ? "page-break-inside:avoid;" : ""}">
      <h2 style="margin:0 0 8px 0;font-size:16px;line-height:1.2;">Invoice ${escapeHtml(invoiceId)}</h2>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 16px;margin-bottom:8px;font-size:12px;">
        <div><strong>Patient:</strong> ${escapeHtml(patientName)}</div>
        <div><strong>Appointment Type:</strong> ${escapeHtml(appointmentType)}</div>
        <div><strong>Issued Date:</strong> ${escapeHtml(issuedDate)}</div>
        <div><strong>Due Date:</strong> ${escapeHtml(dueDate)}</div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:10px;">
        <div style="border:1px solid #d1d5db;border-radius:7px;padding:8px;">
          <p style="margin:0;font-size:10px;color:#6b7280;text-transform:uppercase;">Subtotal</p>
          <p style="margin:3px 0 0;font-weight:700;font-size:13px;">${escapeHtml(formatAmount(breakdown.summary.subtotal))}</p>
        </div>
        <div style="border:1px solid #d1d5db;border-radius:7px;padding:8px;">
          <p style="margin:0;font-size:10px;color:#6b7280;text-transform:uppercase;">Discount</p>
          <p style="margin:3px 0 0;font-weight:700;font-size:13px;">${escapeHtml(formatAmount(breakdown.summary.discount || 0))}</p>
        </div>
        <div style="border:1px solid #d1d5db;border-radius:7px;padding:8px;">
          <p style="margin:0;font-size:10px;color:#6b7280;text-transform:uppercase;">Tax</p>
          <p style="margin:3px 0 0;font-weight:700;font-size:13px;">${escapeHtml(formatAmount(breakdown.summary.tax || 0))}</p>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:10px;">
        <div style="border:1px solid #d1d5db;border-radius:7px;padding:8px;">
          <p style="margin:0;font-size:10px;color:#6b7280;text-transform:uppercase;">Total</p>
          <p style="margin:3px 0 0;font-weight:700;font-size:13px;">${escapeHtml(formatAmount(breakdown.summary.total ?? 0))}</p>
        </div>
        <div style="border:1px solid #d1d5db;border-radius:7px;padding:8px;">
          <p style="margin:0;font-size:10px;color:#6b7280;text-transform:uppercase;">Paid</p>
          <p style="margin:3px 0 0;font-weight:700;font-size:13px;">${escapeHtml(formatAmount(breakdown.summary.amount_paid))}</p>
        </div>
        <div style="border:1px solid #d1d5db;border-radius:7px;padding:8px;">
          <p style="margin:0;font-size:10px;color:#6b7280;text-transform:uppercase;">Balance</p>
          <p style="margin:3px 0 0;font-weight:700;font-size:13px;">${escapeHtml(formatAmount(breakdown.summary.balance))}</p>
        </div>
      </div>

      <h3 style="margin:10px 0 6px;font-size:13px;">Line Items</h3>
      <table style="width:100%;border-collapse:collapse;font-size:11px;">
        <thead>
          <tr>
            <th style="text-align:left;background:#f9fafb;border-bottom:1px solid #d1d5db;padding:8px;">Item ID</th>
            <th style="text-align:left;background:#f9fafb;border-bottom:1px solid #d1d5db;padding:8px;">Description</th>
            <th style="text-align:left;background:#f9fafb;border-bottom:1px solid #d1d5db;padding:8px;">Type</th>
            <th style="text-align:right;background:#f9fafb;border-bottom:1px solid #d1d5db;padding:8px;">Qty</th>
            <th style="text-align:right;background:#f9fafb;border-bottom:1px solid #d1d5db;padding:8px;">Unit Price</th>
            <th style="text-align:right;background:#f9fafb;border-bottom:1px solid #d1d5db;padding:8px;">Line Total</th>
          </tr>
        </thead>
        <tbody>${lineItemsHtml}</tbody>
      </table>

      <h3 style="margin:10px 0 6px;font-size:13px;">Payments</h3>
      <table style="width:100%;border-collapse:collapse;font-size:11px;">
        <thead>
          <tr>
            <th style="text-align:left;background:#f9fafb;border-bottom:1px solid #d1d5db;padding:8px;">Payment ID</th>
            <th style="text-align:left;background:#f9fafb;border-bottom:1px solid #d1d5db;padding:8px;">Date</th>
            <th style="text-align:left;background:#f9fafb;border-bottom:1px solid #d1d5db;padding:8px;">Method</th>
            <th style="text-align:left;background:#f9fafb;border-bottom:1px solid #d1d5db;padding:8px;">Reference</th>
            <th style="text-align:right;background:#f9fafb;border-bottom:1px solid #d1d5db;padding:8px;">Amount</th>
          </tr>
        </thead>
        <tbody>${paymentsHtml}</tbody>
      </table>
    </section>`;
  };

  const handlePrintBulkInvoices = async (scope: "page" | "month") => {
    if (scope === "month" && !monthFilter) {
      toast.error("Select a month first.");
      return;
    }

    const sourceInvoices =
      scope === "page" ? paginatedInvoices : filteredAndSortedInvoices;

    const sortedForPrint = [...sourceInvoices].sort((left, right) => {
      const leftTime = left.issued_at ? new Date(left.issued_at).getTime() : 0;
      const rightTime = right.issued_at
        ? new Date(right.issued_at).getTime()
        : 0;

      if (leftTime !== rightTime) {
        return leftTime - rightTime;
      }

      return String(left.display_id || left.bill_id || "").localeCompare(
        String(right.display_id || right.bill_id || ""),
        undefined,
        { numeric: true, sensitivity: "base" },
      );
    });

    if (sortedForPrint.length === 0) {
      toast.error("No invoices available for the selected print scope.");
      return;
    }

    const printWindow = window.open("", "_blank", "width=1100,height=820");
    if (!printWindow) {
      toast.error("Please allow pop-ups to print invoices.");
      return;
    }

    setIsBulkPrinting(true);
    printWindow.document.open();
    printWindow.document.write(
      '<html><body style="font-family:Arial,sans-serif;padding:24px;">Preparing invoices for print...</body></html>',
    );
    printWindow.document.close();

    try {
      const sections: string[] = [];
      const logoUrl = getFuturisTeethLogoUrl(window.location.origin);
      const companyHeader = buildFuturisTeethPrintHeaderHtml(logoUrl);

      for (const invoice of sortedForPrint) {
        const billId = String(invoice.bill_id || "").trim();
        if (!billId) continue;

        const breakdown = await fetchInvoiceBreakdownForPrint(billId);
        sections.push(
          buildInvoiceSectionHtml(invoice, breakdown, {
            keepTogether: false,
            showDivider: true,
          }),
        );
      }

      if (sections.length === 0) {
        toast.error("No printable invoices found.");
        printWindow.close();
        return;
      }

      const titleLabel =
        scope === "month"
          ? `Invoices - ${monthFilter}`
          : `Invoices - Page ${safeCurrentPage}`;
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
    <p class="muted">Generated from FuturisTeeth Billing Invoices on ${escapeHtml(generatedAt)}</p>
    ${sections.join("")}
  </body>
</html>`;

      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.focus();

      window.setTimeout(() => {
        printWindow.print();
      }, 180);

      toast.success(`Preparing ${sections.length} invoice(s) for printing.`);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to print selected invoices.",
      );
    } finally {
      setIsBulkPrinting(false);
    }
  };

  const handlePrintInvoice = async (
    invoice: BillRecord & {
      patients?: { first_name: string; last_name: string } | null;
      appointments?: { type: string } | null;
    },
  ) => {
    const billId = String(invoice.bill_id || "").trim();
    if (!billId) {
      window.alert("Missing bill reference.");
      return;
    }

    try {
      setPrintingBillId(billId);
      const breakdown = await fetchInvoiceBreakdownForPrint(billId);

      const printWindow = window.open("", "_blank", "width=1024,height=768");

      if (!printWindow) {
        window.alert("Please allow pop-ups to print the invoice.");
        return;
      }

      const invoiceId = String(invoice.display_id || billId);
      const logoUrl = getFuturisTeethLogoUrl(window.location.origin);
      const companyHeader = buildFuturisTeethPrintHeaderHtml(logoUrl);
      const generatedAt = new Date().toLocaleString("en-US", {
        year: "numeric",
        month: "short",
        day: "2-digit",
        hour: "numeric",
        minute: "2-digit",
      });
      const sectionHtml = buildInvoiceSectionHtml(invoice, breakdown, {
        keepTogether: false,
        showDivider: false,
      });

      const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Invoice ${escapeHtml(invoiceId)}</title>
    <style>
      body { font-family: Arial, sans-serif; color: #111827; margin: 24px; }
      h1 { margin: 0 0 4px; font-size: 24px; }
      .muted { color: #6b7280; font-size: 12px; margin-bottom: 12px; }
      @media print { body { margin: 12mm; } }
    </style>
  </head>
  <body>
    ${companyHeader}
    <p class="muted">Generated from FuturisTeeth Billing Invoices on ${escapeHtml(generatedAt)}</p>
    ${sectionHtml}
  </body>
</html>`;

      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.focus();
      window.setTimeout(() => {
        printWindow.print();
      }, 150);
    } catch (error) {
      window.alert(
        error instanceof Error ? error.message : "Failed to print invoice.",
      );
    } finally {
      setPrintingBillId(null);
    }
  };

  useEffect(() => {
    if (hasAutoOpenedFromQuery) return;

    const billIdFromQuery = String(searchParams.get("billId") || "").trim();
    if (!billIdFromQuery) return;

    const targetInvoiceExists = invoiceRows.some(
      (invoice) => String(invoice.bill_id || "").trim() === billIdFromQuery,
    );

    if (!targetInvoiceExists) {
      setHasAutoOpenedFromQuery(true);
      return;
    }

    // Ensure deep-linked invoice remains visible even when stale filters exist.
    setSearchTerm("");
    setStatusFilter("all");

    void toggleBreakdown(billIdFromQuery);
    setHasAutoOpenedFromQuery(true);
  }, [hasAutoOpenedFromQuery, invoiceRows, searchParams]);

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
        const patientName = resolveInvoicePatientName(invoice).toLowerCase();
        const appointmentType = resolveInvoiceApptType(invoice).toLowerCase();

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

    if (monthFilter) {
      filtered = filtered.filter((invoice) => {
        const invoiceMonth = getYearMonthValue(invoice.issued_at);
        return invoiceMonth === monthFilter;
      });
    }

    filtered.sort((a, b) => {
      const valueA = getSortValue(a, sortKey);
      const valueB = getSortValue(b, sortKey);

      if (typeof valueA === "number" && typeof valueB === "number") {
        return sortDirection === "asc" ? valueA - valueB : valueB - valueA;
      }

      const comparison = String(valueA).localeCompare(
        String(valueB),
        undefined,
        {
          numeric: true,
          sensitivity: "base",
        },
      );

      return sortDirection === "asc" ? comparison : -comparison;
    });

    return filtered;
  }, [
    invoiceRows,
    searchTerm,
    statusFilter,
    monthFilter,
    sortKey,
    sortDirection,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredAndSortedInvoices.length / PAGE_SIZE),
  );
  const hasDataForSelectedMonth = monthFilter
    ? invoiceRows.some(
        (invoice) => getYearMonthValue(invoice.issued_at) === monthFilter,
      )
    : false;
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const safeStartIndex = (safeCurrentPage - 1) * PAGE_SIZE;
  const safeEndIndex = safeStartIndex + PAGE_SIZE;

  const paginatedInvoices = useMemo(() => {
    const start = (safeCurrentPage - 1) * PAGE_SIZE;
    return filteredAndSortedInvoices.slice(start, start + PAGE_SIZE);
  }, [filteredAndSortedInvoices, safeCurrentPage]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const toggleSort = (column: SortKey) => {
    if (sortKey === column) {
      setSortDirection((currentDirection) =>
        currentDirection === "asc" ? "desc" : "asc",
      );
      return;
    }

    setSortKey(column);
    setSortDirection(column === "issued" ? "desc" : "asc");
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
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

        <input
          type="month"
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg bg-white text-black focus:outline-none focus:ring-2 focus:ring-gray-400"
        />

        <div className="ml-auto flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handlePrintBulkInvoices("page")}
            disabled={isBulkPrinting || paginatedInvoices.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
              />
            </svg>
            {isBulkPrinting ? "Preparing..." : "Export Page"}
          </button>

          <button
            type="button"
            onClick={() => void handlePrintBulkInvoices("month")}
            disabled={
              isBulkPrinting || !monthFilter || !hasDataForSelectedMonth
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
              />
            </svg>
            {isBulkPrinting ? "Preparing..." : "Export Month"}
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg border border-gray-300 bg-white overflow-hidden shadow-sm">
        <div>
          <table className="w-full table-fixed">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-300">
                <th className="w-[12%] px-3 py-3 text-center text-sm font-semibold text-black whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort("invoiceId")}
                    className="mx-auto inline-flex items-center gap-1"
                  >
                    Invoice ID
                    {getSortIcon("invoiceId", sortKey, sortDirection)}
                  </button>
                </th>
                <th className="w-[18%] px-3 py-3 text-center text-sm font-semibold text-black whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort("patient")}
                    className="mx-auto inline-flex items-center gap-1"
                  >
                    Patient
                    {getSortIcon("patient", sortKey, sortDirection)}
                  </button>
                </th>
                <th className="w-[14%] px-3 py-3 text-center text-sm font-semibold text-black whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort("apptType")}
                    className="mx-auto inline-flex items-center gap-1"
                  >
                    Appt. Type
                    {getSortIcon("apptType", sortKey, sortDirection)}
                  </button>
                </th>
                <th className="w-[10%] px-3 py-3 text-center text-sm font-semibold text-black whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort("amount")}
                    className="mx-auto inline-flex items-center gap-1"
                  >
                    Amount
                    {getSortIcon("amount", sortKey, sortDirection)}
                  </button>
                </th>
                <th className="w-[10%] px-3 py-3 text-center text-sm font-semibold text-black whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort("paid")}
                    className="mx-auto inline-flex items-center gap-1"
                  >
                    Paid
                    {getSortIcon("paid", sortKey, sortDirection)}
                  </button>
                </th>
                <th className="w-[10%] px-3 py-3 text-center text-sm font-semibold text-black whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort("balance")}
                    className="mx-auto inline-flex items-center gap-1"
                  >
                    Balance
                    {getSortIcon("balance", sortKey, sortDirection)}
                  </button>
                </th>
                <th className="w-[10%] px-3 py-3 text-center text-sm font-semibold text-black whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort("status")}
                    className="mx-auto inline-flex items-center gap-1"
                  >
                    Status
                    {getSortIcon("status", sortKey, sortDirection)}
                  </button>
                </th>
                <th className="w-[9%] px-3 py-3 text-center text-sm font-semibold text-black whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort("issued")}
                    className="mx-auto inline-flex items-center gap-1"
                  >
                    Issued
                    {getSortIcon("issued", sortKey, sortDirection)}
                  </button>
                </th>
                <th className="w-[9%] px-3 py-3 text-center text-sm font-semibold text-black whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort("dueDate")}
                    className="mx-auto inline-flex items-center gap-1"
                  >
                    Due Date
                    {getSortIcon("dueDate", sortKey, sortDirection)}
                  </button>
                </th>
                <th className="w-[8%] px-3 py-3 text-center text-sm font-semibold text-black whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {paginatedInvoices.length > 0 ? (
                paginatedInvoices.map((invoice) => {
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

                  const isExpanded = expandedBillId === invoice.bill_id;

                  return (
                    <React.Fragment key={invoice.bill_id}>
                      <tr
                        onClick={() =>
                          invoice.bill_id && toggleBreakdown(invoice.bill_id)
                        }
                        className="cursor-pointer border-b border-gray-300 hover:bg-gray-50 transition-colors"
                      >
                        <td className="px-3 py-3 text-sm font-semibold text-black text-center whitespace-nowrap">
                          <span className="rounded px-1 py-0.5 font-semibold text-blue-700 underline underline-offset-2">
                            {invoice.display_id
                              ? invoice.display_id
                              : invoice.bill_id
                                ? invoice.bill_id.substring(0, 8)
                                : "N/A"}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-sm text-gray-700 text-center whitespace-nowrap truncate">
                          {resolveInvoicePatientName(invoice)}
                        </td>
                        <td className="px-3 py-3 text-sm text-gray-700 text-center whitespace-nowrap truncate">
                          {resolveInvoiceApptType(invoice)}
                        </td>
                        <td className="px-3 py-3 text-sm text-center text-black font-medium whitespace-nowrap">
                          {formatAmount(totalAmount)}
                        </td>
                        <td className="px-3 py-3 text-sm text-center text-green-600 font-medium whitespace-nowrap">
                          {formatAmount(amountPaid)}
                        </td>
                        <td className="px-3 py-3 text-sm text-center text-red-600 font-medium whitespace-nowrap">
                          {formatAmount(balance)}
                        </td>
                        <td className="px-3 py-3 text-center whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${getStatusColor(invoice.payment_status)}`}
                          >
                            {invoice.payment_status || "Unknown"}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-sm text-gray-700 whitespace-nowrap">
                          {formatDate(invoice.issued_at)}
                        </td>
                        <td className="px-3 py-3 text-sm text-gray-700 whitespace-nowrap">
                          {formatDate(invoice.due_date)}
                        </td>
                        <td className="px-3 py-3 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                void handlePrintInvoice(invoice);
                              }}
                              disabled={printingBillId === invoice.bill_id}
                              aria-label="Print invoice"
                              title="Print invoice"
                              className="inline-flex h-8 w-8 items-center justify-center cursor-pointer rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {printingBillId === invoice.bill_id ? (
                                <span className="text-[10px] font-semibold">
                                  ...
                                </span>
                              ) : (
                                <IoPrintOutline
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                openPayModal(invoice);
                              }}
                              disabled={!canCollectPayment}
                              aria-label="Record payment"
                              title="Record payment"
                              className="inline-flex h-8 w-8 items-center justify-center cursor-pointer rounded-lg bg-emerald-600 text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                            >
                              <IoCashOutline
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="border-b border-gray-300 bg-slate-50">
                          <td colSpan={10} className="px-6 py-5">
                            {isBreakdownLoading ? (
                              <div className="py-6 text-center text-sm text-gray-600">
                                Loading invoice details...
                              </div>
                            ) : breakdownError ? (
                              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                                {breakdownError}
                              </div>
                            ) : breakdownData?.bill?.bill_id ===
                              invoice.bill_id ? (
                              <div className="space-y-4">
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                                  <div className="rounded-lg border border-gray-200 bg-white p-3">
                                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                                      Subtotal
                                    </p>
                                    <p className="mt-1 text-sm font-semibold text-black">
                                      {formatAmount(
                                        breakdownData.summary.subtotal,
                                      )}
                                    </p>
                                  </div>
                                  <div className="rounded-lg border border-gray-200 bg-white p-3">
                                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                                      Discount
                                    </p>
                                    <p className="mt-1 text-sm font-semibold text-red-700">
                                      {formatAmount(
                                        breakdownData.summary.discount || 0,
                                      )}
                                    </p>
                                  </div>
                                  <div className="rounded-lg border border-gray-200 bg-white p-3">
                                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                                      Tax
                                    </p>
                                    <p className="mt-1 text-sm font-semibold text-emerald-700">
                                      {formatAmount(
                                        breakdownData.summary.tax || 0,
                                      )}
                                    </p>
                                  </div>
                                  <div className="rounded-lg border border-gray-200 bg-white p-3">
                                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                                      Total
                                    </p>
                                    <p className="mt-1 text-sm font-semibold text-black">
                                      {formatAmount(
                                        breakdownData.summary.total ||
                                          breakdownData.bill.total_amount ||
                                          0,
                                      )}
                                    </p>
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                  <div className="rounded-lg border border-gray-200 bg-white p-3">
                                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                                      Paid
                                    </p>
                                    <p className="mt-1 text-sm font-semibold text-green-700">
                                      {formatAmount(
                                        breakdownData.summary.amount_paid,
                                      )}
                                    </p>
                                  </div>
                                  <div className="rounded-lg border border-gray-200 bg-white p-3">
                                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                                      Balance
                                    </p>
                                    <p className="mt-1 text-sm font-semibold text-red-700">
                                      {formatAmount(
                                        breakdownData.summary.balance,
                                      )}
                                    </p>
                                  </div>
                                  <div className="rounded-lg border border-gray-200 bg-white p-3">
                                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                                      Status
                                    </p>
                                    <p className="mt-1 text-sm font-semibold text-black">
                                      {prettifyEnumLabel(
                                        String(
                                          breakdownData.bill.payment_status ||
                                            "unknown",
                                        ),
                                      )}
                                    </p>
                                  </div>
                                </div>

                                <div className="rounded-lg border border-gray-200 bg-white">
                                  <div className="border-b border-gray-200 px-4 py-3 text-sm font-semibold text-black">
                                    Line Items
                                  </div>
                                  <div className="overflow-x-auto">
                                    <table className="w-full min-w-[720px]">
                                      <thead>
                                        <tr className="bg-gray-50 border-b border-gray-200">
                                          <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                                            Item ID
                                          </th>
                                          <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                                            Description
                                          </th>
                                          <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                                            Type
                                          </th>
                                          <th className="px-4 py-2 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">
                                            Qty
                                          </th>
                                          <th className="px-4 py-2 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">
                                            Unit Price
                                          </th>
                                          <th className="px-4 py-2 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">
                                            Line Total
                                          </th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {breakdownData.items.length === 0 ? (
                                          <tr>
                                            <td
                                              colSpan={6}
                                              className="px-4 py-6 text-center text-sm text-gray-600"
                                            >
                                              No line items found.
                                            </td>
                                          </tr>
                                        ) : (
                                          breakdownData.items.map((item) => {
                                            const lineItemType =
                                              getLineItemType(item);

                                            return (
                                              <tr
                                                key={item.item_id}
                                                className="border-b border-gray-100"
                                              >
                                                <td className="px-4 py-2 text-sm text-black">
                                                  {item.display_id ||
                                                    item.item_id.slice(0, 8)}
                                                </td>
                                                <td className="px-4 py-2 text-sm text-gray-700">
                                                  <span className="block max-w-xs whitespace-normal break-words leading-5">
                                                    {formatDescription(
                                                      item.description,
                                                      item.treatments
                                                        ?.treatment_name,
                                                    )}
                                                  </span>
                                                </td>
                                                <td className="px-4 py-2 text-sm text-gray-700">
                                                  <span className="text-sm font-medium text-gray-700">
                                                    {lineItemType}
                                                  </span>
                                                </td>
                                                <td className="px-4 py-2 text-right text-sm text-gray-700">
                                                  {item.quantity}
                                                </td>
                                                <td className="px-4 py-2 text-right text-sm text-gray-700">
                                                  {formatAmount(
                                                    item.unit_price,
                                                  )}
                                                </td>
                                                <td className="px-4 py-2 text-right text-sm font-semibold text-black">
                                                  {formatAmount(
                                                    item.line_total,
                                                  )}
                                                </td>
                                              </tr>
                                            );
                                          })
                                        )}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>

                                <div className="rounded-lg border border-gray-200 bg-white">
                                  <div className="border-b border-gray-200 px-4 py-3 text-sm font-semibold text-black">
                                    Payments
                                  </div>
                                  <div className="overflow-x-auto">
                                    <table className="w-full min-w-[720px]">
                                      <thead>
                                        <tr className="bg-gray-50 border-b border-gray-200">
                                          <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                                            Payment ID
                                          </th>
                                          <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                                            Date
                                          </th>
                                          <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                                            Method
                                          </th>
                                          <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                                            Reference
                                          </th>
                                          <th className="px-4 py-2 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">
                                            Amount
                                          </th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {breakdownData.payments.length === 0 ? (
                                          <tr>
                                            <td
                                              colSpan={5}
                                              className="px-4 py-6 text-center text-sm text-gray-600"
                                            >
                                              No payments yet.
                                            </td>
                                          </tr>
                                        ) : (
                                          breakdownData.payments.map(
                                            (payment) => (
                                              <tr
                                                key={payment.payment_id}
                                                className="border-b border-gray-100"
                                              >
                                                <td className="px-4 py-2 text-sm text-black">
                                                  {payment.display_id ||
                                                    payment.payment_id.slice(
                                                      0,
                                                      8,
                                                    )}
                                                </td>
                                                <td className="px-4 py-2 text-sm text-gray-700">
                                                  {formatDate(payment.paid_at)}
                                                </td>
                                                <td className="px-4 py-2 text-sm text-gray-700">
                                                  {prettifyEnumLabel(
                                                    String(
                                                      payment.payment_method ||
                                                        "-",
                                                    ),
                                                  )}
                                                </td>
                                                <td className="px-4 py-2 text-sm text-gray-700">
                                                  {payment.reference_no || "-"}
                                                </td>
                                                <td className="px-4 py-2 text-right text-sm font-semibold text-green-700">
                                                  {formatAmount(payment.amount)}
                                                </td>
                                              </tr>
                                            ),
                                          )
                                        )}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              </div>
                            ) : null}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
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

      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
        <div className="text-xs text-slate-600">
          {filteredAndSortedInvoices.length === 0
            ? "Showing 0 of 0"
            : `Showing ${safeStartIndex + 1}-${Math.min(safeEndIndex, filteredAndSortedInvoices.length)} of ${filteredAndSortedInvoices.length}`}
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
            onClick={() =>
              setCurrentPage((page) => Math.min(totalPages, page + 1))
            }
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
