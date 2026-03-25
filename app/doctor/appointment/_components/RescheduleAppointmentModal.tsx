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
    facebookLink?: string;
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
    rescheduledBy?: string;
    rescheduledAt?: string;
  }) => void;
};

const inputCls =
  "w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 " +
  "placeholder:text-gray-300 focus:border-gray-300 focus:outline-none hover:border-gray-300 transition";

const selectCls =
  "w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 " +
  "focus:border-gray-300 focus:outline-none hover:border-gray-300 transition";

const labelCls =
  "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400";

export default function RescheduleAppointmentModal({
  appointment,
  onClose,
  onSuccess,
}: RescheduleAppointmentModalProps) {
  const today = new Date();
  const minDate = `${today.getFullYear()}-${String(
    today.getMonth() + 1,
  ).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  const [form, setForm] = useState({
    appointment_date: appointment.date,
    appointment_time: appointment.time,
    duration_minutes: appointment.durationMinutes,
    type: appointment.type,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showFacebookCta, setShowFacebookCta] = useState(false);

  const facebookUrl = (() => {
    const trimmed = String(appointment.facebookLink || "").trim();
    if (!trimmed) return "";
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
  })();

  const proposedTimestamp =
    form.appointment_date && form.appointment_time
      ? new Date(`${form.appointment_date}T${form.appointment_time}`).getTime()
      : Number.NaN;
  const isPastSelection =
    Number.isFinite(proposedTimestamp) && proposedTimestamp < Date.now();

  const handleChange = (field: keyof typeof form, value: string | number) => {
    if (error) setError(null);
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
    setShowFacebookCta(false);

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
      const errorMessage = data.error || "Failed to reschedule appointment.";
      setError(errorMessage);
      setShowFacebookCta(
        Boolean(facebookUrl) &&
          (Boolean(data.conflict) ||
            /time slot|unavailable|already exists/i.test(errorMessage)),
      );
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
      rescheduledBy: "",
      rescheduledAt: new Date().toISOString(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="border-b border-gray-100 bg-white px-6 py-5">
          <h3 className="text-base font-bold tracking-wide text-gray-900">
            Reschedule Appointment
          </h3>
          <p className="mt-0.5 text-sm font-medium text-gray-600">
            {appointment.patient}
          </p>
        </div>

        <div className="space-y-4 px-6 py-5">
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

          <div className="rounded-lg border border-amber-100 bg-amber-50 px-3 py-2.5 text-xs text-amber-700">
            Rescheduling keeps the same appointment record and sets its status
            to Re Scheduled.
          </div>

          {isPastSelection && (
            <div className="rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs text-red-600">
              Appointments cannot be rescheduled to a past date or time.
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs text-red-600">
              {error}
            </div>
          )}

          {showFacebookCta && (
            <div className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-3 text-xs text-blue-700">
              <p className="mb-2">
                This slot is conflicting. Contact the patient directly on
                Facebook to coordinate a new time.
              </p>
              <a
                href={facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Open Facebook Link
              </a>
            </div>
          )}
        </div>

        <div className="flex gap-3 px-6 pb-6">
          <button
            onClick={onClose}
            disabled={saving}
            className="flex-1 rounded-xl bg-gray-400 py-2.5 text-sm font-semibold text-white transition-all hover:bg-gray-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || isPastSelection}
            className="flex-1 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white transition-all hover:bg-blue-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Reschedule"}
          </button>
        </div>
      </div>
    </div>
  );
}
