"use client";

import { FaExclamationTriangle } from "react-icons/fa";
import { LuPhilippinePeso } from "react-icons/lu";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

interface Bill {
  bill_id: string;
  display_id?: string;
  patient_name: string;
  appointment_type: string;
  amount_due: number;
  total_amount: number;
  amount_paid: number;
  payment_status: string;
  days_old: number;
  issued_at?: string | null;
}

interface OutstandingBillsProps {
  bills?: Bill[];
  totalOutstanding?: number;
  totalCount?: number;
  loading?: boolean;
}

const PAGE_SIZE = 10;

function formatCurrency(value: number): string {
  return (
    "₱" +
    value.toLocaleString("en-PH", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })
  );
}

function formatType(type: string): string {
  return type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function OutstandingBillsSkeleton() {
  return (
    <div className="animate-pulse bg-white rounded-xl border border-gray-200 shadow-sm p-4">
      <div className="h-5 w-40 rounded bg-gray-200 mb-4" />
      <div className="h-16 rounded-lg bg-red-100 mb-4" />
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-16 rounded-lg bg-gray-100" />
        ))}
      </div>
    </div>
  );
}

export default function OutstandingBills({
  bills = [],
  totalOutstanding,
  totalCount,
  loading = false,
}: OutstandingBillsProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const clinicMonthName = useMemo(
    () =>
      new Intl.DateTimeFormat("en-US", {
        month: "long",
        timeZone: "Asia/Manila",
      }).format(new Date()),
    [],
  );

  if (loading) return <OutstandingBillsSkeleton />;

  const displayBills = bills || [];
  const sortedBills = useMemo(() => {
    return [...displayBills].sort((a, b) => {
      const aIssuedAt = a.issued_at ? new Date(a.issued_at).getTime() : 0;
      const bIssuedAt = b.issued_at ? new Date(b.issued_at).getTime() : 0;

      if (aIssuedAt !== bIssuedAt) {
        return bIssuedAt - aIssuedAt;
      }

      const aOverdue = a.days_old > 7;
      const bOverdue = b.days_old > 7;

      if (aOverdue !== bOverdue) {
        return aOverdue ? -1 : 1;
      }

      return b.amount_due - a.amount_due;
    });
  }, [displayBills]);

  const totalPages = Math.max(1, Math.ceil(sortedBills.length / PAGE_SIZE));

  useEffect(() => {
    setCurrentPage(1);
  }, [sortedBills.length]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * PAGE_SIZE;
  const endIndex = startIndex + PAGE_SIZE;
  const pagedBills = sortedBills.slice(startIndex, endIndex);

  const resolvedOutstanding =
    typeof totalOutstanding === "number"
      ? totalOutstanding
      : displayBills.reduce((sum, b) => sum + b.amount_due, 0);
  const resolvedCount =
    typeof totalCount === "number" ? totalCount : displayBills.length;

  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-bold text-emerald-900 flex items-center gap-2">
          <LuPhilippinePeso className="text-red-500 text-lg" />
          Outstanding Bills ({clinicMonthName})
        </h2>
        <Link
          href="/doctor/billing/invoices"
          className="text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors"
        >
          View All →
        </Link>
      </div>

      {/* Total Outstanding Banner */}
      <div className="bg-gradient-to-r from-red-50 to-rose-100 border border-red-200 rounded-xl p-4 mb-4">
        <p className="text-xs font-semibold text-red-600 uppercase tracking-wide mb-1">
          Total Outstanding
        </p>
        <p className="text-3xl font-bold text-red-800">
          {formatCurrency(resolvedOutstanding)}
        </p>
        {resolvedCount > 0 && (
          <p className="text-xs text-red-500 mt-1">
            {resolvedCount} unpaid bill{resolvedCount !== 1 ? "s" : ""}
          </p>
        )}
      </div>

      {/* Bill Cards */}
      <div className="space-y-2">
        {sortedBills.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-4">
            No outstanding bills
          </p>
        ) : (
          pagedBills.map((bill) => (
            <Link
              key={bill.bill_id}
              href={`/doctor/billing/invoices?billId=${bill.bill_id}`}
            >
              <div className="group flex items-center justify-between p-3 rounded-xl border border-gray-100 bg-gray-50 hover:bg-red-50 hover:border-red-200 transition-all duration-150 cursor-pointer">
                {/* Left: patient info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <p className="text-sm font-semibold text-gray-900 truncate group-hover:text-red-900 transition-colors">
                      {bill.patient_name}
                    </p>
                    {bill.display_id && (
                      <span className="shrink-0 text-xs font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                        {bill.display_id}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 truncate">
                    {formatType(bill.appointment_type)}
                  </p>
                  {bill.days_old > 7 && (
                    <div className="flex items-center gap-1 mt-1">
                      <FaExclamationTriangle className="text-orange-400 text-[10px] shrink-0" />
                      <span className="text-[10px] font-medium text-orange-500">
                        {bill.days_old}d overdue
                      </span>
                    </div>
                  )}
                </div>

                {/* Right: amount */}
                <div className="text-right shrink-0 ml-3">
                  <p className="text-sm font-bold text-red-600">
                    {formatCurrency(bill.amount_due)}
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {bill.payment_status === "partial" ? "Partial" : "Unpaid"}
                  </p>
                </div>
              </div>
            </Link>
          ))
        )}
      </div>

      {sortedBills.length > 0 && (
        <div className="mt-4 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
          <div className="text-xs text-slate-600">
            Showing {startIndex + 1}-{Math.min(endIndex, sortedBills.length)} of{" "}
            {sortedBills.length}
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
            <div className="flex items-center px-1">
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
      )}
    </div>
  );
}
