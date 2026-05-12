"use client";

import { useMemo, useState } from "react";
import { FaSort, FaSortDown, FaSortUp } from "react-icons/fa";

type BillingItem = {
  displayId: string;
  billId: string;
  appointmentId: string;
  totalAmount: number;
  amountPaid: number;
  balance: number;
  paymentStatus: string;
  issuedDate: string;
  dueDate: string;
};

type BillingTabProps = {
  billing: BillingItem[];
};

type BillingSortKey =
  | "displayId"
  | "issuedDate"
  | "dueDate"
  | "paymentStatus"
  | "totalAmount"
  | "amountPaid"
  | "balance";

const formatDate = (value: string) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
};

const formatAmount = (value: number) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  }).format(value || 0);

const statusBadgeClass = (status: string) => {
  const lowered = status.toLowerCase();

  if (lowered.includes("paid"))
    return "bg-green-100 text-green-800 border-green-300";
  if (lowered.includes("partial")) {
    return "bg-amber-100 text-amber-800 border-amber-300";
  }
  if (lowered.includes("unpaid"))
    return "bg-red-100 text-red-800 border-red-300";

  return "bg-slate-100 text-slate-800 border-slate-200";
};

export default function BillingTab({ billing }: BillingTabProps) {
  const [billingSort, setBillingSort] = useState<{
    key: BillingSortKey;
    direction: "asc" | "desc";
  }>({ key: "issuedDate", direction: "desc" });
  const [currentBillingPage, setCurrentBillingPage] = useState(1);

  const BILLING_PAGE_SIZE = 10;

  const totalBilled = billing.reduce((sum, item) => sum + item.totalAmount, 0);
  const totalPaid = billing.reduce((sum, item) => sum + item.amountPaid, 0);
  const totalBalance = billing.reduce((sum, item) => sum + item.balance, 0);

  const sortedBilling = useMemo(() => {
    const sorted = [...billing];

    sorted.sort((a, b) => {
      let aValue: string | number = "";
      let bValue: string | number = "";

      switch (billingSort.key) {
        case "displayId":
          aValue = a.displayId || "";
          bValue = b.displayId || "";
          break;
        case "issuedDate":
          aValue = new Date(a.issuedDate || "").getTime() || 0;
          bValue = new Date(b.issuedDate || "").getTime() || 0;
          break;
        case "dueDate":
          aValue = new Date(a.dueDate || "").getTime() || 0;
          bValue = new Date(b.dueDate || "").getTime() || 0;
          break;
        case "paymentStatus":
          aValue = a.paymentStatus || "";
          bValue = b.paymentStatus || "";
          break;
        case "totalAmount":
          aValue = a.totalAmount || 0;
          bValue = b.totalAmount || 0;
          break;
        case "amountPaid":
          aValue = a.amountPaid || 0;
          bValue = b.amountPaid || 0;
          break;
        case "balance":
          aValue = a.balance || 0;
          bValue = b.balance || 0;
          break;
        default:
          aValue = "";
          bValue = "";
      }

      if (typeof aValue === "number" && typeof bValue === "number") {
        return billingSort.direction === "asc"
          ? aValue - bValue
          : bValue - aValue;
      }

      const compare = String(aValue).localeCompare(String(bValue), undefined, {
        sensitivity: "base",
        numeric: true,
      });

      return billingSort.direction === "asc" ? compare : -compare;
    });

    return sorted;
  }, [billing, billingSort]);

  const totalBillingPages = Math.max(
    1,
    Math.ceil(sortedBilling.length / BILLING_PAGE_SIZE),
  );
  const safeBillingPage = Math.min(currentBillingPage, totalBillingPages);
  const billingStartIndex = (safeBillingPage - 1) * BILLING_PAGE_SIZE;
  const billingEndIndex = billingStartIndex + BILLING_PAGE_SIZE;
  const paginatedBilling = sortedBilling.slice(
    billingStartIndex,
    billingEndIndex,
  );

  const handleBillingSort = (key: BillingSortKey) => {
    setCurrentBillingPage(1);
    setBillingSort((previous) => {
      if (previous.key === key) {
        return {
          key,
          direction: previous.direction === "asc" ? "desc" : "asc",
        };
      }

      return { key, direction: "asc" };
    });
  };

  const SortIcon = ({ sortKey }: { sortKey: BillingSortKey }) => {
    if (billingSort.key !== sortKey) {
      return <FaSort className="h-3 w-3 text-slate-400" aria-hidden="true" />;
    }

    return billingSort.direction === "asc" ? (
      <FaSortUp className="h-3 w-3 text-slate-700" aria-hidden="true" />
    ) : (
      <FaSortDown className="h-3 w-3 text-slate-700" aria-hidden="true" />
    );
  };

  const renderSortableHeader = (label: string, key: BillingSortKey) => (
    <button
      type="button"
      onClick={() => handleBillingSort(key)}
      className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-600 hover:text-slate-900"
    >
      <span>{label}</span>
      <SortIcon sortKey={key} />
    </button>
  );

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-slate-900">Billing</h2>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Billed
          </p>
          <p className="mt-1 text-xl font-semibold text-slate-900">
            {formatAmount(totalBilled)}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Paid
          </p>
          <p className="mt-1 text-xl font-semibold text-slate-900">
            {formatAmount(totalPaid)}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Outstanding
          </p>
          <p className="mt-1 text-xl font-semibold text-slate-900">
            {formatAmount(totalBalance)}
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-220">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  {renderSortableHeader("Bill ID", "displayId")}
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  {renderSortableHeader("Issued Date", "issuedDate")}
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  {renderSortableHeader("Due Date", "dueDate")}
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  {renderSortableHeader("Status", "paymentStatus")}
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  {renderSortableHeader("Total Amount", "totalAmount")}
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  {renderSortableHeader("Amount Paid", "amountPaid")}
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  {renderSortableHeader("Balance", "balance")}
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedBilling.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-sm text-slate-600"
                  >
                    No billing records found for this patient.
                  </td>
                </tr>
              ) : (
                paginatedBilling.map((item) => (
                  <tr
                    key={item.billId || item.appointmentId}
                    className="border-b border-slate-200 last:border-b-0 odd:bg-white even:bg-slate-50/60"
                  >
                    <td className="px-4 py-3 text-center text-sm font-bold text-slate-900">
                      {item.displayId || "-"}
                    </td>
                    <td className="px-4 py-3 text-center text-sm text-slate-800">
                      {formatDate(item.issuedDate)}
                    </td>
                    <td className="px-4 py-3 text-center text-sm text-slate-800">
                      {formatDate(item.dueDate)}
                    </td>
                    <td className="px-4 py-3 text-center text-sm text-slate-800">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${statusBadgeClass(item.paymentStatus)}`}
                      >
                        {item.paymentStatus || "-"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center text-sm text-slate-900">
                      {formatAmount(item.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-center text-sm text-slate-900">
                      {formatAmount(item.amountPaid)}
                    </td>
                    <td className="px-4 py-3 text-center text-sm text-slate-900">
                      {formatAmount(item.balance)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

      </div>

      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
        <div className="text-xs text-slate-600">
          {sortedBilling.length === 0
            ? "Showing 0 of 0"
            : `Showing ${billingStartIndex + 1}-${Math.min(billingEndIndex, sortedBilling.length)} of ${sortedBilling.length}`}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setCurrentBillingPage(1)}
            disabled={safeBillingPage === 1}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            First
          </button>
          <button
            type="button"
            onClick={() => setCurrentBillingPage((page) => Math.max(1, page - 1))}
            disabled={safeBillingPage === 1}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Previous
          </button>
          <div className="flex items-center gap-1">
            <span className="text-xs text-slate-600">
              Page {safeBillingPage} of {totalBillingPages}
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              setCurrentBillingPage((page) => Math.min(totalBillingPages, page + 1))
            }
            disabled={safeBillingPage === totalBillingPages}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Next
          </button>
          <button
            type="button"
            onClick={() => setCurrentBillingPage(totalBillingPages)}
            disabled={safeBillingPage === totalBillingPages}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Last
          </button>
        </div>
      </div>
    </div>
  );
}
