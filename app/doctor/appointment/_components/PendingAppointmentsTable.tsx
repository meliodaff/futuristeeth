"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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

export default function AllAppointmentsTable({
  appointments,
  onAppointmentUpdated,
}: {
  appointments: any[];
  onAppointmentUpdated?: (appointmentId: string, newStatus: string) => void;
}) {
  const router = useRouter();
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [acceptError, setAcceptError] = useState<string | null>(null);

  const [sortConfig, setSortConfig] = useState<{
    key: string;
    direction: "asc" | "desc";
  }>({
    key: "date",
    direction: "asc",
  });

  const transformedAppointments = (appointments || [])
    .filter((apt: any) => apt.status === "pending") // Show only pending (unconfirmed) appointments
    .map((apt: any) => {
      // Parse the ISO datetime to extract date and time
      const dateObj = new Date(apt.time);
      const dateStr = dateObj.toLocaleDateString("en-US", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
      const timeStr = dateObj.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });

      return {
        id: apt.appointment_id || apt.id,
        patient_id: apt.patient_id,
        display_id: apt.display_id || "—",
        date: dateStr,
        time: timeStr,
        doctor_name: apt.doctor || "Unassigned",
        patient_name: apt.patient || "Unknown Patient",
        appointment_type: apt.typeLabel || apt.type || "—",
        status: apt.status,
      };
    });

  const sortedAppointments = [...transformedAppointments].sort((a, b) => {
    let aValue: any = a[sortConfig.key as keyof typeof a];
    let bValue: any = b[sortConfig.key as keyof typeof b];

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

  const handleAcceptSchedule = async (appointmentId: string) => {
    setAcceptingId(appointmentId);
    setAcceptError(null);

    try {
      const response = await fetch("/api/appointments/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appointment_id: appointmentId,
          status: "confirmed",
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        setAcceptError(data.error || "Failed to accept schedule");
        setAcceptingId(null);
        return;
      }

      onAppointmentUpdated?.(appointmentId, "confirmed");
      setAcceptingId(null);
    } catch (error) {
      setAcceptError(
        error instanceof Error ? error.message : "An error occurred",
      );
      setAcceptingId(null);
    }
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
      {acceptError && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-3 text-sm text-red-700">
          {acceptError}
        </div>
      )}

      <div>
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-4 py-3 text-left font-semibold text-black whitespace-nowrap">
                Apt ID
              </th>
              <th className="px-4 py-3 text-left whitespace-nowrap">
                <button
                  onClick={() => handleSort("date")}
                  className="flex items-center gap-2 hover:text-black font-semibold text-black"
                >
                  Date <SortIcon column="date" />
                </button>
              </th>
              <th className="px-4 py-3 text-left whitespace-nowrap">
                <button
                  onClick={() => handleSort("time")}
                  className="flex items-center gap-2 hover:text-black font-semibold text-black"
                >
                  Time <SortIcon column="time" />
                </button>
              </th>
              <th className="px-4 py-3 text-left whitespace-nowrap">
                <button
                  onClick={() => handleSort("patient_name")}
                  className="flex items-center gap-2 hover:text-black font-semibold text-black"
                >
                  Patient Name <SortIcon column="patient_name" />
                </button>
              </th>
              <th className="hidden md:table-cell px-4 py-3 text-left whitespace-nowrap">
                <button
                  onClick={() => handleSort("doctor_name")}
                  className="flex items-center gap-2 hover:text-black font-semibold text-black"
                >
                  Doctor <SortIcon column="doctor_name" />
                </button>
              </th>
              <th className="hidden lg:table-cell px-4 py-3 text-left whitespace-nowrap">
                <button
                  onClick={() => handleSort("appointment_type")}
                  className="flex items-center gap-2 hover:text-black font-semibold text-black"
                >
                  Type <SortIcon column="appointment_type" />
                </button>
              </th>
              <th className="px-4 py-3 text-left whitespace-nowrap">
                <button
                  onClick={() => handleSort("status")}
                  className="flex items-center gap-2 hover:text-black font-semibold text-black"
                >
                  Status <SortIcon column="status" />
                </button>
              </th>
              <th className="px-4 py-3 text-center whitespace-nowrap">
                <span className="font-semibold text-black">Action</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {sortedAppointments.map((appointment) => (
              <tr
                key={appointment.id}
                className="border-b border-slate-100 hover:bg-slate-50 transition-colors"
              >
                <td className="px-4 py-3 font-semibold whitespace-nowrap">
                  <button
                    onClick={() =>
                      router.push(
                        `/doctor/appointment?appointmentId=${appointment.id}`,
                      )
                    }
                    className="text-blue-700 hover:text-blue-900 hover:underline font-semibold"
                  >
                    {appointment.display_id}
                  </button>
                </td>
                <td className="px-4 py-3 text-black whitespace-nowrap">
                  {appointment.date}
                </td>
                <td className="px-4 py-3 text-black font-medium whitespace-nowrap">
                  {appointment.time}
                </td>
                <td className="px-4 py-3 text-black">
                  {appointment.patient_id ? (
                    <a
                      href={`/doctor/patients/${appointment.patient_id}`}
                      className="text-blue-700 hover:text-blue-800 underline"
                      title={appointment.patient_name}
                    >
                      {appointment.patient_name}
                    </a>
                  ) : (
                    <span title={appointment.patient_name}>
                      {appointment.patient_name}
                    </span>
                  )}
                </td>
                <td className="hidden md:table-cell px-4 py-3 text-black whitespace-nowrap">
                  {appointment.doctor_name}
                </td>
                <td className="hidden lg:table-cell px-4 py-3 text-black whitespace-nowrap">
                  {appointment.appointment_type}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <StatusBadge status={appointment.status} />
                </td>
                <td className="px-4 py-3 text-center whitespace-nowrap">
                  {appointment.status === "pending" ? (
                    <button
                      onClick={() => handleAcceptSchedule(appointment.id)}
                      disabled={acceptingId === appointment.id}
                      className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-medium rounded-md hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
                    >
                      {acceptingId === appointment.id
                        ? "Accepting..."
                        : "Accept"}
                    </button>
                  ) : (
                    <span className="text-xs text-slate-500">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {sortedAppointments.length === 0 && (
        <div className="px-4 py-8 text-center text-slate-600">
          No pending appointments awaiting confirmation
        </div>
      )}
    </div>
  );
}
