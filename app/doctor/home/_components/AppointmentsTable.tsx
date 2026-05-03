"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { FaSort, FaSortDown, FaSortUp } from "react-icons/fa";
import { formatLabel, getStatusStyle } from "@/app/doctor/appointment/types";

const APPOINTMENT_TYPE_LABELS: Record<string, string> = {
  cleaning: "Dental Cleaning",
  filling: "Dental Filling",
  extraction: "Tooth Extraction",
  root_canal: "Root Canal Therapy",
  orthodontics: "Orthodontics / Braces",
  crown: "Crown / Fixed Bridges",
  dental_cleaning: "Dental Cleaning",
  dental_filling: "Dental Filling",
  tooth_extraction: "Tooth Extraction",
  root_canal_therapy: "Root Canal Therapy",
  esthetic_cosmetic_dentistry: "Esthetic / Cosmetic Dentistry",
  crown_fixed_bridges: "Crown / Fixed Bridges",
  orthodontics_braces: "Orthodontics / Braces",
};

// Status Badge Component
function StatusBadge({ status }: { status: string }) {
  const normalizedStatus = String(status || "")
    .trim()
    .toLowerCase()
    .replace(/-/g, "_");
  const style = getStatusStyle(normalizedStatus);
  const label = style.label || formatLabel(normalizedStatus) || "Unknown";

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${style.bg} ${style.text}`}
    >
      {label}
    </span>
  );
}

function HomeAppointmentsTableSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-slate-200 bg-white p-4">
      <div className="h-5 w-40 rounded bg-slate-200" />
      <div className="mt-4 space-y-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="grid grid-cols-12 gap-2">
            <div className="col-span-3 h-4 rounded bg-slate-200" />
            <div className="col-span-4 h-4 rounded bg-slate-200" />
            <div className="col-span-3 h-4 rounded bg-slate-200" />
            <div className="col-span-2 h-4 rounded bg-slate-200" />
          </div>
        ))}
      </div>
    </div>
  );
}

// Appointments Table Component
export default function AppointmentsTable({
  appointments,
  loading = false,
}: {
  appointments: any[];
  loading?: boolean;
}) {
  const router = useRouter();

  const formatAppointmentType = (type?: string) => {
    if (!type) return "\u2014";
    const normalizedType = String(type).trim().toLowerCase();
    if (APPOINTMENT_TYPE_LABELS[normalizedType]) {
      return APPOINTMENT_TYPE_LABELS[normalizedType];
    }
    return type
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  const getAge = (dob?: string) => {
    if (!dob) return 0;
    const birthDate = new Date(dob);
    if (Number.isNaN(birthDate.getTime())) return 0;
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (
      monthDiff < 0 ||
      (monthDiff === 0 && today.getDate() < birthDate.getDate())
    ) {
      age--;
    }
    return Math.max(age, 0);
  };

  const [sortConfig, setSortConfig] = useState<{
    key: string;
    direction: "asc" | "desc";
  }>({
    key: "appointment_date",
    direction: "asc",
  });

  // Transform real appointments from Supabase
  const transformedAppointments = (appointments || []).map((apt: any) => ({
    id: apt.appointment_id || apt.id,
    patient_id: apt.patient_id,
    display_id: apt.display_id || "—",
    appointment_date: apt.appointment_date,
    doctor_name:
      [
        Array.isArray(apt.doctors)
          ? apt.doctors[0]?.first_name
          : apt.doctors?.first_name,
        Array.isArray(apt.doctors)
          ? apt.doctors[0]?.last_name
          : apt.doctors?.last_name,
      ]
        .filter(Boolean)
        .join(" ") || "Unassigned",
    patient_name:
      [
        Array.isArray(apt.patients)
          ? apt.patients[0]?.first_name
          : apt.patients?.first_name,
        Array.isArray(apt.patients)
          ? apt.patients[0]?.last_name
          : apt.patients?.last_name,
      ]
        .filter(Boolean)
        .join(" ") || "Unknown Patient",
    patient_age: getAge(
      Array.isArray(apt.patients)
        ? apt.patients[0]?.date_of_birth
        : apt.patients?.date_of_birth,
    ),
    appointment_type: apt.type,
    status: apt.status,
    time: apt.appointment_time
      ? new Date(`2000-01-01T${apt.appointment_time}`).toLocaleTimeString(
          "en-PH",
          {
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
          },
        )
      : "—",
  }));

  // Helper function to convert 12-hour time to minutes for proper sorting
  const timeToMinutes = (timeStr: string): number => {
    const [time, period] = timeStr.split(" ");
    const [hours, minutes] = time.split(":").map(Number);
    let totalMinutes = hours * 60 + minutes;
    if (period === "PM" && hours !== 12) totalMinutes += 12 * 60;
    if (period === "AM" && hours === 12) totalMinutes = minutes;
    return totalMinutes;
  };

  // Sort function
  const sortedAppointments = [...transformedAppointments].sort((a, b) => {
    let aValue: any = a[sortConfig.key as keyof typeof a];
    let bValue: any = b[sortConfig.key as keyof typeof b];

    // Special handling for time column
    if (sortConfig.key === "time") {
      aValue = timeToMinutes(aValue);
      bValue = timeToMinutes(bValue);
    }

    if (aValue < bValue) {
      return sortConfig.direction === "asc" ? -1 : 1;
    }
    if (aValue > bValue) {
      return sortConfig.direction === "asc" ? 1 : -1;
    }
    return 0;
  });

  const handleSort = (key: string) => {
    setSortConfig({
      key,
      direction:
        sortConfig.key === key && sortConfig.direction === "asc"
          ? "desc"
          : "asc",
    });
  };

  const SortIcon = ({ column }: { column: string }) => {
    if (sortConfig.key !== column) {
      return <FaSort className="h-3 w-3 text-slate-400" />;
    }
    return sortConfig.direction === "asc" ? (
      <FaSortUp className="h-3 w-3 text-blue-700" />
    ) : (
      <FaSortDown className="h-3 w-3 text-blue-700" />
    );
  };

  if (loading && sortedAppointments.length === 0) {
    return <HomeAppointmentsTableSkeleton />;
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
      <div className="overflow-x-hidden">
        <table className="w-full table-auto text-sm">
          <thead>
            <tr className="border-b border-gray-100">
              <th className="px-4 py-3 text-center whitespace-nowrap">
                <button onClick={() => handleSort("display_id")} className="mx-auto flex items-center justify-center gap-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wider hover:text-gray-600 transition-colors">
                  Apt ID <SortIcon column="display_id" />
                </button>
              </th>
              <th className="px-4 py-3 text-center whitespace-nowrap">
                <button onClick={() => handleSort("time")} className="mx-auto flex items-center justify-center gap-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wider hover:text-gray-600 transition-colors">
                  Time <SortIcon column="time" />
                </button>
              </th>
              <th className="px-1 py-3 text-center whitespace-nowrap">
                <button onClick={() => handleSort("patient_name")} className="mx-auto flex items-center justify-center gap-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wider hover:text-gray-600 transition-colors">
                  Patient <SortIcon column="patient_name" />
                </button>
              </th>
              <th className="hidden xl:table-cell px-1 py-3 text-center whitespace-nowrap">
                <button onClick={() => handleSort("patient_age")} className="mx-auto flex items-center justify-center gap-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wider hover:text-gray-600 transition-colors">
                  Age <SortIcon column="patient_age" />
                </button>
              </th>
              <th className="hidden md:table-cell px-4 py-3 text-center whitespace-nowrap">
                <button onClick={() => handleSort("doctor_name")} className="mx-auto flex items-center justify-center gap-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wider hover:text-gray-600 transition-colors">
                  Doctor <SortIcon column="doctor_name" />
                </button>
              </th>
              <th className="hidden lg:table-cell px-4 py-3 text-center whitespace-nowrap">
                <button onClick={() => handleSort("appointment_type")} className="mx-auto flex items-center justify-center gap-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wider hover:text-gray-600 transition-colors">
                  Type <SortIcon column="appointment_type" />
                </button>
              </th>
              <th className="px-4 py-3 text-center whitespace-nowrap">
                <button onClick={() => handleSort("status")} className="mx-auto flex items-center justify-center gap-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wider hover:text-gray-600 transition-colors">
                  Status <SortIcon column="status" />
                </button>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {sortedAppointments.map((appointment) => (
              <tr key={appointment.id} className="hover:bg-gray-50/70 transition-colors">
                <td className="px-4 py-3 whitespace-nowrap text-center">
                  <button
                    onClick={() => router.push(`/doctor/appointment?appointmentId=${appointment.id}`)}
                    className="cursor-pointer text-xs font-mono font-semibold text-blue-700 hover:text-blue-900 hover:underline underline-offset-2 transition-colors"
                  >
                    {appointment.display_id || "—"}
                  </button>
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-center">
                  <span className="text-sm font-semibold text-gray-800 tabular-nums">{appointment.time}</span>
                </td>
                <td className="px-1 py-3 text-center max-w-[180px] lg:max-w-[220px]">
                  {appointment.patient_id ? (
                    <Link
                      href={`/doctor/patients/${appointment.patient_id}`}
                      className="block truncate text-sm font-medium text-blue-700 hover:text-blue-900 hover:underline underline-offset-2 transition-colors"
                      title={appointment.patient_name}
                    >
                      {appointment.patient_name}
                    </Link>
                  ) : (
                    <span className="block truncate text-sm text-gray-700" title={appointment.patient_name}>
                      {appointment.patient_name}
                    </span>
                  )}
                  <p className="mt-0.5 text-xs text-gray-400 md:hidden truncate">Dr. {appointment.doctor_name}</p>
                </td>
                <td className="hidden xl:table-cell px-1 py-3 whitespace-nowrap text-center text-sm text-gray-600 tabular-nums">
                  {appointment.patient_age}
                </td>
                <td className="hidden md:table-cell px-4 py-3 text-center max-w-[160px] lg:max-w-[200px]">
                  <span className="block truncate text-sm text-gray-600" title={appointment.doctor_name}>
                    {appointment.doctor_name}
                  </span>
                </td>
                <td className="hidden lg:table-cell px-4 py-3 whitespace-nowrap text-center text-sm text-gray-600">
                  {formatAppointmentType(appointment.appointment_type)}
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-center">
                  <StatusBadge status={appointment.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!loading && sortedAppointments.length === 0 && (
        <div className="px-6 py-10 text-center">
          <p className="text-sm text-gray-400">No appointments scheduled for today</p>
        </div>
      )}
    </div>
  );
}
