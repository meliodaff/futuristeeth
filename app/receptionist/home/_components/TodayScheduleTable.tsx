import Link from "next/link";
import type { TodayAppointmentRow } from "./types";

function formatTime(time: string): string {
  const [hourStr, minuteStr] = time.split(":");
  const hour = parseInt(hourStr, 10);
  const period = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${minuteStr} ${period}`;
}

function formatType(type: string): string {
  return type
    .replace(/_/g, " ")
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

const STATUS_CONFIG: Record<string, { bg: string; text: string; dot: string; label: string }> = {
  confirmed:    { bg: "bg-emerald-50",  text: "text-emerald-700", dot: "bg-emerald-500", label: "Confirmed" },
  completed:    { bg: "bg-emerald-50",  text: "text-emerald-700", dot: "bg-emerald-500", label: "Completed" },
  pending:      { bg: "bg-blue-50",     text: "text-blue-700",    dot: "bg-blue-500",    label: "Pending" },
  in_progress:  { bg: "bg-amber-50",    text: "text-amber-700",   dot: "bg-amber-500",   label: "In Progress" },
  re_scheduled: { bg: "bg-purple-50",   text: "text-purple-700",  dot: "bg-purple-500",  label: "Rescheduled" },
  cancelled:    { bg: "bg-red-50",      text: "text-red-700",     dot: "bg-red-500",     label: "Cancelled" },
  no_show:      { bg: "bg-gray-100",    text: "text-gray-600",    dot: "bg-gray-400",    label: "No Show" },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? { bg: "bg-gray-100", text: "text-gray-600", dot: "bg-gray-400", label: formatType(status) };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${cfg.bg} ${cfg.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

type Props = {
  appointments: TodayAppointmentRow[];
};

export default function TodayScheduleTable({ appointments }: Props) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-gray-900 tracking-tight">Today&apos;s Schedule</h2>
          <p className="text-xs text-gray-400 mt-0.5">{appointments.length} appointment{appointments.length !== 1 ? "s" : ""} scheduled</p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100">
              <th className="px-6 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Time</th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Patient</th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Type</th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider hidden md:table-cell">Doctor</th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {appointments.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center">
                  <p className="text-sm text-gray-400">No appointments scheduled for today.</p>
                </td>
              </tr>
            ) : (
              appointments.map((appt) => (
                <tr key={appt.appointment_id} className="hover:bg-gray-50/70 transition-colors group">
                  <td className="px-6 py-3.5 whitespace-nowrap">
                    <span className="text-sm font-semibold text-gray-800 tabular-nums">
                      {formatTime(appt.appointment_time)}
                    </span>
                  </td>
                  <td className="px-6 py-3.5">
                    <Link
                      href={`/receptionist/patients/${appt.patient_id}`}
                      className="text-sm font-medium text-[#045458] hover:text-[#0a6b70] hover:underline underline-offset-2 transition-colors"
                    >
                      {appt.patient_name}
                    </Link>
                    <p className="text-xs text-gray-400 mt-0.5">{appt.patient_display_id}</p>
                  </td>
                  <td className="px-6 py-3.5 text-sm text-gray-600">{formatType(appt.type)}</td>
                  <td className="px-6 py-3.5 text-sm text-gray-600 hidden md:table-cell">{appt.doctor_name}</td>
                  <td className="px-6 py-3.5">
                    <StatusBadge status={appt.status} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
