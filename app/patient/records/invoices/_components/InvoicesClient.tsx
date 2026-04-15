"use client";

import { useMemo, useState } from "react";

type LatestPaymentView = {
  amount: number | null;
  paymentMethod: string | null;
  paidAt: string | null;
  referenceNo: string | null;
};

export type PatientInvoiceView = {
  id: string;
  displayId: string | null;
  subtotal: number | null;
  discount: number | null;
  tax: number | null;
  totalAmount: number | null;
  amountPaid: number | null;
  balance: number | null;
  paymentStatus: string | null;
  dueDate: string | null;
  issuedAt: string | null;
  notes: string | null;
  appointmentDisplayId: string | null;
  appointmentDate: string | null;
  appointmentType: string | null;
  paymentCount: number;
  paidFromPayments: number;
  latestPayment: LatestPaymentView | null;
};

type Props = {
  rows: PatientInvoiceView[];
  paymentsErrorMessage: string | null;
};

const PAGE_SIZE = 6;

const formatCurrency = (value: number | null) => {
  if (typeof value !== "number") return "-";
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    maximumFractionDigits: 2,
  }).format(value);
};

const toTitleLabel = (value: string | null | undefined) => {
  const source = String(value || "").trim();
  if (!source) return "-";

  return source
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
};

const getPaymentStatusStyles = (status: string | null) => {
  const normalized = String(status || "").toLowerCase();

  if (normalized === "paid") {
    return "bg-emerald-100 text-emerald-700 ring-emerald-200";
  }

  if (normalized === "partial") {
    return "bg-amber-100 text-amber-700 ring-amber-200";
  }

  if (normalized === "unpaid") {
    return "bg-rose-100 text-rose-700 ring-rose-200";
  }

  return "bg-slate-100 text-slate-700 ring-slate-200";
};

