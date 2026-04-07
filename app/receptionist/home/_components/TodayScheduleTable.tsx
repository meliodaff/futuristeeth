"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FaSort, FaSortDown, FaSortUp } from "react-icons/fa";
import { formatLabel, getStatusStyle } from "@/app/doctor/appointment/types";
import type { TodayAppointmentRow } from "./types";

function StatusBadge({ status }: { status: string }) {
  const normalizedStatus = String(status || "").trim().toLowerCase().replace(/-/g, "_");
  const style = getStatusStyle(normalizedStatus);
  const label = style.label || formatLabel(normalizedStatus) || "Unknown";
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${style.bg} ${style.text}`}>
      {label}
    </span>
  );
}

function TableSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-gray-200 bg-white p-4">
      <div className="h-5 w-40 rounded bg-gray-200" />
      <div className="mt-4 space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="grid grid-cols-12 gap-2">
            <div className="col-span-2 h-4 rounded bg-gray-200" />
            <div className="col-span-2 h-4 rounded bg-gray-200" />
            <div className="col-span-3 h-4 rounded bg-gray-200" />
            <div className="col-span-3 h-4 rounded bg-gray-200" />
            <div className="col-span-2 h-4 rounded bg-gray-200" />
          </div>
        ))}
      </div>
    </div>
  );
}

type Props = {
  appointments: TodayAppointmentRow[];
  loading?: boolean;
};

export default function TodayScheduleTable({ appointments, loading = false }: Props) {
  const router = useRouter();

  const formatAppointmentType = (type?: string) => {
    if (!type) return "—";
    return type.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  };

  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({
    key: "time",
    direction: "asc",
  });

  const transformed = appointments.map((apt) => ({
    id: apt.appointment_id,
    patient_id: apt.patient_id,
    display_id: apt.display_id || "—",
    patient_name: apt.patient_name || "Unknown Patient",
    patient_display_id: apt.patient_display_id,
    doctor_name: apt.doctor_name || "Unassigned",
    appointment_type: apt.type,
    status: apt.status,
    time: apt.appointment_time
      ? new Date(`2000-01-01T${apt.appointment_time}`).toLocaleTimeString("en-PH", {
          hour: "numeric", minute: "2-digit", hour12: true,
        })
      : "—",
  }));

  const timeToMinutes = (timeStr: string): number => {
    const [time, period] = timeStr.split(" ");
    const [hours, minutes] = time.split(":").map(Number);
    let total = hours * 60 + minutes;
    if (period === "PM" && hours !== 12) total += 12 * 60;
    if (period === "AM" && hours === 12) total = minutes;
    return total;
  };

  const sorted = [...transformed].sort((a, b) => {
    let av: any = a[sortConfig.key as keyof typeof a];
    let bv: any = b[sortConfig.key as keyof typeof b];
    if (sortConfig.key === "time") { av = timeToMinutes(av); bv = timeToMinutes(bv); }
    if (av < bv) return sortConfig.direction === "asc" ? -1 : 1;
    if (av > bv) return sortConfig.direction === "asc" ? 1 : -1;
    return 0;
  });

  const handleSort = (key: string) => {
    setSortConfig({ key, direction: sortConfig.key === key && sortConfig.direction === "asc" ? "desc" : "asc" });
  };

  const SortIcon = ({ column }: { column: string }) => {
    if (sortConfig.key !== column) return <FaSort className="h-3 w-3 text-slate-400" />;
    return sortConfig.direction === "asc"
      ? <FaSortUp className="h-3 w-3 text-[#045458]" />
      : <FaSortDown className="h-3 w-3 text-[#045458]" />;
  };

  if (loading && sorted.length === 0) return <TableSkeleton />;

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full table-auto text-sm">
          <thead>
            <tr className="border-b border-gray-100">
              {[
                { key: "display_id", label: "Apt ID" },
                { key: "time", label: "Time" },
                { key: "patient_name", label: "Patient" },
                { key: "doctor_name", label: "Doctor", hidden: "hidden md:table-cell" },
                { key: "appointment_type", label: "Type", hidden: "hidden lg:table-cell" },
                { key: "status", label: "Status" },
              ].map(({ key, label, hidden }) => (
                <th key={key} className={`px-4 py-3 text-center whitespace-nowrap ${hidden ?? ""}`}>
                  <button
                    onClick={() => handleSort(key)}
                    className="mx-auto flex items-center justify-center gap-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wider hover:text-gray-600 transition-colors"
                  >
                    {label} <SortIcon column={key} />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {sorted.map((apt) => (
              <tr key={apt.id} className="hover:bg-gray-50/70 transition-colors">
                <td className="px-4 py-3 whitespace-nowrap text-center">
                  <button
                    onClick={() => router.push(`/receptionist/appointment?appointmentId=${apt.id}`)}
                    className="text-xs font-mono font-semibold text-blue-700 hover:text-blue-900 hover:underline underline-offset-2 transition-colors cursor-pointer"
                  >
                    {apt.display_id}
                  </button>
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-center">
                  <span className="text-sm font-semibold text-gray-800 tabular-nums">{apt.time}</span>
                </td>
                <td className="px-4 py-3 text-center max-w-[180px] lg:max-w-[220px]">
                  {apt.patient_id ? (
                    <Link
                      href={`/receptionist/patients/${apt.patient_id}`}
                      className="block truncate text-sm font-medium text-blue-700 hover:text-blue-900 hover:underline underline-offset-2 transition-colors"
                      title={apt.patient_name}
                    >
                      {apt.patient_name}
                    </Link>
                  ) : (
                    <span className="block truncate text-sm text-gray-700">{apt.patient_name}</span>
                  )}
                  <p className="mt-0.5 text-xs text-gray-400 md:hidden truncate">Dr. {apt.doctor_name}</p>
                </td>
                <td className="hidden md:table-cell px-4 py-3 text-center max-w-[160px] lg:max-w-[200px]">
                  <span className="block truncate text-sm text-gray-600">{apt.doctor_name}</span>
                </td>
                <td className="hidden lg:table-cell px-4 py-3 whitespace-nowrap text-center text-sm text-gray-600">
                  {formatAppointmentType(apt.appointment_type)}
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-center">
                  <StatusBadge status={apt.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!loading && sorted.length === 0 && (
        <div className="px-6 py-10 text-center">
          <p className="text-sm text-gray-400">No appointments scheduled for today.</p>
        </div>
      )}
    </div>
  );
}
