"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";

// Status Badge Component
function StatusBadge({ status }: { status: string }) {
  const statusConfig: Record<
    string,
    { bg: string; text: string; label: string }
  > = {
    scheduled: {
      bg: "bg-blue-100",
      text: "text-black",
      label: "Scheduled",
    },
    re_scheduled: {
      bg: "bg-violet-100",
      text: "text-black",
      label: "Re Scheduled",
    },
    confirmed: {
      bg: "bg-green-100",
      text: "text-black",
      label: "Confirmed",
    },
    completed: {
      bg: "bg-emerald-100",
      text: "text-black",
      label: "Completed",
    },
    cancelled: {
      bg: "bg-red-100",
      text: "text-black",
      label: "Cancelled",
    },
    in_progress: {
      bg: "bg-amber-100",
      text: "text-black",
      label: "In Progress",
    },
    "in-progress": {
      bg: "bg-amber-100",
      text: "text-black",
      label: "In Progress",
    },
  };

  const config = statusConfig[status] || statusConfig.scheduled;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.bg} ${config.text}`}
    >
      {config.label}
    </span>
  );
}

// Appointments Table Component
export default function AppointmentsTable({
  appointments,
}: {
  appointments: any[];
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
      return <span className="text-gray-300">↕</span>;
    }
    return sortConfig.direction === "asc" ? (
      <span className="text-black">↑</span>
    ) : (
      <span className="text-black">↓</span>
    );
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-4 sm:px-6 py-3 text-left font-semibold text-black">
                Apt ID
              </th>
              <th className="px-4 sm:px-6 py-3 text-left">
                <button
                  onClick={() => handleSort("time")}
                  className="flex items-center gap-2 hover:text-black font-semibold text-black"
                >
                  Time <SortIcon column="time" />
                </button>
              </th>
              <th className="px-4 sm:px-6 py-3 text-left">
                <button
                  onClick={() => handleSort("patient_name")}
                  className="flex items-center gap-2 hover:text-black font-semibold text-black"
                >
                  Patient Name <SortIcon column="patient_name" />
                </button>
              </th>
              <th className="px-4 sm:px-6 py-3 text-left">
                <button
                  onClick={() => handleSort("patient_age")}
                  className="flex items-center gap-2 hover:text-black font-semibold text-black"
                >
                  Age <SortIcon column="patient_age" />
                </button>
              </th>
              <th className="px-4 sm:px-6 py-3 text-left">
                <button
                  onClick={() => handleSort("appointment_type")}
                  className="flex items-center gap-2 hover:text-black font-semibold text-black"
                >
                  Type <SortIcon column="appointment_type" />
                </button>
              </th>
              <th className="px-4 sm:px-6 py-3 text-left">
                <button
                  onClick={() => handleSort("status")}
                  className="flex items-center gap-2 hover:text-black font-semibold text-black"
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
                <td className="px-4 sm:px-6 py-3 font-semibold">
                  <button
                    onClick={() =>
                      router.push(
                        `/doctor/appointment?appointmentId=${appointment.id}`,
                      )
                    }
                    className="text-blue-700 hover:text-blue-900 hover:underline font-semibold"
                  >
                    {appointment.display_id || "—"}
                  </button>
                </td>
                <td className="px-4 sm:px-6 py-3 text-black font-medium">
                  {appointment.time}
                </td>
                <td className="px-4 sm:px-6 py-3 text-black">
                  {appointment.patient_id ? (
                    <Link
                      href={`/doctor/patients/${appointment.patient_id}`}
                      className="font-medium text-blue-700 hover:text-blue-800 underline"
                    >
                      {appointment.patient_name}
                    </Link>
                  ) : (
                    <span>{appointment.patient_name}</span>
                  )}
                </td>
                <td className="px-4 sm:px-6 py-3 text-black">
                  {appointment.patient_age}
                </td>
                <td className="px-4 sm:px-6 py-3 text-black">
                  {formatAppointmentType(appointment.appointment_type)}
                </td>
                <td className="px-4 sm:px-6 py-3">
                  <StatusBadge status={appointment.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {sortedAppointments.length === 0 && (
        <div className="px-4 sm:px-6 py-8 text-center text-black">
          No appointments scheduled for today
        </div>
      )}
    </div>
  );
}
