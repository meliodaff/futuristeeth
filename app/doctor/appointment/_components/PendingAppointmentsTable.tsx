"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { formatLabel, getStatusStyle } from "@/app/doctor/appointment/types";

const normalizeFacebookUrl = (value?: string) => {
  const trimmed = String(value || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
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

export default function AllAppointmentsTable({
  appointments,
  onAppointmentUpdated,
}: {
  appointments: any[];
  onAppointmentUpdated?: (appointmentId: string, newStatus: string) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const isReceptionistView = pathname?.startsWith("/receptionist");
  const appointmentBasePath = isReceptionistView
    ? "/receptionist/appointment"
    : "/doctor/appointment";
  const patientBasePath = isReceptionistView
    ? "/receptionist/patients"
    : "/doctor/patients";

  const openAppointment = (appointmentId: string) => {
    router.push(`${appointmentBasePath}?appointmentId=${appointmentId}`);
  };

  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [confirmAcceptTarget, setConfirmAcceptTarget] = useState<{
    id: string;
    display_id: string;
    patient_name: string;
    conflict_count: number;
  } | null>(null);

  // Filter state
  const [filters, setFilters] = useState({
    doctor: "",
    patient: "",
    type: "",
    dateFrom: "",
    dateTo: "",
  });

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
      const hasScheduleConflict = (appointments || []).some((other: any) => {
        if (!other) return false;
        const otherId = other.appointment_id || other.id;
        const aptId = apt.appointment_id || apt.id;
        if (!otherId || !aptId || otherId === aptId) return false;

        const sameDoctor =
          String(other.doctor_id || "") === String(apt.doctor_id || "") ||
          String(other.doctor || "") === String(apt.doctor || "");

        const sameTime = String(other.time || "") === String(apt.time || "");
        const otherStatus = String(other.status || "").toLowerCase();
        const blocksSchedule = [
          "confirmed",
          "in_progress",
          "re_scheduled",
          "pending",
        ].includes(otherStatus);

        return sameDoctor && sameTime && blocksSchedule;
      });
      const conflictCount = (appointments || []).filter((other: any) => {
        if (!other) return false;
        const otherId = other.appointment_id || other.id;
        const aptId = apt.appointment_id || apt.id;
        if (!otherId || !aptId || otherId === aptId) return false;

        const sameDoctor =
          String(other.doctor_id || "") === String(apt.doctor_id || "") ||
          String(other.doctor || "") === String(apt.doctor || "");
        const sameTime = String(other.time || "") === String(apt.time || "");
        const otherStatus = String(other.status || "").toLowerCase();

        return (
          sameDoctor &&
          sameTime &&
          ["confirmed", "in_progress", "re_scheduled", "pending"].includes(
            otherStatus,
          )
        );
      }).length;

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
        facebook_link: normalizeFacebookUrl(apt.facebookLink),
        has_schedule_conflict: hasScheduleConflict,
        conflict_count: conflictCount,
        appointment_type: apt.typeLabel || apt.type || "—",
        status: apt.status,
      };
    });

  const sortedAppointments = [...transformedAppointments]
    .filter((apt) => {
      // Filter by doctor
      if (
        filters.doctor &&
        !apt.doctor_name.toLowerCase().includes(filters.doctor.toLowerCase())
      ) {
        return false;
      }

      // Filter by patient
      if (
        filters.patient &&
        !apt.patient_name.toLowerCase().includes(filters.patient.toLowerCase())
      ) {
        return false;
      }

      // Filter by appointment type
      if (
        filters.type &&
        !apt.appointment_type.toLowerCase().includes(filters.type.toLowerCase())
      ) {
        return false;
      }

      // Filter by date range
      if (filters.dateFrom) {
        const aptDate = new Date(apt.date);
        const fromDate = new Date(filters.dateFrom);
        if (aptDate < fromDate) return false;
      }

      if (filters.dateTo) {
        const aptDate = new Date(apt.date);
        const toDate = new Date(filters.dateTo);
        if (aptDate > toDate) return false;
      }

      return true;
    })
    .sort((a, b) => {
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
      setConfirmAcceptTarget(null);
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

      {/* Filters Section */}
      <div className="border-b border-slate-200 bg-slate-50 px-4 py-4">
        <div className="flex flex-col gap-4">
          <h3 className="text-sm font-semibold text-slate-900">Filters</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
            {/* Doctor Filter */}
            <input
              type="text"
              placeholder="Doctor name..."
              value={filters.doctor}
              onChange={(e) =>
                setFilters({ ...filters, doctor: e.target.value })
              }
              className="px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />

            {/* Patient Filter */}
            <input
              type="text"
              placeholder="Patient name..."
              value={filters.patient}
              onChange={(e) =>
                setFilters({ ...filters, patient: e.target.value })
              }
              className="px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />

            {/* Type Filter */}
            <input
              type="text"
              placeholder="Appointment type..."
              value={filters.type}
              onChange={(e) => setFilters({ ...filters, type: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />

            {/* Date From Filter */}
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(e) =>
                setFilters({ ...filters, dateFrom: e.target.value })
              }
              className="px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />

            {/* Date To Filter */}
            <input
              type="date"
              value={filters.dateTo}
              onChange={(e) =>
                setFilters({ ...filters, dateTo: e.target.value })
              }
              className="px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Clear Filters Button */}
          {Object.values(filters).some((val) => val) && (
            <button
              onClick={() =>
                setFilters({
                  doctor: "",
                  patient: "",
                  type: "",
                  dateFrom: "",
                  dateTo: "",
                })
              }
              className="text-xs font-medium text-blue-600 hover:text-blue-700 self-start"
            >
              Clear all filters
            </button>
          )}
        </div>
      </div>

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
                    onClick={() => openAppointment(appointment.id)}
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
                      href={`${patientBasePath}/${appointment.patient_id}`}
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
                  <div className="flex items-center gap-2">
                    <StatusBadge status={appointment.status} />
                    {appointment.has_schedule_conflict && (
                      <span className="inline-flex items-center rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                        Schedule Conflict
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-center whitespace-nowrap">
                  <div className="inline-flex items-center gap-2">
                    <button
                      onClick={() => openAppointment(appointment.id)}
                      className="px-3 py-1.5 bg-slate-600 text-white text-xs font-medium rounded-md hover:bg-slate-700 transition-colors"
                    >
                      Edit
                    </button>

                    {appointment.has_schedule_conflict &&
                    appointment.facebook_link ? (
                      <a
                        href={appointment.facebook_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-md hover:bg-blue-700 transition-colors"
                        title="Open patient Facebook conversation"
                      >
                        Facebook
                      </a>
                    ) : null}

                    {appointment.status === "pending" ? (
                      <button
                        onClick={() =>
                          setConfirmAcceptTarget({
                            id: appointment.id,
                            display_id: appointment.display_id,
                            patient_name: appointment.patient_name,
                            conflict_count: appointment.conflict_count,
                          })
                        }
                        disabled={acceptingId === appointment.id}
                        className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-medium rounded-md hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
                      >
                        {acceptingId === appointment.id
                          ? "Accepting..."
                          : "Accept"}
                      </button>
                    ) : !appointment.has_schedule_conflict ||
                      !appointment.facebook_link ? (
                      <span className="text-xs text-slate-500">—</span>
                    ) : null}
                  </div>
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

      {confirmAcceptTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl">
            <div className="border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                Confirm Appointment Acceptance
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Accept {confirmAcceptTarget.display_id} for{" "}
                {confirmAcceptTarget.patient_name}?
              </p>
            </div>

            <div className="px-5 py-4">
              {confirmAcceptTarget.conflict_count > 0 ? (
                <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  This slot has {confirmAcceptTarget.conflict_count} conflicting
                  appointment
                  {confirmAcceptTarget.conflict_count > 1 ? "s" : ""}. On
                  accept, this appointment will be confirmed and the other
                  pending conflict(s) in the same slot will be cancelled.
                </div>
              ) : (
                <p className="text-xs text-slate-600">
                  This will set the appointment status to Confirmed.
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
              <button
                onClick={() => setConfirmAcceptTarget(null)}
                disabled={Boolean(acceptingId)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                onClick={() => handleAcceptSchedule(confirmAcceptTarget.id)}
                disabled={acceptingId === confirmAcceptTarget.id}
                className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {acceptingId === confirmAcceptTarget.id
                  ? "Accepting..."
                  : "Confirm Accept"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
