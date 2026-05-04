"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../../../lib/supabase/client";
import {
  APPOINTMENT_TYPES,
  DURATION_OPTIONS,
  DEFAULT_DOCTOR_ID,
  formatLabel,
  NewAppointmentForm,
} from "../types";
import { SearchDropdown } from "./SearchDropdown";

type Props = {
  form: NewAppointmentForm;
  saving: boolean;
  saveError: string | null;
  saveSuccess: boolean;
  onClose: () => void;
  onSave: () => void;
  onChange: (field: keyof NewAppointmentForm, value: string | number) => void;
};

type PatientOption = {
  patient_id: string;
  display_id?: string | null;
  first_name: string;
  last_name: string;
  profile_photo_url?: string | null;
};

type DoctorOption = {
  doctor_id: string;
  display_id?: string | null;
  first_name: string;
  last_name: string;
  profile_photo_url?: string | null;
  schedule_start?: string | null;
  schedule_end?: string | null;
  available_days?: string[] | null;
  slot_duration?: number | null;
};

const inputCls =
  "w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 " +
  "placeholder:text-gray-300 focus:border-gray-300 focus:outline-none hover:border-gray-300 transition";

const selectCls =
  "w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 " +
  "focus:border-gray-300 focus:outline-none hover:border-gray-300 transition";

const labelCls =
  "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400";

type BookedAppointment = {
  appointment_time: string;
  duration_minutes: number | null;
  status: string;
};

type RequiredFieldKey =
  | "patient_id"
  | "doctor_id"
  | "appointment_date"
  | "appointment_time";

type FieldErrors = Partial<Record<RequiredFieldKey, string>>;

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

const getCurrentMinutes = () => {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
};

