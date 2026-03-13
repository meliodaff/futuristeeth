"use client";

import { FaPills, FaClock } from "react-icons/fa";
import Link from "next/link";

interface Prescription {
  prescription_id: string;
  patient_name: string;
  medication_name: string;
  created_at: string;
  days_active: number;
}

interface ActivePrescriptionsProps {
  prescriptions?: Prescription[];
}

export default function ActivePrescriptions({
  prescriptions = [],
}: ActivePrescriptionsProps) {
  // Mock data if no prescriptions provided
  const mockPrescriptions: Prescription[] = [
    {
      prescription_id: "rx-001",
      patient_name: "Maria Santos",
      medication_name: "Amoxicillin 500mg",
      created_at: "Mar 10",
      days_active: 3,
    },
    {
      prescription_id: "rx-002",
      patient_name: "Jose Reyes",
      medication_name: "Ibuprofen 400mg",
      created_at: "Mar 8",
      days_active: 5,
    },
    {
      prescription_id: "rx-003",
      patient_name: "Ana Cruz",
      medication_name: "Metronidazole 250mg",
      created_at: "Mar 5",
      days_active: 8,
    },
  ];

  const displayPrescriptions =
    prescriptions && prescriptions.length > 0
      ? prescriptions
      : mockPrescriptions;

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-5 sm:p-6 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg sm:text-xl font-bold text-emerald-900 flex items-center gap-2">
          <FaPills className="text-emerald-600" />
          Active Prescriptions
        </h2>
        <Link
          href="/doctor/prescription"
          className="text-emerald-600 hover:text-emerald-700 text-sm font-medium"
        >
          View All →
        </Link>
      </div>

      <div className="space-y-3">
        {displayPrescriptions.length === 0 ? (
          <p className="text-gray-500 text-center py-4 text-sm">
            No active prescriptions
          </p>
        ) : (
          displayPrescriptions.map((rx) => (
            <Link
              key={rx.prescription_id}
              href={`/doctor/prescription/${rx.prescription_id}`}
            >
              <div className="p-3 bg-gray-50 hover:bg-emerald-50 rounded-lg transition-colors duration-150 border border-gray-200 hover:border-emerald-200">
                <p className="font-medium text-sm text-gray-900">
                  {rx.patient_name}
                </p>
                <p className="text-xs text-gray-600 mt-1">
                  {rx.medication_name}
                </p>
                <div className="flex items-center justify-between mt-2">
                  <span className="text-xs text-gray-500">
                    Prescribed: {rx.created_at}
                  </span>
                  <div className="flex items-center gap-1 text-xs text-emerald-600 font-medium">
                    <FaClock className="text-xs" />
                    {rx.days_active}d active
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
