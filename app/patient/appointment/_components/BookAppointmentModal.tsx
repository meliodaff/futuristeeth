"use client";

import { useEffect, useMemo, useState } from "react";
import {
  HiCalendarDays,
  HiClock,
  HiOutlineHeart,
  HiOutlineUserCircle,
  HiSparkles,
  HiXMark,
} from "react-icons/hi2";
import { supabase } from "../../../../lib/supabase/client";
import {
  APPOINTMENT_TYPES,
  DURATION_OPTIONS,
  formatLabel,
  BookAppointmentForm,
} from "../types";

type Props = {
  patientId: string;
  isOpen: boolean;
  onClose: () => void;
  onSave: (form: BookAppointmentForm) => void;
  saving: boolean;
  saveError: string | null;
  saveSuccess: boolean;
};

type DoctorOption = {
  doctor_id: string;
  display_id?: string | null;
  first_name: string;
  last_name: string;
  schedule_start?: string | null;
  schedule_end?: string | null;
  available_days?: string[] | null;
  slot_duration?: number | null;
};

type BookedAppointment = {
  appointment_time: string;
  duration_minutes: number | null;
  status: string;
  patient_id: string | null;
};

const inputCls =
  "w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 " +
  "placeholder:text-slate-400 focus:border-[#045458] focus:outline-none focus:ring-2 focus:ring-[#045458]/15 transition";

const selectCls =
  "w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 " +
  "focus:border-[#045458] focus:outline-none focus:ring-2 focus:ring-[#045458]/15 transition";

const labelCls =
  "mb-1.5 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500";

const normalizeDay = (value: string) => value.trim().toLowerCase();
const MODAL_TRANSITION_MS = 420;

// Clinic hours: 10am to 6pm
const CLINIC_START = 10 * 60; // 600 minutes (10:00 AM)
const CLINIC_END = 18 * 60; // 1080 minutes (6:00 PM)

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

const getCurrentMinutes = () => {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
};