export default function AddAppointmentModal({
  form,
  saving,
  saveError,
  saveSuccess,
  onClose,
  onSave,
  onChange,
}: Props) {
  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [loadingPatients, setLoadingPatients] = useState(true);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [loadingAvailability, setLoadingAvailability] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [bookedAppointments, setBookedAppointments] = useState<
    BookedAppointment[]
  >([]);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const clearFieldError = (field: RequiredFieldKey) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSaveClick = () => {
    const nextErrors: FieldErrors = {};

    if (!form.patient_id) nextErrors.patient_id = "This is required";
    if (!form.doctor_id) nextErrors.doctor_id = "This is required";
    if (!form.appointment_date)
      nextErrors.appointment_date = "This is required";
    if (!form.appointment_time)
      nextErrors.appointment_time = "This is required";

    setFieldErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    onSave();
  };

  useEffect(() => {
    supabase
      .from("patients")
      .select("patient_id, display_id, first_name, last_name, profile_photo_url")
      .order("first_name")
      .then(({ data, error }) => {
        if (error) {
          console.error("Patients fetch error:", error);
          setFetchError(`Patients: ${error.message}`);
        } else {
          console.log("Patients loaded:", data);
          setPatients(data ?? []);
        }
        setLoadingPatients(false);
      });

    supabase
      .from("doctors")
      .select(
        "doctor_id, display_id, first_name, last_name, profile_photo_url, schedule_start, schedule_end, available_days, slot_duration",
      )
      .order("first_name")
      .then(({ data, error }) => {
        if (error) {
          console.error("Doctors fetch error:", error);
          setFetchError(`Doctors: ${error.message} (code: ${error.code})`);
        } else {
          console.log("Doctors loaded:", data);
          setDoctors(
            (data ?? []).map((doctor: Record<string, string>) => ({
              doctor_id: doctor.doctor_id,
              display_id: doctor.display_id ?? null,
              first_name: doctor.first_name ?? "",
              last_name: doctor.last_name ?? "",
              profile_photo_url: doctor.profile_photo_url ?? null,
              schedule_start: doctor.schedule_start ?? null,
              schedule_end: doctor.schedule_end ?? null,
              available_days: Array.isArray(doctor.available_days)
                ? doctor.available_days
                : null,
              slot_duration: Number(doctor.slot_duration ?? 0) || null,
            })),
          );
        }
        setLoadingDoctors(false);
      });
  }, []);

  useEffect(() => {
    if (!form.doctor_id) {
      onChange("doctor_id", DEFAULT_DOCTOR_ID);
    }
  }, [form.doctor_id, onChange]);

  useEffect(() => {
    if (!form.doctor_id || !form.appointment_date) {
      setBookedAppointments([]);
      return;
    }

    setLoadingAvailability(true);
    supabase
      .from("appointments")
      .select("appointment_time, duration_minutes, status")
      .eq("doctor_id", form.doctor_id)
      .eq("appointment_date", form.appointment_date)
      .then(({ data, error }) => {
        if (error) {
          setFetchError(`Availability: ${error.message}`);
          setBookedAppointments([]);
        } else {
          // Only include active appointments that should block time slots
          const activeAppointments = (data || []).filter((apt) => {
            const status = String(apt.status || "").toLowerCase();
            // Exclude cancelled, completed, and no-show appointments
            return !["cancelled", "completed", "no_show"].includes(status);
          });
          setBookedAppointments(
            (activeAppointments as BookedAppointment[]) ?? [],
          );
        }
        setLoadingAvailability(false);
      });
  }, [form.doctor_id, form.appointment_date]);

  const patientOptions = patients.map((patient) => ({
    id: patient.patient_id,
    primary: `${patient.first_name} ${patient.last_name}`,
    secondary: patient.display_id || patient.patient_id.slice(0, 8),
    imageUrl: patient.profile_photo_url ?? null,
  }));

  const doctorOptions = doctors.map((doctor) => ({
    id: doctor.doctor_id,
    primary: `${doctor.first_name} ${doctor.last_name}`.trim(),
    secondary: doctor.display_id || doctor.doctor_id.slice(0, 8),
    imageUrl: doctor.profile_photo_url ?? null,
  }));

  const todayDate = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }, []);

  const selectedDoctor = doctors.find(
    (doctor) => doctor.doctor_id === form.doctor_id,
  );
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
    !selectedDoctor?.available_days?.length ||
    selectedDoctor.available_days.some((day) =>
      dayAliases[appointmentDayName]?.includes(normalizeDay(String(day))),
    );

  const availableTimeOptions = useMemo(() => {
    if (
      !selectedDoctor ||
      !form.appointment_date ||
      !doctorIsAvailableOnSelectedDay
    ) {
      return [];
    }

    const scheduleStart = parseTimeToMinutes(selectedDoctor.schedule_start);
    const scheduleEnd = parseTimeToMinutes(selectedDoctor.schedule_end);
    const duration = Number(form.duration_minutes);
    const slotStep = selectedDoctor.slot_duration || 15;

    if (
      !Number.isFinite(scheduleStart) ||
      !Number.isFinite(scheduleEnd) ||
      !Number.isFinite(duration) ||
      scheduleEnd <= scheduleStart
    ) {
      return [];
    }

    const latestStart = scheduleEnd - duration;
    const isToday = form.appointment_date === todayDate;
    const currentMinutes = isToday ? getCurrentMinutes() : -1;
    const options: {
      value: string;
      label: string;
      disabled: boolean;
      unavailableReason?: "booked" | "past_time";
    }[] = [];

    for (
      let current = scheduleStart;
      current <= latestStart;
      current += slotStep
    ) {
      const candidateStart = current;
      const candidateEnd = current + duration;
      const isPastTime = isToday && candidateStart < currentMinutes;
      const overlaps = bookedAppointments
        .filter((apt) => apt.status === "confirmed") // Only block confirmed appointments
        .some((appointment) => {
          const bookedStart = parseTimeToMinutes(appointment.appointment_time);
          const bookedEnd =
            bookedStart + Number(appointment.duration_minutes || 0);

          return candidateStart < bookedEnd && candidateEnd > bookedStart;
        });
      const unavailableReason = isPastTime
        ? "past_time"
        : overlaps
          ? "booked"
          : undefined;

      options.push({
        value: formatMinutesAsTime(candidateStart),
        label: formatMinutesAsLabel(candidateStart),
        disabled: Boolean(unavailableReason),
        unavailableReason,
      });
    }

    return options;
  }, [
    bookedAppointments,
    doctorIsAvailableOnSelectedDay,
    form.appointment_date,
    form.duration_minutes,
    selectedDoctor,
    todayDate,
  ]);

  useEffect(() => {
    if (!form.appointment_time) return;

    const selectedOption = availableTimeOptions.find(
      (option) => option.value === form.appointment_time,
    );

    if (!selectedOption || selectedOption.disabled) {
      onChange("appointment_time", "");
    }
  }, [availableTimeOptions, form.appointment_time, onChange]);

  const sortedAppointmentTypes = useMemo(() => {
    return [...APPOINTMENT_TYPES].sort((a, b) =>
      formatLabel(a).localeCompare(formatLabel(b), "en", {
        sensitivity: "base",
      }),
    );
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-2xl bg-white shadow-2xl flex flex-col max-h-[90vh]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="border-b border-gray-100 bg-white px-6 py-5 flex-shrink-0">
          <h3 className="text-base font-bold tracking-wide text-gray-900">
            New Appointment
          </h3>
          <p className="mt-0.5 text-sm font-medium text-gray-600">
            Fill in the details below to schedule.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="space-y-4 px-6 py-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SearchDropdown
                label="Patient"
                placeholder="Search patient..."
                value={form.patient_id}
                options={patientOptions}
                loading={loadingPatients}
                required
                error={fieldErrors.patient_id}
                onSelect={(id) => {
                  onChange("patient_id", id);
                  clearFieldError("patient_id");
                }}
              />
              <SearchDropdown
                label="Doctor"
                placeholder="Search doctor..."
                value={form.doctor_id}
                options={doctorOptions}
                loading={loadingDoctors}
                required
                error={fieldErrors.doctor_id}
                onSelect={(id) => {
                  onChange("doctor_id", id);
                  clearFieldError("doctor_id");
                }}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls}>
                  Date{" "}
                  <span className="normal-case tracking-normal text-red-400">
                    *
                  </span>
                </label>
                <p
                  className={`mb-1.5 min-h-4 text-xs font-medium leading-4 text-red-500 ${
                    fieldErrors.appointment_date ? "opacity-100" : "opacity-0"
                  }`}
                >
                  {fieldErrors.appointment_date || "This is required"}
                </p>
                <input
                  type="date"
                  value={form.appointment_date}
                  min={todayDate}
                  onChange={(event) => {
                    onChange(
                      "appointment_date",
                      event.target.value < todayDate
                        ? todayDate
                        : event.target.value,
                    );
                    clearFieldError("appointment_date");
                  }}
                  className={`${inputCls} ${
                    fieldErrors.appointment_date
                      ? "border-red-400 focus:border-red-500"
                      : ""
                  }`}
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
                        onClick={() => onChange("duration_minutes", duration)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                          active
                            ? "border-blue-500 bg-blue-50 text-blue-700 shadow-sm"
                            : "border-gray-200 bg-white text-gray-600 shadow-sm hover:border-gray-300 hover:text-gray-800"
                        }`}
                      >
                        {duration} min
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div>
              <label className={labelCls}>
                Time{" "}
                <span className="normal-case tracking-normal text-red-400">
                  *
                </span>
              </label>
              <p
                className={`mb-1.5 min-h-4 text-xs font-medium leading-4 text-red-500 ${
                  fieldErrors.appointment_time ? "opacity-100" : "opacity-0"
                }`}
              >
                {fieldErrors.appointment_time || "This is required"}
              </p>
              <div
                className={`rounded-xl border bg-gray-50/70 p-4 ${
                  fieldErrors.appointment_time
                    ? "border-red-400"
                    : "border-gray-200"
                }`}
              >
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
                    {/* Available slots */}
                    <div>
                      <p className="mb-2 text-xs font-semibold text-gray-600">
                        Available Slots:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {availableTimeOptions
                          .filter((opt) => !opt.disabled)
                          .map((option) => {
                            const active =
                              form.appointment_time === option.value;
                            return (
                              <button
                                key={option.value}
                                type="button"
                                onClick={() => {
                                  onChange("appointment_time", option.value);
                                  clearFieldError("appointment_time");
                                }}
                                className={`rounded-lg border-2 px-3 py-2 text-xs font-semibold transition-all ${
                                  active
                                    ? "border-blue-500 bg-blue-50 text-blue-700 shadow-md"
                                    : "border-blue-200 bg-blue-50 text-blue-700 hover:border-blue-400 hover:shadow-sm"
                                }`}
                              >
                                {option.label}
                              </button>
                            );
                          })}
                      </div>
                    </div>

                    {/* Blocked/Unavailable slots */}
                    {availableTimeOptions.filter((opt) => opt.disabled).length >
                      0 && (
                      <div>
                        <p className="mb-2 text-xs font-semibold text-gray-600">
                          Unavailable Slots:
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
                                title={
                                  option.unavailableReason === "past_time"
                                    ? "This time slot has already passed for today"
                                    : "This time slot is already booked"
                                }
                              >
                                {option.label}
                                {option.unavailableReason === "past_time"
                                  ? " (Past Time)"
                                  : option.unavailableReason === "booked"
                                    ? " (Booked)"
                                    : ""}
                              </button>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Type</label>
                <select
                  value={form.type}
                  onChange={(event) => onChange("type", event.target.value)}
                  className={selectCls}
                >
                  {sortedAppointmentTypes.map((type) => (
                    <option key={type} value={type}>
                      {formatLabel(type)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className={labelCls}>Reason / Chief Complaint</label>
              <input
                type="text"
                placeholder="e.g. Annual checkup, follow-up on labs..."
                value={form.reason}
                onChange={(event) => onChange("reason", event.target.value)}
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>Receptionist Notes</label>
              <textarea
                rows={3}
                placeholder="Internal notes for staff..."
                value={form.receptionist_notes}
                onChange={(event) =>
                  onChange("receptionist_notes", event.target.value)
                }
                className={`${inputCls} resize-none`}
              />
            </div>

            {fetchError && (
              <div className="rounded-lg border border-amber-100 bg-amber-50 px-3 py-2.5 text-xs text-amber-700">
                Could not load data - {fetchError}. Check your RLS policies in
                Supabase.
              </div>
            )}

            {saveError && (
              <div className="rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs text-red-600">
                {saveError}
              </div>
            )}

            {saveSuccess && (
              <div className="rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700">
                Appointment saved! Updating calendar...
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-gray-100 flex gap-3 px-6 py-6 flex-shrink-0 bg-white">
          <button
            onClick={onClose}
            className="flex-1 rounded-xl bg-gray-400 py-2.5 text-sm font-semibold text-white transition-all hover:bg-gray-500 active:scale-[0.98]"
          >
            Cancel
          </button>
          <button
            onClick={handleSaveClick}
            disabled={saving || saveSuccess}
            className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white transition-all hover:bg-emerald-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving..." : saveSuccess ? "Saved!" : "Save Appointment"}
          </button>
        </div>
      </div>
    </div>
  );
}