export default function InvoicesClient({ rows, paymentsErrorMessage }: Props) {
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);

  const filteredRows = useMemo(() => {
    const fromTime = fromDate
      ? new Date(`${fromDate}T00:00:00`).getTime()
      : null;
    const toTime = toDate ? new Date(`${toDate}T23:59:59`).getTime() : null;

    return rows.filter((row) => {
      if (!row.issuedAt) {
        return !fromTime && !toTime;
      }

      const issued = new Date(row.issuedAt).getTime();
      if (Number.isNaN(issued)) {
        return !fromTime && !toTime;
      }

      if (fromTime && issued < fromTime) return false;
      if (toTime && issued > toTime) return false;
      return true;
    });
  }, [rows, fromDate, toDate]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const paginatedRows = filteredRows.slice(startIndex, startIndex + PAGE_SIZE);

  const clearFilters = () => {
    setFromDate("");
    setToDate("");
    setPage(1);
  };

  const onDateChange = (setter: (value: string) => void, value: string) => {
    setter(value);
    setPage(1);
  };

  return (
    <div className="w-full min-w-0 max-w-full space-y-4 overflow-x-hidden">
      {paymentsErrorMessage && (
        <div className="rounded-2xl border-l-4 border-amber-400 bg-amber-50 p-4 shadow-sm sm:p-6">
          <p className="break-words text-xs text-amber-700 sm:text-sm">
            Payments details are partially unavailable right now:{" "}
            {paymentsErrorMessage}
          </p>
        </div>
      )}

      <div className="rounded-2xl border border-[#c8dbdd]/70 bg-white/80 p-4 shadow-sm backdrop-blur sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:items-end">
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.14em] text-[#045458]/70">
              From Date
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(event) =>
                onDateChange(setFromDate, event.target.value)
              }
              className="w-full rounded-xl border border-[#c8dbdd] bg-white px-3 py-2 text-sm text-slate-700 outline-none ring-[#8eb6b8] focus:ring-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.14em] text-[#045458]/70">
              To Date
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(event) => onDateChange(setToDate, event.target.value)}
              className="w-full rounded-xl border border-[#c8dbdd] bg-white px-3 py-2 text-sm text-slate-700 outline-none ring-[#8eb6b8] focus:ring-2"
            />
          </div>
          <div>
            <button
              type="button"
              onClick={clearFilters}
              className="w-full rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-200"
            >
              Clear Filters
            </button>
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Showing {filteredRows.length} invoice record
          {filteredRows.length === 1 ? "" : "s"}.
        </p>
      </div>

      {paginatedRows.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#c8dbdd] bg-white/60 p-8 text-center sm:p-12">
          <h3 className="text-sm font-bold text-slate-700 sm:text-base">
            No invoice records for selected range
          </h3>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Try widening the date filters to see more billing history.
          </p>
        </div>
      ) : (
        <>
          <div className="grid w-full min-w-0 grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2">
            {paginatedRows.map((invoice) => (
              <div
                key={invoice.id}
                className="w-full min-w-0 max-w-full overflow-hidden rounded-[1.25rem] border border-[#c8dbdd]/80 bg-white/75 p-4 shadow-sm backdrop-blur-sm sm:p-5"
              >
                <div className="mb-2 flex items-start justify-between gap-2">
                  <p className="min-w-0 break-all text-[10px] font-bold uppercase tracking-widest text-[#045458]/70">
                    {invoice.displayId || "Invoice"}
                  </p>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest ring-1 ${getPaymentStatusStyles(invoice.paymentStatus)}`}
                  >
                    {toTitleLabel(invoice.paymentStatus)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50/60 p-2.5 ring-1 ring-slate-100">
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400">
                      Total
                    </p>
                    <p className="text-xs font-semibold text-slate-700">
                      {formatCurrency(invoice.totalAmount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400">
                      Balance
                    </p>
                    <p className="text-xs font-semibold text-slate-700">
                      {formatCurrency(invoice.balance)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400">
                      Subtotal
                    </p>
                    <p className="text-xs font-semibold text-slate-700">
                      {formatCurrency(invoice.subtotal)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400">
                      Tax
                    </p>
                    <p className="text-xs font-semibold text-slate-700">
                      {formatCurrency(invoice.tax)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400">
                      Discount
                    </p>
                    <p className="text-xs font-semibold text-slate-700">
                      {formatCurrency(invoice.discount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400">
                      Amount Paid
                    </p>
                    <p className="text-xs font-semibold text-slate-700">
                      {formatCurrency(invoice.amountPaid)}
                    </p>
                  </div>
                </div>

                <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <p className="break-all">
                    <span className="font-semibold text-slate-700">
                      Appointment:
                    </span>{" "}
                    {invoice.appointmentDisplayId || "-"}
                  </p>
                  <p className="break-all">
                    <span className="font-semibold text-slate-700">
                      Appointment Type:
                    </span>{" "}
                    {toTitleLabel(invoice.appointmentType)}
                  </p>
                  <p className="break-words">
                    <span className="font-semibold text-slate-700">
                      Appointment Date:
                    </span>{" "}
                    {invoice.appointmentDate
                      ? new Date(invoice.appointmentDate).toLocaleDateString(
                          "en-PH",
                          {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          },
                        )
                      : "-"}
                  </p>
                  <p className="break-words">
                    <span className="font-semibold text-slate-700">
                      Issued:
                    </span>{" "}
                    {invoice.issuedAt
                      ? new Date(invoice.issuedAt).toLocaleString("en-PH", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "-"}
                  </p>
                  <p className="break-words">
                    <span className="font-semibold text-slate-700">
                      Due Date:
                    </span>{" "}
                    {invoice.dueDate
                      ? new Date(invoice.dueDate).toLocaleDateString("en-PH", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })
                      : "-"}
                  </p>
                  <p className="break-words">
                    <span className="font-semibold text-slate-700">
                      Payment Entries:
                    </span>{" "}
                    {invoice.paymentCount}
                  </p>
                  <p className="break-words">
                    <span className="font-semibold text-slate-700">
                      Paid (from payments):
                    </span>{" "}
                    {formatCurrency(invoice.paidFromPayments)}
                  </p>
                  {invoice.latestPayment && (
                    <>
                      <p className="break-words">
                        <span className="font-semibold text-slate-700">
                          Latest Payment Method:
                        </span>{" "}
                        {toTitleLabel(invoice.latestPayment.paymentMethod)}
                      </p>
                      <p className="break-words">
                        <span className="font-semibold text-slate-700">
                          Latest Payment Date:
                        </span>{" "}
                        {invoice.latestPayment.paidAt
                          ? new Date(
                              invoice.latestPayment.paidAt,
                            ).toLocaleString("en-PH", {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "-"}
                      </p>
                      <p className="break-all">
                        <span className="font-semibold text-slate-700">
                          Reference No:
                        </span>{" "}
                        {invoice.latestPayment.referenceNo || "-"}
                      </p>
                    </>
                  )}
                </div>

                {invoice.notes && (
                  <div className="mt-3 rounded-xl bg-white p-3 ring-1 ring-slate-100">
                    <p className="break-all text-xs text-slate-600">
                      <span className="font-semibold text-slate-700">
                        Notes:
                      </span>{" "}
                      {invoice.notes}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-[#c8dbdd]/70 bg-white/80 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between sm:text-sm">
            <p className="text-slate-600">
              Page {currentPage} of {totalPages}
            </p>
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <button
                type="button"
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                disabled={currentPage === 1}
                className="flex-1 rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() =>
                  setPage((value) => Math.min(totalPages, value + 1))
                }
                disabled={currentPage === totalPages}
                className="flex-1 rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
