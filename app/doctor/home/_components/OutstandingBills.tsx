"use client";

import { FaExclamationTriangle, FaMoneyBill } from "react-icons/fa";
import { LuPhilippinePeso } from "react-icons/lu";
import Link from "next/link";

interface Bill {
  bill_id: string;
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
}

export default function OutstandingBills({
  bills = [],
}: OutstandingBillsProps) {
  // Mock data if no bills provided
  const mockBills: Bill[] = [
    {
      bill_id: "bill-001",
      patient_name: "John Smith",
      appointment_type: "Root Canal",
      amount_due: 2500,
      total_amount: 2500,
      amount_paid: 0,
      payment_status: "unpaid",
      days_old: 15,
    },
    {
      bill_id: "bill-002",
      patient_name: "Sarah Johnson",
      appointment_type: "Cleaning & Filling",
      amount_due: 1200,
      total_amount: 2400,
      amount_paid: 1200,
      payment_status: "partial",
      days_old: 8,
    },
    {
      bill_id: "bill-003",
      patient_name: "Michael Brown",
      appointment_type: "Crown Installation",
      amount_due: 3800,
      total_amount: 3800,
      amount_paid: 0,
      payment_status: "unpaid",
      days_old: 3,
    },
  ];

  const displayBills = bills && bills.length > 0 ? bills : mockBills;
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
            href="/doctor/billing"
            className="text-emerald-600 hover:text-emerald-700 text-xs font-medium"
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
            <Link key={bill.bill_id} href={`/doctor/bill/${bill.bill_id}`}>
              <div className="p-2 bg-gray-50 hover:bg-red-50 rounded transition-colors duration-150 border border-gray-200 hover:border-red-200 cursor-pointer">
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-xs text-gray-900 truncate">
                      {bill.patient_name}
                    </p>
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
