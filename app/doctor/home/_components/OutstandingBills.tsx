"use client";

import { FaExclamationTriangle, FaMoneyBill } from "react-icons/fa";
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

function OutstandingBillsSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-slate-200 bg-white p-4">
      <div className="h-5 w-40 rounded bg-slate-200" />
      <div className="mt-4 space-y-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="grid grid-cols-12 gap-2">
            <div className="col-span-4 h-4 rounded bg-slate-200" />
            <div className="col-span-4 h-4 rounded bg-slate-200" />
            <div className="col-span-2 h-4 rounded bg-slate-200" />
            <div className="col-span-2 h-4 rounded bg-slate-200" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function OutstandingBills({
  bills = [],
  loading = false,
}: OutstandingBillsProps) {
  if (loading) {
    return <OutstandingBillsSkeleton />;
  }

  const displayBills = bills || [];
  const totalOutstanding = displayBills.reduce(
    (sum, bill) => sum + bill.amount_due,
    0,
  );

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
      {/* Header with Total */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-emerald-900 flex items-center gap-2">
            <LuPhilippinePeso className="text-red-600" />
            Outstanding Bills
          </h2>
          <Link
            href="/doctor/billing/invoices"
            className="text-slate-600 hover:text-slate-900 text-xs font-medium"
          >
            View All →
          </Link>
        </div>

        {/* Total Outstanding */}
        <div className="bg-gradient-to-r from-red-50 to-red-100 border border-red-200 rounded-lg p-3">
          <p className="text-xs text-red-700 font-medium mb-1">
            Total Outstanding
          </p>
          <p className="text-2xl font-bold text-red-900">
            ₱
            {totalOutstanding.toLocaleString("en-PH", {
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            })}
          </p>
        </div>
      </div>

      {/* Bills Breakdown */}
      <div className="space-y-2">
        {displayBills.length === 0 ? (
          <p className="text-gray-500 text-center py-3 text-sm">
            No outstanding bills
          </p>
        ) : (
          displayBills.slice(0, 5).map((bill) => (
            <Link
              key={bill.bill_id}
              href={`/doctor/billing/invoices?billId=${bill.bill_id}`}
            >
              <div className="p-2 bg-gray-50 hover:bg-red-50 rounded transition-colors duration-150 border border-gray-200 hover:border-red-200 cursor-pointer">
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-medium text-xs text-gray-900 truncate">
                        {bill.patient_name}
                      </p>
                      {bill.display_id && (
                        <span className="text-xs font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded shrink-0">
                          {bill.display_id}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-600 truncate">
                      {bill.appointment_type}
                    </p>
                    {bill.days_old > 7 && (
                      <div className="flex items-center gap-1 mt-1">
                        <FaExclamationTriangle className="text-orange-500 text-xs" />
                        <span className="text-xs text-orange-600 font-medium">
                          {bill.days_old}d old
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="text-right shrink-0 ml-2">
                    <p className="font-bold text-red-700 text-xs">
                      ₱
                      {bill.amount_due.toLocaleString("en-PH", {
                        minimumFractionDigits: 0,
                        maximumFractionDigits: 0,
                      })}
                    </p>
                    <p className="text-xs text-gray-500">
                      {bill.payment_status === "partial" ? "Partial" : "Unpaid"}
                    </p>
                  </div>
                </div>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
