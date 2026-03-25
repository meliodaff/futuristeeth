"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import {
  APPOINTMENT_TYPES,
  DURATION_OPTIONS,
  formatLabel,
} from "@/app/doctor/appointment/types";

type RescheduleAppointmentModalProps = {
  appointment: {
    appointment_id: string;
    doctor_id: string;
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

type DoctorSchedule = {
  doctor_id: string;
  schedule_start?: string | null;
  schedule_end?: string | null;
  available_days?: string[] | null;
  slot_duration?: number | null;
};

type BookedAppointment = {
  appointment_id: string;
  appointment_time: string;
  duration_minutes: number | null;
  status: string;
};

const normalizeDay = (value: string) => value.trim().toLowerCase();

const dayAliases: Record<string, string[]> = {
  sunday: ["sunday", "sun", "0"],
  monday: ["monday", "mon", "1"],
  tuesday: ["tuesday", "tue", "tues", "2"],
  wednesday: ["wednesday", "wed", "3"],
  thursday: ["thursday", "thu", "thur", "thurs", "4"],
  friday: ["friday", "fri", "5"],
  saturday: ["saturday", "sat", "6"],
};

const parseTimeToMinutes = (value?: string | null) => {
  if (!value) return Number.NaN;
  const [hours, minutes] = value.slice(0, 5).split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return Number.NaN;
  return hours * 60 + minutes;
};

const formatMinutesAsTime = (totalMinutes: number) => {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
};

const formatMinutesAsLabel = (totalMinutes: number) => {
  const raw = formatMinutesAsTime(totalMinutes);
  return new Date(`2000-01-01T${raw}:00`).toLocaleTimeString("en-PH", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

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
  const [isCheckingAvailability, setIsCheckingAvailability] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(
    null,
  );
  const [isTimeUnavailable, setIsTimeUnavailable] = useState(false);
  const [pendingConflictCount, setPendingConflictCount] = useState(0);
  const [doctorSchedule, setDoctorSchedule] = useState<DoctorSchedule | null>(
    null,
  );
  const [loadingAvailability, setLoadingAvailability] = useState(false);
  const [bookedAppointments, setBookedAppointments] = useState<
    BookedAppointment[]
  >([]);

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

  useEffect(() => {
    let isCancelled = false;

    supabase
      .from("doctors")
      .select(
        "doctor_id,schedule_start,schedule_end,available_days,slot_duration",
      )
      .eq("doctor_id", appointment.doctor_id)
      .maybeSingle()
      .then(({ data }) => {
        if (isCancelled) return;
        setDoctorSchedule((data as DoctorSchedule | null) ?? null);
      });

    return () => {
      isCancelled = true;
    };
  }, [appointment.doctor_id]);

  useEffect(() => {
    if (!appointment.doctor_id || !form.appointment_date) {
      setBookedAppointments([]);
      return;
    }

    setLoadingAvailability(true);
    supabase
      .from("appointments")
      .select("appointment_id,appointment_time,duration_minutes,status")
      .eq("doctor_id", appointment.doctor_id)
      .eq("appointment_date", form.appointment_date)
      .then(({ data, error }) => {
        if (error) {
          setBookedAppointments([]);
        } else {
          const activeAppointments = (data || []).filter((apt) => {
            const status = String(apt.status || "").toLowerCase();
            return !["cancelled", "completed", "no_show"].includes(status);
          });
          setBookedAppointments(
            (activeAppointments as BookedAppointment[]).filter(
              (apt) => apt.appointment_id !== appointment.appointment_id,
            ),
          );
        }
        setLoadingAvailability(false);
      });
  }, [
    appointment.appointment_id,
    appointment.doctor_id,
    form.appointment_date,
  ]);

  const appointmentDayName = form.appointment_date
    ? normalizeDay(
        new Date(`${form.appointment_date}T00:00:00`).toLocaleDateString(
          "en-US",
          { weekday: "long" },
        ),
      )
    : "";

  const doctorIsAvailableOnSelectedDay =
    !appointmentDayName ||
    !doctorSchedule?.available_days?.length ||
    doctorSchedule.available_days.some((day) =>
      dayAliases[appointmentDayName]?.includes(normalizeDay(String(day))),
    );

  const availableTimeOptions = useMemo(() => {
    if (
      !doctorSchedule ||
      !form.appointment_date ||
      !doctorIsAvailableOnSelectedDay
    ) {
      return [];
    }

    const scheduleStart = parseTimeToMinutes(doctorSchedule.schedule_start);
    const scheduleEnd = parseTimeToMinutes(doctorSchedule.schedule_end);
    const duration = Number(form.duration_minutes);
    const slotStep = doctorSchedule.slot_duration || 15;

    if (
      !Number.isFinite(scheduleStart) ||
      !Number.isFinite(scheduleEnd) ||
      !Number.isFinite(duration) ||
      scheduleEnd <= scheduleStart
    ) {
      return [];
    }

    const latestStart = scheduleEnd - duration;
    const options: { value: string; label: string; disabled: boolean }[] = [];

    for (
      let current = scheduleStart;
      current <= latestStart;
      current += slotStep
    ) {
      const candidateStart = current;
      const candidateEnd = current + duration;

      const overlaps = bookedAppointments
        .filter((apt) => String(apt.status || "").toLowerCase() === "confirmed")
        .some((booked) => {
          const bookedStart = parseTimeToMinutes(booked.appointment_time);
          const bookedEnd = bookedStart + Number(booked.duration_minutes || 0);
          return candidateStart < bookedEnd && candidateEnd > bookedStart;
        });

      options.push({
        value: formatMinutesAsTime(candidateStart),
        label: formatMinutesAsLabel(candidateStart),
        disabled: overlaps,
      });
    }

    return options;
  }, [
    bookedAppointments,
    doctorIsAvailableOnSelectedDay,
    doctorSchedule,
    form.appointment_date,
    form.duration_minutes,
  ]);

  useEffect(() => {
    if (!form.appointment_time) return;

    const selectedOption = availableTimeOptions.find(
      (option) => option.value === form.appointment_time,
    );

    if (!selectedOption || selectedOption.disabled) {
      setForm((prev) => ({ ...prev, appointment_time: "" }));
    }
  }, [availableTimeOptions, form.appointment_time]);

  const handleChange = (field: keyof typeof form, value: string | number) => {
    if (error) setError(null);
    if (availabilityError) setAvailabilityError(null);
    setShowFacebookCta(false);
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const checkAvailability = async () => {
    if (!form.appointment_date || !form.appointment_time) {
      return { unavailable: false, pendingConflicts: 0 };
    }

    const payload = {
      appointment_id: appointment.appointment_id,
      appointment_date: form.appointment_date,
      appointment_time: form.appointment_time,
      duration_minutes: form.duration_minutes,
      type: form.type,
      validate_only: true,
    };

    setIsCheckingAvailability(true);
    setAvailabilityError(null);

    try {
      const response = await fetch("/api/appointments/reschedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        const message = String(
          data.error || "Unable to validate selected schedule.",
        );
        setAvailabilityError(message);
        setIsTimeUnavailable(
          Boolean(data.conflict) ||
            /time slot|unavailable|already exists/i.test(message),
        );
        setPendingConflictCount(Number(data.pending_conflict_count || 0));
        return {
          unavailable:
            Boolean(data.conflict) ||
            /time slot|unavailable|already exists/i.test(message),
          pendingConflicts: Number(data.pending_conflict_count || 0),
        };
      }

      setIsTimeUnavailable(false);
      const pendingConflicts = Number(data.pending_conflict_count || 0);
      setPendingConflictCount(pendingConflicts);
      return { unavailable: false, pendingConflicts };
    } catch {
      setAvailabilityError("Failed to validate selected schedule.");
      setIsTimeUnavailable(false);
      setPendingConflictCount(0);
      return { unavailable: false, pendingConflicts: 0 };
    } finally {
      setIsCheckingAvailability(false);
    }
  };

  useEffect(() => {
    if (!form.appointment_date || !form.appointment_time || isPastSelection) {
      setIsCheckingAvailability(false);
      setAvailabilityError(null);
      setIsTimeUnavailable(false);
      setPendingConflictCount(0);
      return;
    }

    const timer = setTimeout(() => {
      void checkAvailability();
    }, 250);

    return () => clearTimeout(timer);
  }, [
    form.appointment_date,
    form.appointment_time,
    form.duration_minutes,
    form.type,
    isPastSelection,
  ]);

  const handleSave = async () => {
    if (!form.appointment_date || !form.appointment_time) {
      setError("Date and time are required.");
      return;
    }

    if (!Number.isFinite(proposedTimestamp) || isPastSelection) {
      setError("Appointments cannot be rescheduled to a past date or time.");
      return;
    }

    const validation = await checkAvailability();

    if (validation.unavailable) {
      setError("Selected schedule is unavailable. Please choose another time.");
      return;
    }

    if (validation.pendingConflicts > 0) {
      const proceed = window.confirm(
        `There ${validation.pendingConflicts === 1 ? "is" : "are"} ${validation.pendingConflicts} pending appointment${
          validation.pendingConflicts === 1 ? "" : "s"
        } in this slot. Do you want to continue rescheduling anyway?`,
      );

      if (!proceed) {
        return;
      }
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
              <label className={labelCls}>Duration</label>
              <div className="flex flex-wrap gap-2">
                {DURATION_OPTIONS.map((duration) => {
                  const active = Number(form.duration_minutes) === duration;
                  return (
                    <button
                      key={duration}
                      type="button"
                      onClick={() => handleChange("duration_minutes", duration)}
                      disabled={saving}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                        active
                          ? "border-emerald-500 bg-emerald-50 text-emerald-700 shadow-sm"
                          : "border-gray-200 bg-white text-gray-600 shadow-sm hover:border-gray-300 hover:text-gray-800"
                      } disabled:opacity-60`}
                    >
                      {duration} min
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div>
            <label className={labelCls}>Time</label>
            <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4">
              {!form.appointment_date ? (
                <p className="text-sm text-gray-500">
                  Select a date first to view available time slots.
                </p>
              ) : !doctorIsAvailableOnSelectedDay ? (
                <p className="text-sm text-amber-700">
                  This doctor is not available on the selected day.
                </p>
              ) : loadingAvailability ? (
                <p className="text-sm text-gray-500">
                  Loading available times...
                </p>
              ) : availableTimeOptions.length === 0 ? (
                <p className="text-sm text-gray-500">
                  No available time slots match this doctor schedule and
                  duration.
                </p>
              ) : (
                <div className="space-y-3">
                  <div>
                    <p className="mb-2 text-xs font-semibold text-gray-600">
                      Available Slots:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {availableTimeOptions
                        .filter((opt) => !opt.disabled)
                        .map((option) => {
                          const active = form.appointment_time === option.value;
                          return (
                            <button
                              key={option.value}
                              type="button"
                              onClick={() =>
                                handleChange("appointment_time", option.value)
                              }
                              disabled={saving}
                              className={`rounded-lg border-2 px-3 py-2 text-xs font-semibold transition-all ${
                                active
                                  ? "border-blue-500 bg-blue-50 text-blue-700 shadow-md"
                                  : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:border-emerald-400 hover:shadow-sm"
                              } disabled:opacity-60`}
                            >
                              {option.label}
                            </button>
                          );
                        })}
                    </div>
                  </div>

                  {availableTimeOptions.filter((opt) => opt.disabled).length >
                    0 && (
                    <div>
                      <p className="mb-2 text-xs font-semibold text-gray-600">
                        Unavailable (Booked):
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {availableTimeOptions
                          .filter((opt) => opt.disabled)
                          .map((option) => (
                            <button
                              key={option.value}
                              type="button"
                              disabled
                              className="cursor-not-allowed rounded-lg border-2 border-gray-200 bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-400"
                              title="This time slot is already booked"
                            >
                              {option.label}
                            </button>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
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

          {isCheckingAvailability && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
              Checking schedule availability...
            </div>
          )}

          {!isCheckingAvailability &&
            !isTimeUnavailable &&
            form.appointment_date &&
            form.appointment_time &&
            !isPastSelection && (
              <div className="rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700">
                Selected schedule is available.
              </div>
            )}

          {availabilityError && (
            <div className="rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs text-red-600">
              {availabilityError}
            </div>
          )}

          {!isTimeUnavailable && pendingConflictCount > 0 && (
            <div className="rounded-lg border border-amber-100 bg-amber-50 px-3 py-2.5 text-xs text-amber-700">
              This slot currently has {pendingConflictCount} pending appointment
              {pendingConflictCount > 1 ? "s" : ""}. You will be asked to
              confirm before proceeding.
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
            disabled={saving || isPastSelection || isTimeUnavailable}
            className="flex-1 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white transition-all hover:bg-blue-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Reschedule"}
          </button>
        </div>
      </div>
    </div>
  );
}