export default function BookAppointmentModal({
  patientId,
  isOpen,
  onClose,
  onSave,
  saving,
  saveError,
  saveSuccess,
}: Props) {
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      const frame = window.requestAnimationFrame(() => {
        setIsVisible(true);
      });

      return () => window.cancelAnimationFrame(frame);
    }

    setIsVisible(false);
    const timer = window.setTimeout(() => {
      setShouldRender(false);
    }, MODAL_TRANSITION_MS);

    return () => window.clearTimeout(timer);
  }, [isOpen]);

  const [form, setForm] = useState<BookAppointmentForm>({
    doctor_id: "",
    appointment_date: "",
    appointment_time: "",
    duration_minutes: 30,
    type: "checkup",
    reason: "",
  });

  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [doctorsError, setDoctorsError] = useState<string | null>(null);
  const [loadingAvailability, setLoadingAvailability] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(
    null,
  );
  const [bookedAppointments, setBookedAppointments] = useState<
    BookedAppointment[]
  >([]);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof BookAppointmentForm, string>>
  >({});

  useEffect(() => {
    if (!isOpen) {
      setForm({
        doctor_id: "",
        appointment_date: "",
        appointment_time: "",
        duration_minutes: 30,
        type: "checkup",
        reason: "",
      });
      setBookedAppointments([]);
      setAvailabilityError(null);
      setFieldErrors({});
    }
  }, [isOpen]);

  // Load doctors
  const loadDoctors = async () => {
    setLoadingDoctors(true);
    setDoctorsError(null);
    try {
      const { data, error } = await supabase
        .from("doctors")
        .select(
          "doctor_id, display_id, first_name, last_name, schedule_start, schedule_end, available_days, slot_duration",
        )
        .order("first_name");

      if (error) {
        const errorMsg =
          error.message || "Failed to load doctors. Please try again.";
        console.error("Doctors fetch error:", error);
        setDoctorsError(errorMsg);
      } else {
        setDoctors(
          (data ?? []).map((doctor: any) => ({
            doctor_id: doctor.doctor_id,
            display_id: doctor.display_id ?? null,
            first_name: doctor.first_name ?? "",
            last_name: doctor.last_name ?? "",
            schedule_start: doctor.schedule_start ?? null,
            schedule_end: doctor.schedule_end ?? null,
            available_days: Array.isArray(doctor.available_days)
              ? doctor.available_days
              : null,
            slot_duration: Number(doctor.slot_duration ?? 0) || null,
          })),
        );
        setDoctorsError(null);
      }
    } catch (err) {
      const errorMsg =
        err instanceof Error
          ? err.message
          : "An unexpected error occurred while loading doctors.";
      console.error("Exception loading doctors:", err);
      setDoctorsError(errorMsg);
    } finally {
      setLoadingDoctors(false);
    }
  };

  useEffect(() => {
    loadDoctors();
  }, []);

  // Load booked appointments for selected doctor and date
  useEffect(() => {
    if (!form.doctor_id || !form.appointment_date) {
      setBookedAppointments([]);
      setAvailabilityError(null);
      return;
    }

    setLoadingAvailability(true);
    setAvailabilityError(null);
    supabase
      .from("appointments")
      .select("appointment_time, duration_minutes, status, patient_id")
      .eq("doctor_id", form.doctor_id)
      .eq("appointment_date", form.appointment_date)
      .then(({ data, error }) => {
        if (error) {
          console.error("Availability check error:", error);
          setAvailabilityError(
            "Failed to check availability. Please try again.",
          );
          setBookedAppointments([]);
        } else {
          const activeAppointments = (data || []).filter((apt) => {
            const status = String(apt.status || "").toLowerCase();
            if (["cancelled", "completed", "no_show"].includes(status)) {
              return false;
            }

            // Pending appointments should only block the same patient who made them.
            if (status === "pending") {
              return apt.patient_id === patientId;
            }

            return true;
          });
          setBookedAppointments(
            (activeAppointments as BookedAppointment[]) ?? [],
          );
          setAvailabilityError(null);
        }
        setLoadingAvailability(false);
      });
  }, [form.doctor_id, form.appointment_date, patientId]);

  const selectedDoctor = doctors.find(
    (doctor) => doctor.doctor_id === form.doctor_id,
  );

  const appointmentDayName = form.appointment_date
    ? normalizeDay(
        new Date(`${form.appointment_date}T00:00:00`).toLocaleDateString(
          "en-US",
          {
            weekday: "long",
          },
        ),
      )
    : "";

  const doctorIsAvailableOnSelectedDay =
    !appointmentDayName ||
    !selectedDoctor?.available_days?.length ||
    selectedDoctor.available_days.some((day) =>
      dayAliases[appointmentDayName]?.includes(normalizeDay(String(day))),
    );

  const todayDate = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }, []);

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

    // Apply clinic hours constraint (10am - 6pm) on top of doctor's schedule
    const effectiveStart = Math.max(scheduleStart, CLINIC_START);
    const effectiveEnd = Math.min(scheduleEnd, CLINIC_END);

    // Check if there's any valid time window
    if (effectiveStart >= effectiveEnd) {
      return [];
    }

    const latestStart = effectiveEnd - duration;
    const isToday = form.appointment_date === todayDate;
    const currentMinutes = isToday ? getCurrentMinutes() : -1;
    const options: { value: string; label: string; disabled: boolean }[] = [];

    for (
      let current = effectiveStart;
      current <= latestStart;
      current += slotStep
    ) {
      const timeStr = formatMinutesAsTime(current);
      const isPastTime = isToday && current < currentMinutes;
      const isBooked = bookedAppointments.some((apt) => {
        const aptStartMinutes = parseTimeToMinutes(apt.appointment_time);
        const aptEndMinutes = aptStartMinutes + (apt.duration_minutes || 0);
        const newAptEndMinutes = current + duration;
        return !(
          newAptEndMinutes <= aptStartMinutes || current >= aptEndMinutes
        );
      });

      options.push({
        value: timeStr,
        label: new Date(`2000-01-01T${timeStr}:00`).toLocaleTimeString(
          "en-PH",
          {
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
          },
        ),
        disabled: isBooked || isPastTime,
      });
    }

    return options;
  }, [
    selectedDoctor,
    form.appointment_date,
    form.duration_minutes,
    doctorIsAvailableOnSelectedDay,
    bookedAppointments,
    todayDate,
  ]);

  const handleSave = () => {
    const nextErrors: Partial<Record<keyof BookAppointmentForm, string>> = {};

    if (!form.doctor_id) nextErrors.doctor_id = "Please select a doctor";
    if (!form.appointment_date)
      nextErrors.appointment_date = "Please select a date";
    if (!form.appointment_time)
      nextErrors.appointment_time = "Please select a time";

    // Warn if availability is still loading
    if (loadingAvailability && form.doctor_id && form.appointment_date) {
      nextErrors.appointment_time = "Loading availability... please wait";
    }

    // Warn if there was an availability error
    if (availabilityError && form.doctor_id && form.appointment_date) {
      nextErrors.appointment_time =
        "Could not verify availability. Please try again.";
    }

    setFieldErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    onSave(form);
  };

  const handleChange = (
    field: keyof BookAppointmentForm,
    value: string | number,
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  useEffect(() => {
    if (!form.appointment_time) return;
    const selected = availableTimeOptions.find(
      (option) => option.value === form.appointment_time,
    );
    if (!selected || selected.disabled) {
      setForm((prev) => ({ ...prev, appointment_time: "" }));
    }
  }, [availableTimeOptions, form.appointment_time]);

  if (!shouldRender) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-3 transition-all duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] md:p-4 ${
        isVisible
          ? "bg-slate-900/45 opacity-100 backdrop-blur-[2px]"
          : "bg-slate-900/0 opacity-0 backdrop-blur-0"
      }`}
    >
      <div
        className={`mt-6 w-full max-w-[32rem] rounded-3xl bg-[linear-gradient(180deg,#ffffff_0%,#f9fcfc_100%)] shadow-[0_18px_44px_-18px_rgba(2,38,40,0.45)] max-h-[90vh] overflow-y-auto transition-all duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] md:mt-8 md:max-w-lg ${
          isVisible
            ? "translate-y-0 scale-100 opacity-100"
            : "translate-y-3 scale-[0.98] opacity-0"
        }`}
      >
        <div className="sticky top-0 z-10 border-b border-slate-100 bg-white/90 px-5 py-4 backdrop-blur md:px-6 md:rounded-t-3xl">
          <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-200 md:hidden" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#045458]/70">
                Patient Appointment
              </p>
              <h2 className="mt-1 text-lg font-black tracking-tight text-slate-800 sm:text-xl">
                Add Appointment
              </h2>
              <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                Choose doctor, date, and an available slot.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200"
              aria-label="Close modal"
            >
              <HiXMark className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="space-y-4 px-4 py-4 sm:px-6 sm:py-5">
          {/* Doctor Loading Error */}
          {doctorsError && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-3.5 sm:p-4">
              <div className="flex items-start gap-2 sm:gap-3">
                <span className="text-lg sm:text-xl shrink-0">⚠️</span>
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs sm:text-sm font-semibold text-red-900">
                    Failed to Load Doctors
                  </h4>
                  <p className="text-xs text-red-700 mt-1">{doctorsError}</p>
                  <button
                    onClick={loadDoctors}
                    className="mt-2 text-xs font-medium text-red-600 hover:text-red-800 underline"
                  >
                    Try again
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Availability Loading Error */}
          {availabilityError && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 sm:p-4">
              <div className="flex items-start gap-2 sm:gap-3">
                <span className="text-lg sm:text-xl shrink-0">⚠️</span>
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs sm:text-sm font-semibold text-amber-900">
                    Availability Check Failed
                  </h4>
                  <p className="text-xs text-amber-700 mt-1">
                    {availabilityError}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-[#c8dbdd]/70 bg-white p-4 shadow-sm">
            <label className={labelCls}>
              <HiOutlineUserCircle className="h-4 w-4 text-[#045458]" />
              Doctor
            </label>
            {doctorsError ? (
              <div className="w-full rounded-2xl border border-red-300 bg-red-50 px-3 py-2.5 text-xs sm:text-sm text-red-700">
                Unable to load doctors. Click "Try again" above.
              </div>
            ) : (
              <select
                value={form.doctor_id}
                onChange={(e) => handleChange("doctor_id", e.target.value)}
                disabled={loadingDoctors || doctors.length === 0}
                className={`${selectCls} ${fieldErrors.doctor_id ? "border-red-500" : ""}`}
              >
                <option value="">
                  {loadingDoctors ? "Loading doctors..." : "Select a doctor..."}
                </option>
                {doctors.map((doctor) => (
                  <option key={doctor.doctor_id} value={doctor.doctor_id}>
                    {doctor.first_name} {doctor.last_name}
                  </option>
                ))}
              </select>
            )}
            {fieldErrors.doctor_id && (
              <p className="mt-1 text-xs text-red-600">
                {fieldErrors.doctor_id}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Appointment Date */}
            <div className="rounded-2xl border border-[#c8dbdd]/70 bg-white p-4 shadow-sm">
              <label className={labelCls}>
                <HiCalendarDays className="h-4 w-4 text-[#045458]" />
                Appointment Date
              </label>
              <input
                type="date"
                min={todayDate}
                value={form.appointment_date}
                onChange={(e) =>
                  handleChange("appointment_date", e.target.value)
                }
                className={`${inputCls} ${fieldErrors.appointment_date ? "border-red-500" : ""}`}
              />
              {fieldErrors.appointment_date && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.appointment_date}
                </p>
              )}
              {!doctorIsAvailableOnSelectedDay && form.appointment_date && (
                <p className="mt-1 text-xs text-yellow-600">
                  Doctor not available on this day
                </p>
              )}
            </div>

            {/* Duration */}
            <div className="rounded-2xl border border-[#c8dbdd]/70 bg-white p-4 shadow-sm">
              <label className={labelCls}>
                <HiClock className="h-4 w-4 text-[#045458]" />
                Duration
              </label>
              <select
                value={form.duration_minutes}
                onChange={(e) =>
                  handleChange("duration_minutes", Number(e.target.value))
                }
                className={selectCls}
              >
                {DURATION_OPTIONS.map((duration) => (
                  <option key={duration} value={duration}>
                    {duration} minutes
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Appointment Time */}
          <div className="rounded-2xl border border-[#c8dbdd]/70 bg-white p-4 shadow-sm">
            <label className={labelCls}>
              <HiClock className="h-4 w-4 text-[#045458]" />
              Appointment Time
            </label>
            {!form.doctor_id || !form.appointment_date ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
                Select doctor and date to see available slots.
              </div>
            ) : availableTimeOptions.length === 0 &&
              doctorIsAvailableOnSelectedDay ? (
              <div className="rounded-2xl bg-red-50 p-3 text-xs sm:text-sm text-red-700">
                No available time slots for this date. Clinic hours are 10:00 AM
                - 6:00 PM.
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {availableTimeOptions.map((option) => {
                  const selected = form.appointment_time === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() =>
                        handleChange("appointment_time", option.value)
                      }
                      disabled={option.disabled || loadingAvailability}
                      className={`rounded-xl px-2 py-2 text-[11px] font-semibold transition ${
                        selected
                          ? "bg-[#045458] text-white shadow"
                          : option.disabled
                            ? "bg-slate-100 text-slate-400 line-through cursor-not-allowed"
                            : "bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            )}
            {loadingAvailability && (
              <p className="mt-2 text-xs text-[#045458]">
                Checking latest availability...
              </p>
            )}
            {fieldErrors.appointment_time && (
              <p className="mt-2 text-xs text-red-600">
                {fieldErrors.appointment_time}
              </p>
            )}
          </div>

          {/* Appointment Type */}
          <div className="rounded-2xl border border-[#c8dbdd]/70 bg-white p-4 shadow-sm">
            <label className={labelCls}>
              <HiOutlineHeart className="h-4 w-4 text-[#045458]" />
              Appointment Type
            </label>
            <select
              value={form.type}
              onChange={(e) => handleChange("type", e.target.value)}
              className={selectCls}
            >
              {APPOINTMENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {formatLabel(type)}
                </option>
              ))}
            </select>
          </div>

          {/* Reason / Notes */}
          <div className="rounded-2xl border border-[#c8dbdd]/70 bg-white p-4 shadow-sm">
            <label className={labelCls}>
              <HiSparkles className="h-4 w-4 text-[#045458]" />
              Reason for Appointment (Optional)
            </label>
            <textarea
              value={form.reason}
              onChange={(e) => handleChange("reason", e.target.value)}
              placeholder="Describe your concern or reason for visiting..."
              className={`${inputCls} min-h-[90px] resize-none`}
              maxLength={500}
            />
            <p className="mt-1 text-xs text-gray-400">
              {form.reason.length}/500
            </p>
          </div>

          {/* Error Message */}
          {saveError && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-3 sm:p-4">
              <div className="flex items-start gap-2 sm:gap-3">
                <span className="text-lg sm:text-xl shrink-0">❌</span>
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs sm:text-sm font-semibold text-red-900">
                    Booking Failed
                  </h4>
                  <p className="text-xs text-red-700 mt-1">{saveError}</p>
                </div>
              </div>
            </div>
          )}

          {/* Success Message */}
          {saveSuccess && (
            <div className="rounded-2xl border border-green-200 bg-green-50 p-3 sm:p-4">
              <div className="flex items-start gap-2 sm:gap-3">
                <span className="text-lg sm:text-xl shrink-0">✅</span>
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs sm:text-sm font-semibold text-green-900">
                    Success!
                  </h4>
                  <p className="text-xs text-green-700 mt-1">
                    Appointment requested successfully. Waiting for doctor
                    approval.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Status Notes */}
          <div className="rounded-2xl bg-blue-50 p-2.5 text-xs sm:text-sm text-blue-700">
            🏥 <strong>Clinic Hours:</strong> 10:00 AM - 6:00 PM
          </div>

          <div className="rounded-2xl bg-amber-50 p-2.5 text-xs sm:text-sm text-amber-700">
            💡 Your appointment will be <strong>Pending</strong> until a doctor
            or receptionist approves it.
          </div>
        </div>

        <div className="sticky bottom-0 border-t border-slate-100 bg-white/95 px-4 py-3 sm:px-6 sm:py-4 backdrop-blur">
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
            <button
              onClick={onClose}
              disabled={saving}
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={
                saving ||
                !!doctorsError ||
                !!(
                  loadingAvailability &&
                  form.doctor_id &&
                  form.appointment_date
                )
              }
              title={
                doctorsError
                  ? "Cannot book: doctor list failed to load"
                  : loadingDoctors
                    ? "Loading doctors..."
                    : ""
              }
              className="w-full rounded-xl bg-gradient-to-r from-[#045458] to-[#0a6b70] px-4 py-2.5 text-sm font-bold text-white transition hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              {saving ? "Booking..." : "Book Appointment"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
