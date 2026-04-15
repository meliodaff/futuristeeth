"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { FaSort, FaSortDown, FaSortUp } from "react-icons/fa";
import { formatLabel, getStatusStyle } from "@/app/doctor/appointment/types";
import { invalidateHomeCache } from "@/app/doctor/home/_components/HomeClient";

const normalizeFacebookUrl = (value?: string) => {
  const trimmed = String(value || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
};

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

type AppointmentRow = {
  id: string;
  patient_id?: string | null;
  display_id: string;
  dateValue: string;
  date: string;
  time: string;
  doctor_name: string;
  patient_name: string;
  patient_phone: string;
  facebook_link: string;
  has_schedule_conflict: boolean;
  conflict_count: number;
  appointment_type: string;
  reason: string;
  status: string;
};

export default function AllAppointmentsTable({
  appointments,
  onAppointmentUpdated,
  onEditAppointment,
}: {
  appointments: any[];
  onAppointmentUpdated?: (appointmentId: string, newStatus: string) => void;
  onEditAppointment?: (appointmentId: string) => void;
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
  const [reasonModalTarget, setReasonModalTarget] = useState<{
    display_id: string;
    patient_name: string;
    appointment_type: string;
    date: string;
    time: string;
    reason: string;
  } | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [monthFrom, setMonthFrom] = useState("");
  const [monthTo, setMonthTo] = useState("");

  const [sortConfig, setSortConfig] = useState<{
    key: keyof AppointmentRow;
    direction: "asc" | "desc";
  }>({
    key: "date",
    direction: "desc",
  });

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const transformedAppointments = useMemo<AppointmentRow[]>(() => {
    return (appointments || [])
      .filter(
        (apt: any) => String(apt.status || "").toLowerCase() === "pending",
      )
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
          dateValue: apt.time,
          date: dateStr,
          time: timeStr,
          doctor_name: apt.doctor || "Unassigned",
          patient_name: apt.patient || "Unknown Patient",
          patient_phone: String(apt.patientPhone || "").trim(),
          facebook_link: normalizeFacebookUrl(apt.facebookLink),
          has_schedule_conflict: hasScheduleConflict,
          conflict_count: conflictCount,
          appointment_type: apt.typeLabel || apt.type || "—",
          reason: String(apt.reason ?? apt.notes ?? "").trim(),
          status: apt.status,
        } as AppointmentRow;
      });
  }, [appointments]);

  const sortedAppointments = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();

    return [...transformedAppointments]
      .filter((apt) => {
        const appointmentDate = new Date(apt.dateValue);
        const appointmentMonth = Number.isNaN(appointmentDate.getTime())
          ? ""
          : `${appointmentDate.getFullYear()}-${String(
              appointmentDate.getMonth() + 1,
            ).padStart(2, "0")}`;

        if (monthFrom && appointmentMonth < monthFrom) {
          return false;
        }

        if (monthTo && appointmentMonth > monthTo) {
          return false;
        }

        if (!keyword) {
          return true;
        }

        const haystack = [
          apt.display_id,
          apt.date,
          apt.time,
          apt.doctor_name,
          apt.patient_name,
          apt.patient_phone,
          apt.facebook_link,
          apt.appointment_type,
          apt.reason,
          apt.status,
        ]
          .join(" ")
          .toLowerCase();

        return haystack.includes(keyword);
      })
      .sort((a, b) => {
        if (sortConfig.key === "date") {
          const aTime = new Date(a.dateValue).getTime();
          const bTime = new Date(b.dateValue).getTime();

          if (aTime < bTime) {
            return sortConfig.direction === "asc" ? -1 : 1;
          }
          if (aTime > bTime) {
            return sortConfig.direction === "asc" ? 1 : -1;
          }
          return 0;
        }

        const aValue = String(a[sortConfig.key] ?? "");
        const bValue = String(b[sortConfig.key] ?? "");

        if (aValue < bValue) {
          return sortConfig.direction === "asc" ? -1 : 1;
        }
        if (aValue > bValue) {
          return sortConfig.direction === "asc" ? 1 : -1;
        }
        return 0;
      });
  }, [
    monthFrom,
    monthTo,
    searchQuery,
    sortConfig.direction,
    sortConfig.key,
    transformedAppointments,
  ]);

  const handleSort = (key: keyof AppointmentRow) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
    setCurrentPage(1);
  };

  const totalPages = Math.max(
    1,
    Math.ceil(sortedAppointments.length / itemsPerPage),
  );
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const safeStartIndex = (safeCurrentPage - 1) * itemsPerPage;
  const safeEndIndex = safeStartIndex + itemsPerPage;
  const paginatedAppointments = sortedAppointments.slice(
    safeStartIndex,
    safeEndIndex,
  );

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
          source: "doctor_appointment_page",
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        setAcceptError(data.error || "Failed to accept schedule");
        setAcceptingId(null);
        return;
      }

      // Invalidate home page cache since appointment status changed
      invalidateHomeCache();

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

  const SortIcon = ({ column }: { column: keyof AppointmentRow }) => {
    if (sortConfig.key !== column) {
      return <FaSort className="h-3 w-3 text-slate-400" />;
    }
    return sortConfig.direction === "asc" ? (
      <FaSortUp className="h-3 w-3 text-blue-700" />
    ) : (
      <FaSortDown className="h-3 w-3 text-blue-700" />
    );
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
      {acceptError && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-3 text-sm text-red-700">
          {acceptError}
        </div>
      )}

      <div className="border-b border-slate-200 bg-slate-50 px-4 py-4">
        <div className="flex flex-col gap-4">
          <h3 className="text-sm font-semibold text-slate-900">Search</h3>

          <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,460px)_180px_180px] lg:items-end">
            <input
              type="text"
              placeholder="Search appointment ID, patient, doctor, type, date..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />

            <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
              From
              <input
                type="month"
                value={monthFrom}
                onChange={(e) => {
                  setMonthFrom(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
              To
              <input
                type="month"
                value={monthTo}
                onChange={(e) => {
                  setMonthTo(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>
          </div>

          {(searchQuery || monthFrom || monthTo) && (
            <button
              onClick={() => {
                setSearchQuery("");
                setMonthFrom("");
                setMonthTo("");
                setCurrentPage(1);
              }}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 self-start"
            >
              Clear search and month range
            </button>
          )}
        </div>
      </div>

      <div>
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-4 py-3 text-center whitespace-nowrap">
                <button
                  onClick={() => handleSort("display_id")}
                  className="mx-auto flex items-center gap-2 hover:text-black font-semibold text-black"
                >
                  Apt ID <SortIcon column="display_id" />
                </button>
              </th>
              <th className="px-4 py-3 text-center whitespace-nowrap">
                <button
                  onClick={() => handleSort("date")}
                  className="mx-auto flex items-center gap-2 hover:text-black font-semibold text-black"
                >
                  Date <SortIcon column="date" />
                </button>
              </th>
              <th className="px-4 py-3 text-center whitespace-nowrap">
                <button
                  onClick={() => handleSort("time")}
                  className="mx-auto flex items-center gap-2 hover:text-black font-semibold text-black"
                >
                  Time <SortIcon column="time" />
                </button>
              </th>
              <th className="px-4 py-3 text-center whitespace-nowrap">
                <button
                  onClick={() => handleSort("patient_name")}
                  className="mx-auto flex items-center gap-2 hover:text-black font-semibold text-black"
                >
                  Patient Name <SortIcon column="patient_name" />
                </button>
              </th>
              <th className="hidden md:table-cell px-4 py-3 text-center whitespace-nowrap">
                <button
                  onClick={() => handleSort("doctor_name")}
                  className="mx-auto flex items-center gap-2 hover:text-black font-semibold text-black"
                >
                  Doctor <SortIcon column="doctor_name" />
                </button>
              </th>
              <th className="px-4 py-3 text-center whitespace-nowrap">
                <span className="font-semibold text-black">Phone</span>
              </th>
              <th className="px-4 py-3 text-center whitespace-nowrap">
                <span className="font-semibold text-black">Facebook Link</span>
              </th>
              <th className="hidden lg:table-cell px-4 py-3 text-center whitespace-nowrap">
                <button
                  onClick={() => handleSort("appointment_type")}
                  className="mx-auto flex items-center gap-2 hover:text-black font-semibold text-black"
                >
                  Type <SortIcon column="appointment_type" />
                </button>
              </th>
              <th className="px-4 py-3 text-center whitespace-nowrap">
                <span className="font-semibold text-black">Reason</span>
              </th>
              <th className="px-4 py-3 text-center whitespace-nowrap">
                <button
                  onClick={() => handleSort("status")}
                  className="mx-auto flex items-center gap-2 hover:text-black font-semibold text-black"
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
            {paginatedAppointments.map((appointment) => (
              <tr
                key={appointment.id}
                className="border-b border-slate-100 hover:bg-slate-50 transition-colors"
              >
                <td className="px-4 py-3 text-center font-semibold whitespace-nowrap">
                  <button
                    onClick={() => openAppointment(appointment.id)}
                    className="text-blue-700 hover:text-blue-900 hover:underline font-semibold"
                  >
                    {appointment.display_id}
                  </button>
                </td>
                <td className="px-4 py-3 text-center text-black whitespace-nowrap">
                  {appointment.date}
                </td>
                <td className="px-4 py-3 text-center text-black font-medium whitespace-nowrap">
                  {appointment.time}
                </td>
                <td className="px-4 py-3 text-center text-black">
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
                <td className="hidden md:table-cell px-4 py-3 text-center text-black whitespace-nowrap">
                  {appointment.doctor_name}
                </td>
                <td className="px-4 py-3 text-center text-black whitespace-nowrap">
                  {appointment.patient_phone || "—"}
                </td>
                <td className="px-4 py-3 text-center text-black whitespace-nowrap">
                  {appointment.facebook_link ? (
                    <a
                      href={appointment.facebook_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-700 hover:text-blue-800 underline"
                    >
                      Open Link
                    </a>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="hidden lg:table-cell px-4 py-3 text-center text-black whitespace-nowrap">
                  {appointment.appointment_type}
                </td>
                <td className="px-4 py-3 text-center text-black">
                  {appointment.reason ? (
                    <button
                      type="button"
                      onClick={() =>
                        setReasonModalTarget({
                          display_id: appointment.display_id,
                          patient_name: appointment.patient_name,
                          appointment_type: appointment.appointment_type,
                          date: appointment.date,
                          time: appointment.time,
                          reason: appointment.reason,
                        })
                      }
                      className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
                    >
                      View
                    </button>
                  ) : (
                    <span className="text-xs text-slate-500">—</span>
                  )}
                </td>
                <td className="px-4 py-3 text-center whitespace-nowrap">
                  <div className="flex items-center justify-center gap-2">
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
                      onClick={() => {
                        if (onEditAppointment) {
                          onEditAppointment(appointment.id);
                          return;
                        }
                        openAppointment(appointment.id);
                      }}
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

      <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 bg-slate-50">
        <div className="text-xs text-slate-600">
          Showing {sortedAppointments.length === 0 ? 0 : safeStartIndex + 1}-
          {Math.min(safeEndIndex, sortedAppointments.length)} of{" "}
          {sortedAppointments.length}
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setCurrentPage(1)}
            disabled={safeCurrentPage === 1}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            First
          </button>
          <button
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={safeCurrentPage === 1}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Previous
          </button>
          <div className="flex items-center gap-1">
            <span className="text-xs text-slate-600">
              Page {safeCurrentPage} of {totalPages}
            </span>
          </div>
          <button
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={safeCurrentPage === totalPages}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Next
          </button>
          <button
            onClick={() => setCurrentPage(totalPages)}
            disabled={safeCurrentPage === totalPages}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Last
          </button>
        </div>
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

      {reasonModalTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
            <div className="border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                Appointment Reason
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                {reasonModalTarget.display_id} •{" "}
                {reasonModalTarget.patient_name}
              </p>
            </div>

            <div className="space-y-3 px-5 py-4">
              <div className="grid gap-2 text-xs text-slate-600 sm:grid-cols-2">
                <p>
                  <span className="font-semibold text-slate-800">Date:</span>{" "}
                  {reasonModalTarget.date}
                </p>
                <p>
                  <span className="font-semibold text-slate-800">Time:</span>{" "}
                  {reasonModalTarget.time}
                </p>
                <p className="sm:col-span-2">
                  <span className="font-semibold text-slate-800">Type:</span>{" "}
                  {reasonModalTarget.appointment_type}
                </p>
              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm leading-relaxed text-slate-700 whitespace-pre-wrap break-words">
                {reasonModalTarget.reason}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
              <button
                onClick={() => setReasonModalTarget(null)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
