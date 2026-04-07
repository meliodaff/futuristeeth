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

function formatType(type: string): string {
  return type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatTime(time: string): string {
  const [h, m] = time.split(":");
  const hour = parseInt(h, 10);
  return `${hour % 12 === 0 ? 12 : hour % 12}:${m} ${hour >= 12 ? "PM" : "AM"}`;
}

function PendingNotesSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-amber-200 bg-amber-50 p-4">
      <div className="h-5 w-64 rounded bg-amber-200" />
      <div className="mt-3 space-y-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="h-12 rounded-lg bg-amber-100" />
        ))}
      </div>
    </div>
  );
}

export default function PendingNotes({ appointments = [], loading = false }: PendingNotesProps) {
  if (loading && appointments.length === 0) return <PendingNotesSkeleton />;
  if (!appointments || appointments.length === 0) return null;

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-amber-100 border border-amber-200 flex items-center justify-center shrink-0 mt-0.5">
          <FaExclamationCircle className="text-amber-600 text-sm" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-amber-900">
            {appointments.length} appointment{appointments.length !== 1 ? "s" : ""} pending clinical notes
          </p>
          <p className="text-xs text-amber-700 mt-0.5 mb-3">Complete these notes before they become overdue.</p>
          <div className="space-y-1.5">
            {appointments.map((apt) => (
              <Link key={apt.appointment_id} href={`/doctor/appointment/${apt.appointment_id}`}>
                <div className="flex items-center justify-between px-3 py-2.5 bg-white border border-amber-200 rounded-lg hover:bg-amber-50 hover:border-amber-300 transition-colors group">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{apt.patient_name}</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {formatType(apt.appointment_type)} · {formatTime(apt.appointment_time)}
                    </p>
                  </div>
                  <div className="shrink-0 ml-3 flex items-center gap-1.5 text-amber-600 group-hover:text-amber-700">
                    <FaFileAlt className="text-xs" />
                    <span className="text-xs font-medium hidden sm:inline">Add notes</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
