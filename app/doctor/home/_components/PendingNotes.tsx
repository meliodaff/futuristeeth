"use client";

import { FaExclamationCircle, FaFileAlt } from "react-icons/fa";
import Link from "next/link";

interface PendingNote {
  appointment_id: string;
  patient_name: string;
  appointment_type: string;
  appointment_time: string;
}

interface PendingNotesProps {
  appointments?: PendingNote[];
  loading?: boolean;
}

function PendingNotesSkeleton() {
  return (
    <div className="animate-pulse rounded-lg border-2 border-amber-200 bg-amber-50 p-4 sm:p-5">
      <div className="h-6 w-64 rounded bg-amber-200" />
      <div className="mt-4 space-y-2">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="rounded-lg border border-amber-100 bg-white p-3"
          >
            <div className="h-4 w-40 rounded bg-slate-200" />
            <div className="mt-2 h-3 w-52 rounded bg-slate-200" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function PendingNotes({
  appointments = [],
  loading = false,
}: PendingNotesProps) {
  if (loading && appointments.length === 0) {
    return <PendingNotesSkeleton />;
  }

  if (!appointments || appointments.length === 0) return null;

  return (
    <div className="bg-amber-50 border-2 border-amber-300 rounded-lg p-4 sm:p-5">
      <div className="flex items-start gap-4">
        <div className="shrink-0 mt-0.5">
          <FaExclamationCircle className="text-amber-600 text-xl" />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-lg font-bold text-amber-900 mb-3">
            {appointments.length} Appointment
            {appointments.length !== 1 ? "s" : ""} Pending Clinical Notes
          </h2>
          <div className="space-y-2">
            {appointments.map((apt, index) => (
              <div key={index}>
                <Link href={`/doctor/appointment/${apt.appointment_id}`}>
                  <div className="flex items-center justify-between p-3 bg-white border border-amber-200 rounded-lg hover:bg-amber-50 transition-colors duration-150">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm text-gray-900 truncate">
                        {apt.patient_name}
                      </p>
                      <p className="text-xs text-gray-600">
                        {apt.appointment_type} • {apt.appointment_time}
                      </p>
                    </div>
                    <div className="shrink-0 ml-3">
                      <FaFileAlt className="text-amber-600" />
                    </div>
                  </div>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
