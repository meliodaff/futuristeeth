"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { FaSort, FaSortDown, FaSortUp } from "react-icons/fa";
import { formatLabel, getStatusStyle } from "@/app/doctor/appointment/types";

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
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
      <div>
        <table className="w-full table-auto text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-3 sm:px-4 py-3 text-center font-semibold text-black whitespace-nowrap">
                <button
                  onClick={() => handleSort("display_id")}
                  className="mx-auto flex items-center justify-center gap-2 hover:text-black font-semibold text-black"
                >
                  Apt ID <SortIcon column="display_id" />
                </button>
              </th>
              <th className="px-3 sm:px-4 py-3 text-center whitespace-nowrap">
                <button
                  onClick={() => handleSort("time")}
                  className="mx-auto flex items-center justify-center gap-2 hover:text-black font-semibold text-black"
                >
                  Time <SortIcon column="time" />
                </button>
              </th>
              <th className="px-1 sm:px-4 py-3 text-center whitespace-nowrap">
                <button
                  onClick={() => handleSort("patient_name")}
                  className="mx-auto flex items-center justify-center gap-2 hover:text-black font-semibold text-black"
                >
                  Patient Name <SortIcon column="patient_name" />
                </button>
              </th>
              <th className="hidden md:table-cell px-3 sm:px-4 py-3 text-center whitespace-nowrap">
                <button
                  onClick={() => handleSort("doctor_name")}
                  className="mx-auto flex items-center justify-center gap-2 hover:text-black font-semibold text-black"
                >
                  Doctor <SortIcon column="doctor_name" />
                </button>
              </th>
              <th className="hidden xl:table-cell px-3 sm:px-4 py-3 text-center whitespace-nowrap">
                <button
                  onClick={() => handleSort("patient_age")}
                  className="mx-auto flex items-center justify-center gap-2 hover:text-black font-semibold text-black"
                >
                  Age <SortIcon column="patient_age" />
                </button>
              </th>
              <th className="hidden lg:table-cell px-3 sm:px-4 py-3 text-center whitespace-nowrap">
                <button
                  onClick={() => handleSort("appointment_type")}
                  className="mx-auto flex items-center justify-center gap-2 hover:text-black font-semibold text-black"
                >
                  Type <SortIcon column="appointment_type" />
                </button>
              </th>
              <th className="px-3 sm:px-4 py-3 text-center whitespace-nowrap">
                <button
                  onClick={() => handleSort("status")}
                  className="mx-auto flex items-center justify-center gap-2 hover:text-black font-semibold text-black"
                >
                  Status <SortIcon column="status" />
                </button>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sortedAppointments.map((appointment) => (
              <tr
                key={appointment.id}
                className="hover:bg-slate-50 transition-colors"
              >
                <td className="px-3 sm:px-4 py-3 font-semibold whitespace-nowrap align-top text-center">
                  <button
                    onClick={() =>
                      router.push(
                        `/doctor/appointment?appointmentId=${appointment.id}`,
                      )
                    }
                    className="text-blue-700 hover:text-blue-900 hover:underline font-semibold cursor-pointer"
                  >
                    {appointment.display_id || "—"}
                  </button>
                </td>
                <td className="px-3 sm:px-4 py-3 text-black font-medium whitespace-nowrap align-top text-center">
                  {appointment.time}
                </td>
                <td className="px-3 sm:px-4 py-3 text-black align-top overflow-hidden max-w-[190px] lg:max-w-[230px] text-center">
                  {appointment.patient_id ? (
                    <Link
                      href={`/doctor/patients/${appointment.patient_id}`}
                      className="block min-w-0 w-full truncate font-medium text-blue-700 hover:text-blue-800 underline text-center"
                      title={appointment.patient_name}
                    >
                      {appointment.patient_name}
                    </Link>
                  ) : (
                    <span
                      className="block min-w-0 w-full truncate text-center"
                      title={appointment.patient_name}
                    >
                      {appointment.patient_name}
                    </span>
                  )}
                  <p
                    className="mt-0.5 text-xs text-slate-500 md:hidden truncate text-center"
                    title={appointment.doctor_name}
                  >
                    Dr: {appointment.doctor_name}
                  </p>
                </td>
                <td className="hidden md:table-cell px-3 sm:px-4 py-3 text-black font-medium align-top overflow-hidden max-w-[170px] lg:max-w-[210px] text-center">
                  <span
                    className="block min-w-0 w-full truncate text-center"
                    title={appointment.doctor_name}
                  >
                    {appointment.doctor_name}
                  </span>
                </td>
                <td className="hidden xl:table-cell px-3 sm:px-4 py-3 text-black whitespace-nowrap align-top text-center">
                  {appointment.patient_age}
                </td>
                <td className="hidden lg:table-cell px-3 sm:px-4 py-3 text-black whitespace-nowrap align-top text-center">
                  {formatAppointmentType(appointment.appointment_type)}
                </td>
                <td className="px-3 sm:px-4 py-3 whitespace-nowrap align-top text-center">
                  <StatusBadge status={appointment.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!loading && sortedAppointments.length === 0 && (
        <div className="px-4 sm:px-6 py-8 text-center text-black">
          No appointments scheduled for today
        </div>
      )}
    </div>
  );
}
