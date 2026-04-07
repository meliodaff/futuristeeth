"use client";

import { FaExclamationTriangle } from "react-icons/fa";
import { LuPhilippinePeso } from "react-icons/lu";
import Link from "next/link";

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
}

interface OutstandingBillsProps {
  bills?: Bill[];
  loading?: boolean;
}

function formatCurrency(value: number): string {
  return "₱" + value.toLocaleString("en-PH", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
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

export default function OutstandingBills({ bills = [], loading = false }: OutstandingBillsProps) {
  if (loading) return <OutstandingBillsSkeleton />;

  const displayBills = bills || [];
  const totalOutstanding = displayBills.reduce((sum, b) => sum + b.amount_due, 0);

  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-bold text-emerald-900 flex items-center gap-2">
          <LuPhilippinePeso className="text-red-500 text-lg" />
          Outstanding Bills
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
        <p className="text-xs font-semibold text-red-600 uppercase tracking-wide mb-1">Total Outstanding</p>
        <p className="text-3xl font-bold text-red-800">{formatCurrency(totalOutstanding)}</p>
        {displayBills.length > 0 && (
          <p className="text-xs text-red-500 mt-1">{displayBills.length} unpaid bill{displayBills.length !== 1 ? "s" : ""}</p>
        )}
      </div>

      {/* Bill Cards */}
      <div className="space-y-2">
        {displayBills.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-4">No outstanding bills</p>
        ) : (
          displayBills.slice(0, 5).map((bill) => (
            <Link key={bill.bill_id} href={`/doctor/billing/invoices?billId=${bill.bill_id}`}>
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
                  <p className="text-xs text-gray-500 truncate">{formatType(bill.appointment_type)}</p>
                  {bill.days_old > 7 && (
                    <div className="flex items-center gap-1 mt-1">
                      <FaExclamationTriangle className="text-orange-400 text-[10px] shrink-0" />
                      <span className="text-[10px] font-medium text-orange-500">{bill.days_old}d overdue</span>
                    </div>
                  )}
                </div>

                {/* Right: amount */}
                <div className="text-right shrink-0 ml-3">
                  <p className="text-sm font-bold text-red-600">{formatCurrency(bill.amount_due)}</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {bill.payment_status === "partial" ? "Partial" : "Unpaid"}
                  </p>
                </div>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
