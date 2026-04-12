import { useMemo, useState } from "react";
import { getStatusStyle } from "@/app/doctor/appointment/types";

type AppointmentItem = {
  appointmentId: string;
  appointmentDate: string;
  appointmentTime: string;
  appointmentType: string;
  status: string;
  reason: string;
  receptionistNotes: string;
  durationMinutes: number | null;
};

type AppointmentsTabProps = {
  appointments: AppointmentItem[];
};

const PAGE_SIZE = 10;

const formatDate = (value: string) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
};

const formatTime = (value: string) => {
  if (!value) return "-";

  const normalizedValue = value.length === 5 ? `${value}:00` : value;
  const date = new Date(`1970-01-01T${normalizedValue}`);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

const formatAppointmentType = (value: string) => {
  if (!value) return "-";

  return value
    .replace(/[_-]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((word) =>
      word
        ? `${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()}`
        : "",
    )
    .join(" ");
};

const statusBadgeClass = (status: string) => {
  const style = getStatusStyle(status);
  return `${style.bg} ${style.text} border-transparent`;
};

export default function AppointmentsTab({
  appointments,
}: AppointmentsTabProps) {
  const [currentPage, setCurrentPage] = useState(1);

  const total = appointments.length;
  const upcoming = appointments.filter((item) => {
    if (!item.appointmentDate) return false;
    const dt = new Date(
      `${item.appointmentDate}T${item.appointmentTime || "00:00:00"}`,
    );
    return !Number.isNaN(dt.getTime()) && dt.getTime() >= Date.now();
  }).length;
  const completed = appointments.filter((item) =>
    item.status.toLowerCase().includes("completed"),
  ).length;

  const totalPages = Math.max(1, Math.ceil(appointments.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const safeStartIndex = (safeCurrentPage - 1) * PAGE_SIZE;
  const safeEndIndex = safeStartIndex + PAGE_SIZE;

  const paginatedAppointments = useMemo(() => {
    const start = (safeCurrentPage - 1) * PAGE_SIZE;
    return appointments.slice(start, start + PAGE_SIZE);
  }, [appointments, safeCurrentPage]);

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-slate-900">Appointments</h2>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{total}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Upcoming
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">
            {upcoming}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Completed
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">
            {completed}
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-195">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Date
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Time
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Type
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Status
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Duration
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Reason
                </th>
              </tr>
            </thead>
            <tbody>
              {appointments.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-sm text-slate-600"
                  >
                    No appointments found for this patient.
                  </td>
                </tr>
              ) : (
                paginatedAppointments.map((item) => {
                  const notes = item.reason || item.receptionistNotes || "-";
                  const statusStyle = getStatusStyle(item.status);

                  return (
                    <tr
                      key={
                        item.appointmentId ||
                        `${item.appointmentDate}-${item.appointmentTime}`
                      }
                      className="border-b border-slate-100 last:border-b-0"
                    >
                      <td className="px-4 py-3 text-sm text-slate-800">
                        {formatDate(item.appointmentDate)}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-800">
                        {formatTime(item.appointmentTime)}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-800">
                        {formatAppointmentType(item.appointmentType)}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium ${statusBadgeClass(item.status)}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`}
                          />
                          {statusStyle.label || item.status || "-"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-800">
                        {item.durationMinutes
                          ? `${item.durationMinutes} min`
                          : "-"}
                      </td>
                      <td
                        className="px-4 py-3 text-sm text-slate-700 max-w-[320px] truncate"
                        title={notes}
                      >
                        {notes}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
        <div className="text-xs text-slate-600">
          {appointments.length === 0
            ? "Showing 0 of 0"
            : `Showing ${safeStartIndex + 1}-${Math.min(safeEndIndex, appointments.length)} of ${appointments.length}`}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setCurrentPage(1)}
            disabled={safeCurrentPage === 1}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            First
          </button>
          <button
            type="button"
            onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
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
            type="button"
            onClick={() =>
              setCurrentPage((page) => Math.min(totalPages, page + 1))
            }
            disabled={safeCurrentPage === totalPages}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Next
          </button>
          <button
            type="button"
            onClick={() => setCurrentPage(totalPages)}
            disabled={safeCurrentPage === totalPages}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Last
          </button>
        </div>
      </div>
    </div>
  );
}
