"use client";
import { useState } from "react";
import { AppointmentView, DB_STATUS_VALUES, formatLabel, getStatusStyle } from "@/app/receptionist/appointment/types";

type Props = {
  appointment: AppointmentView;
  onClose: () => void;
  onStatusUpdated: (status: string) => void;
  onRescheduled: (updated: { time: string; duration: string; durationMinutes: number; type: string; typeLabel: string; status: string; statusLabel: string; rescheduledBy?: string; rescheduledAt?: string; }) => void;
};

export default function AppointmentDetailModal({ appointment, onClose, onStatusUpdated, onRescheduled }: Props) {
  const [currentStatus, setCurrentStatus] = useState(appointment.status);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const statusStyle = getStatusStyle(currentStatus);
  const isFutureAppointment = new Date(appointment.time).getTime() > Date.now();

  const typeDisplay = appointment.typeLabel || formatLabel(appointment.type) || "-";
  const statusDisplay = getStatusStyle(currentStatus).label || formatLabel(currentStatus) || "-";

  const rows = [
    { label: "Doctor", value: appointment.doctor || "-" },
    ...(currentStatus === "re_scheduled"
      ? [{ label: "Rescheduled By", value: appointment.rescheduledBy || "-" }, { label: "Rescheduled At", value: appointment.rescheduledAt ? new Date(appointment.rescheduledAt).toLocaleString("en-US",{weekday:"short",month:"long",day:"numeric",hour:"numeric",minute:"2-digit"}) : "-" }]
      : [{ label: "Booked By", value: appointment.receptionist || "-" }]),
    { label: "Date & Time", value: new Date(appointment.time).toLocaleString("en-US",{weekday:"short",month:"long",day:"numeric",hour:"numeric",minute:"2-digit"}) },
    { label: "Duration", value: appointment.duration || "-" },
    { label: "Type", value: typeDisplay },
  ];

  const handleStatusUpdate = async (nextStatus: typeof DB_STATUS_VALUES[number]) => {
    const normalized = nextStatus.toLowerCase();
    if (normalized === currentStatus) return;
    setIsUpdatingStatus(true);
    setStatusError(null);
    const response = await fetch("/api/appointments/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ appointment_id: appointment.appointment_id, status: normalized }),
    });
    if (!response.ok) {
      const data = await response.json();
      setStatusError(data.error || "Failed to update status.");
      setIsUpdatingStatus(false);
      return;
    }
    setCurrentStatus(normalized);
    onStatusUpdated(normalized);
    setIsUpdatingStatus(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[2px]" onClick={onClose}>
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="border-b border-gray-100 bg-white px-6 py-4">
          <h3 className="text-base font-bold tracking-wide text-gray-900">Appointment Details</h3>
          <p className="mt-0.5 text-sm font-medium text-gray-600">{appointment.patient}</p>
        </div>
        <div className="max-h-[60vh] space-y-3 overflow-y-auto px-6 py-4">
          {rows.map(({ label, value }) => (
            <div key={label} className="flex items-start justify-between gap-4 text-sm">
              <span className="shrink-0 font-semibold">{label}</span>
              <span className="text-right font-medium text-gray-800">{value}</span>
            </div>
          ))}
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold">Status</span>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${statusStyle.bg} ${statusStyle.text}`}>
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: statusStyle.event }} />{statusDisplay}
            </span>
          </div>
          <div className="border-t border-gray-100" />
          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide">Update Status</p>
            <div className="flex flex-wrap gap-2">
              {DB_STATUS_VALUES.map((status) => {
                const normalized = status.toLowerCase();
                const style = getStatusStyle(normalized);
                const active = normalized === currentStatus;
                const disabledForFuture = isFutureAppointment && normalized !== "cancelled" && normalized !== "confirmed";
                return (
                  <button key={status} type="button" onClick={() => handleStatusUpdate(status)} disabled={isUpdatingStatus || active || disabledForFuture}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-all ${active ? `${style.bg} ${style.text} border-transparent ring-2 shadow-sm ${style.ring}` : "border-gray-200 bg-white text-gray-500 shadow-sm hover:border-gray-300 hover:text-gray-700"} disabled:cursor-not-allowed disabled:opacity-60`}>
                    <span className={`h-2 w-2 shrink-0 rounded-full ${active ? style.dot : "bg-gray-300"}`} />{style.label}
                  </button>
                );
              })}
            </div>
            {statusError && <div className="mt-3 rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs text-red-600">{statusError}</div>}
            {isFutureAppointment && <div className="mt-3 rounded-lg border border-amber-100 bg-amber-50 px-3 py-2.5 text-xs text-amber-700">For future appointments, you can select Confirmed or Cancelled status.</div>}
          </div>
          {appointment.notes ? (
            <div><p className="mb-1.5 text-xs font-semibold uppercase tracking-wide">Notes</p><p className="text-sm leading-relaxed text-gray-700">{appointment.notes}</p></div>
          ) : <p className="text-xs italic text-gray-400">No notes for this appointment.</p>}
        </div>
        <div className="flex gap-3 px-6 pb-4 pt-3">
          <button className="flex-1 rounded-xl bg-gray-400 py-2.5 text-sm font-semibold text-white hover:bg-gray-500 active:scale-[0.98] transition-all" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}