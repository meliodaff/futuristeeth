"use client";

import { useState } from "react";
import {
  APPOINTMENT_TYPES,
  DURATION_OPTIONS,
  formatLabel,
} from "@/app/doctor/appointment/types";

type RescheduleAppointmentModalProps = {
  appointment: {
    appointment_id: string;
    patient: string;
    date: string;
    time: string;
    durationMinutes: number;
    type: string;
  };
  onClose: () => void;
  onSuccess: (updated: {
    appointmentDate: string;
    appointmentTime: string;
    durationMinutes: number;
    type: string;
    status: string;
  }) => void;
};

const inputCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 " +
  "placeholder:text-slate-400 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500";

const selectCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 " +
  "focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500";

const labelCls =
  "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600";

export default function RescheduleAppointmentModal({
  appointment,
  onClose,
  onSuccess,
}: RescheduleAppointmentModalProps) {
  const today = new Date();
  const minDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
    2,
    "0",
  )}-${String(today.getDate()).padStart(2, "0")}`;
  const [form, setForm] = useState({
    appointment_date: appointment.date,
    appointment_time: appointment.time,
    duration_minutes: appointment.durationMinutes,
    type: appointment.type,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const proposedTimestamp = form.appointment_date && form.appointment_time
    ? new Date(`${form.appointment_date}T${form.appointment_time}`).getTime()
    : Number.NaN;
  const isPastSelection =
    Number.isFinite(proposedTimestamp) && proposedTimestamp < Date.now();

  const handleChange = (field: keyof typeof form, value: string | number) => {
    if (error) {
      setError(null);
    }
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    if (!form.appointment_date || !form.appointment_time) {
      setError("Date and time are required.");
      return;
    }

    if (!Number.isFinite(proposedTimestamp) || isPastSelection) {
      setError("Appointments cannot be rescheduled to a past date or time.");
      return;
    }

    setSaving(true);
    setError(null);

    const response = await fetch("/api/appointments/reschedule", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        appointment_id: appointment.appointment_id,
        appointment_date: form.appointment_date,
        appointment_time: form.appointment_time,
        duration_minutes: form.duration_minutes,
        type: form.type,
      }),
    });

    if (!response.ok) {
      const data = await response.json();
      setError(data.error || "Failed to reschedule appointment.");
      setSaving(false);
      return;
    }

    const data = await response.json();
    setSaving(false);
    onSuccess({
      appointmentDate: data.appointment.appointment_date,
      appointmentTime: data.appointment.appointment_time,
      durationMinutes: data.appointment.duration_minutes,
      type: data.appointment.type,
      status: data.appointment.status,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-w-lg sm:rounded-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-slate-200 bg-gradient-to-r from-slate-900 via-slate-800 to-teal-700 px-6 py-5">
          <div>
            <h3 className="text-lg font-bold tracking-wide text-white">
              Reschedule Appointment
            </h3>
            <p className="mt-1 text-sm font-medium text-slate-100">
              {appointment.patient}
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        <div className="space-y-5 px-6 py-6">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Date</label>
              <input
                type="date"
                value={form.appointment_date}
                min={minDate}
                onChange={(event) =>
                  handleChange("appointment_date", event.target.value)
                }
                className={inputCls}
                disabled={saving}
              />
            </div>
            <div>
              <label className={labelCls}>Time</label>
              <input
                type="time"
                value={form.appointment_time}
                onChange={(event) =>
                  handleChange("appointment_time", event.target.value)
                }
                className={inputCls}
                disabled={saving}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Type</label>
              <select
                value={form.type}
                onChange={(event) => handleChange("type", event.target.value)}
                className={selectCls}
                disabled={saving}
              >
                {APPOINTMENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {formatLabel(type)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Duration</label>
              <select
                value={form.duration_minutes}
                onChange={(event) =>
                  handleChange("duration_minutes", Number(event.target.value))
                }
                className={selectCls}
                disabled={saving}
              >
                {DURATION_OPTIONS.map((duration) => (
                  <option key={duration} value={duration}>
                    {duration} min
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-700">
            Rescheduling will keep the same appointment record and reset its
            status to Scheduled.
          </div>

          {isPastSelection && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-600">
              Appointments cannot be rescheduled to a past date or time.
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-600">
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            onClick={onClose}
            disabled={saving}
            className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || isPastSelection}
            className="rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Reschedule"}
          </button>
        </div>
      </div>
    </div>
  );
}
