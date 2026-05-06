"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { IoArrowForward } from "react-icons/io5";
import { FaClock, FaTooth } from "react-icons/fa";
import { markAppointmentInProgress } from "@/app/actions/appointments";
import { getClinicDateTime } from "@/lib/date/clinicTime";

const ACTIONABLE_STATUSES = [
  "pending",
  "confirmed",
  "re_scheduled",
  "scheduled",
];

interface NextAppointmentProps {
  appointment?: {
    id: string;
    display_id?: string;
    patient_name: string;
    patient_display_id?: string;
    appointment_type: string;
    time: string;
    status: string;
    appointment_date?: string;
    appointment_time?: string;
    duration_minutes?: number;
  };
  loading?: boolean;
}

function NextAppointmentSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-slate-200 bg-white p-4">
      <div className="h-5 w-32 rounded bg-slate-200" />
      <div className="mt-4 space-y-3">
        <div className="h-4 w-40 rounded bg-slate-200" />
        <div className="h-4 w-32 rounded bg-slate-200" />
        <div className="h-4 w-24 rounded bg-slate-200" />
      </div>
    </div>
  );
}

export default function NextAppointmentCard({
  appointment,
  loading = false,
}: NextAppointmentProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isRefreshing, startRefresh] = useTransition();
  const [isStarting, setIsStarting] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isRecordingTreatment, setIsRecordingTreatment] = useState(false);
  const [isCheckingTreatment, setIsCheckingTreatment] = useState(false);
  const [hasRecordedTreatment, setHasRecordedTreatment] = useState(false);
  const [showNoShowModal, setShowNoShowModal] = useState(false);
  const [showExtendModal, setShowExtendModal] = useState(false);
  const [extendMinutes, setExtendMinutes] = useState(0);
  const [extendError, setExtendError] = useState<string | null>(null);
  const [isExtending, setIsExtending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appointmentStatus, setAppointmentStatus] = useState(
    appointment?.status || "",
  );

  const revalidateHomeData = () => {
    const params = new URLSearchParams(searchParams?.toString() || "");
    params.set("refreshKey", Date.now().toString());
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
    startRefresh(() => {
      router.refresh();
    });
  };

  useEffect(() => {
    setAppointmentStatus(appointment?.status || "");
    setIsRecordingTreatment(false);
    setExtendMinutes(0);
    setExtendError(null);
    setShowExtendModal(false);
    setError(null);
    setShowNoShowModal(false);
  }, [appointment?.id, appointment?.status]);

  useEffect(() => {
    if (!appointment?.id) {
      setHasRecordedTreatment(false);
      return;
    }

    let isCancelled = false;

    const checkExistingTreatment = async () => {
      setIsCheckingTreatment(true);

      try {
        const response = await fetch(
          `/api/treatments?appointment_id=${encodeURIComponent(appointment.id)}`,
        );
        const data = await response.json();

        if (!isCancelled && response.ok) {
          setHasRecordedTreatment(Boolean(data.hasTreatment));
        }
      } catch {
        if (!isCancelled) {
          setHasRecordedTreatment(false);
        }
      } finally {
        if (!isCancelled) {
          setIsCheckingTreatment(false);
        }
      }
    };

    checkExistingTreatment();

    return () => {
      isCancelled = true;
    };
  }, [appointment?.id]);

  const formatAppointmentType = (type?: string) => {
    if (!type) return "\u2014";
    return type
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  const getAppointmentWindowState = () => {
    if (!appointment?.appointment_date || !appointment?.appointment_time) {
      return {
        hasDetails: false,
        withinWindow: false,
        appointmentDateTime: null,
        windowStart: null,
        now: new Date(),
      };
    }

    const appointmentDateTime = getClinicDateTime(
      appointment.appointment_date,
      appointment.appointment_time,
    );
    const now = new Date();

    // Calculate window: starts 15 mins before schedule and stays open after.

    if (!appointmentDateTime) {
      return {
        hasDetails: false,
        withinWindow: false,
        appointmentDateTime: null,
        windowStart: null,
        now,
      };
    }

    const windowStart = new Date(appointmentDateTime.getTime() - 15 * 60000);

    return {
      hasDetails: true,
      withinWindow: now >= windowStart,
      appointmentDateTime,
      windowStart,
      now,
    };
  };

  // Calculate if In Progress button should be enabled (from 15 mins before schedule onward)
  const isButtonEnabled = () => {
    const isActionableStatus = ACTIONABLE_STATUSES.includes(appointmentStatus);

    if (!isActionableStatus) {
      return false;
    }

    return getAppointmentWindowState().withinWindow;
  };

  const getDisabledTooltip = () => {
    const windowState = getAppointmentWindowState();

    if (!windowState.hasDetails) {
      return "Missing appointment details";
    }

    if (!ACTIONABLE_STATUSES.includes(appointmentStatus)) {
      return `Cannot start appointment with status: ${appointmentStatus}`;
    }

    const minutesBeforeWindow =
      (windowState.windowStart!.getTime() - windowState.now.getTime()) / 60000;

    if (minutesBeforeWindow > 0) {
      return `Appointment window opens in ${Math.ceil(minutesBeforeWindow)} minutes`;
    }

    return "Button should be enabled";
  };

  const handleStartAppointment = async () => {
    if (!appointment?.id || !isButtonEnabled()) return;

    setIsStarting(true);
    setError(null);

    const result = await markAppointmentInProgress(appointment.id);

    if (result.error) {
      setError(result.error);
      setIsStarting(false);
      return;
    }

    setIsStarting(false);
    // Update local status state
    setAppointmentStatus("in_progress");
    // Refresh server component data to update appointments table
    revalidateHomeData();
  };

  const updateAppointmentStatus = async (nextStatus: string) => {
    if (!appointment?.id) {
      return { ok: false };
    }

    setIsUpdatingStatus(true);
    setError(null);

    try {
      const response = await fetch("/api/appointments/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appointment_id: appointment.id,
          status: nextStatus,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Failed to update appointment status.");
        setIsUpdatingStatus(false);
        return { ok: false };
      }

      setAppointmentStatus(nextStatus);
      setIsUpdatingStatus(false);
      revalidateHomeData();
      return { ok: true };
    } catch {
      setError("Failed to update appointment status.");
      setIsUpdatingStatus(false);
      return { ok: false };
    }
  };

  const handleMarkNoShow = () => {
    if (!appointment?.id) return;
    setShowNoShowModal(true);
  };

  const handleConfirmNoShow = async () => {
    if (!appointment?.id) return;

    const result = await updateAppointmentStatus("no_show");
    if (result.ok) {
      setShowNoShowModal(false);
      toast.success("Appointment marked as No Show.");
    } else {
      toast.error(error || "Failed to mark appointment as No Show.");
    }
  };

  const handleRecordTreatment = async () => {
    if (!appointment?.id || hasRecordedTreatment || isRecordingTreatment)
      return;

    setIsRecordingTreatment(true);

    if (appointmentStatus !== "in_progress") {
      const result = await updateAppointmentStatus("in_progress");
      if (!result.ok) {
        setIsRecordingTreatment(false);
        return;
      }
    }

    router.push(
      `/doctor/appointment?appointmentId=${appointment.id}&openTreatment=1`,
    );
  };

  const handleExtendAppointment = async () => {
    if (!appointment?.id) return;

    const normalizedMinutes = Number(extendMinutes);
    if (!Number.isFinite(normalizedMinutes) || normalizedMinutes <= 0) {
      setExtendError("Extension must be a valid positive number.");
      return;
    }

    const nextDurationMinutes =
      Number(appointment.duration_minutes || 0) + normalizedMinutes;

    setIsExtending(true);
    setExtendError(null);

    const response = await fetch("/api/appointments/extend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        appointment_id: appointment.id,
        duration_minutes: nextDurationMinutes,
        source: "doctor_home_next_appointment",
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      setExtendError(data.error || "Failed to extend appointment.");
      setIsExtending(false);
      return;
    }

    const movedCount = Array.isArray(data.rescheduled)
      ? data.rescheduled.length
      : 0;
    toast.success(
      movedCount > 0
        ? `Appointment extended. ${movedCount} appointment(s) moved.`
        : "Appointment extended.",
    );
    setShowExtendModal(false);
    setIsExtending(false);
    revalidateHomeData();
  };

  const handleViewAppointment = () => {
    if (!appointment?.id) return;
    router.push(`/doctor/appointment?appointmentId=${appointment.id}`);
  };

  if (loading) {
    return <NextAppointmentSkeleton />;
  }

  if (!appointment) {
    return (
      <div className="bg-linear-to-br from-emerald-50 to-emerald-100 border-2 border-emerald-300 rounded-lg p-8 h-full min-h-60 flex items-center justify-center">
        <p className="text-emerald-700 text-center font-medium text-base">
          No upcoming appointments
        </p>
      </div>
    );
  }

  const isActionableStatus = ACTIONABLE_STATUSES.includes(appointmentStatus);
  const appointmentWindowState = getAppointmentWindowState();
  const showNearingNoShowAction = isButtonEnabled();
  const showConfirmedPastStartNoShowAction =
    appointmentStatus === "confirmed" &&
    appointmentWindowState.hasDetails &&
    !!appointmentWindowState.appointmentDateTime &&
    appointmentWindowState.now >= appointmentWindowState.appointmentDateTime;
  const canRecordWhileInProgress = appointmentStatus === "in_progress";
  const showRecordTreatmentAction = canRecordWhileInProgress;

  return (
    <>
      <div className="bg-linear-to-br from-emerald-500 to-emerald-600 rounded-lg p-6 text-white shadow-lg h-full min-h-60 flex flex-col justify-between relative overflow-hidden">
        {/* Background Tooth Icon */}
        <div className="absolute top-6 right-8 text-emerald-200 text-7xl opacity-20">
          <FaTooth />
        </div>

        {/* Content */}
        <div className="relative z-10">
          <p className="text-emerald-100 text-xs font-semibold uppercase tracking-wide mb-1">
            Up Next
          </p>
          <div className="flex items-baseline gap-2 mb-3">
            <h3 className="text-lg font-bold line-clamp-2">
              {appointment.patient_name}
            </h3>
            {appointment.patient_display_id && (
              <span className="text-emerald-100 text-xs bg-emerald-400/30 px-2 py-0.5 rounded">
                {appointment.patient_display_id}
              </span>
            )}
          </div>
          {appointment.display_id && (
            <p
              onClick={handleViewAppointment}
              className="text-emerald-100 text-sm mb-3 cursor-pointer hover:text-white hover:underline transition-colors"
            >
              {appointment.display_id}
            </p>
          )}
        </div>

        <div className="space-y-2 mb-4 relative z-10">
          <div className="flex items-center gap-2">
            <FaClock className="text-emerald-100 text-sm" />
            <span className="text-emerald-50 text-sm">{appointment.time}</span>
          </div>
          <div className="flex items-center gap-2">
            <FaTooth className="text-emerald-100 text-sm" />
            <span className="text-emerald-50 text-sm line-clamp-1">
              {formatAppointmentType(appointment.appointment_type)}
            </span>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-4 p-2 bg-red-100/20 border border-red-200 rounded text-red-100 text-xs relative z-10">
            {error}
          </div>
        )}

        {/* Actions */}
        {showRecordTreatmentAction ? (
          <div className="space-y-2 relative z-10">
            <button
              onClick={handleRecordTreatment}
              disabled={
                isRecordingTreatment ||
                isUpdatingStatus ||
                isCheckingTreatment ||
                hasRecordedTreatment ||
                isRefreshing
              }
              className={`px-3 py-2 rounded text-sm font-semibold flex items-center gap-1 group w-full justify-center transition-colors ${
                isRecordingTreatment ||
                isUpdatingStatus ||
                isCheckingTreatment ||
                hasRecordedTreatment ||
                isRefreshing
                  ? "bg-gray-300 text-gray-600 cursor-not-allowed opacity-60"
                  : "bg-white text-emerald-600 hover:bg-emerald-50"
              }`}
            >
              {isUpdatingStatus
                ? "Updating..."
                : isRecordingTreatment
                  ? "Opening..."
                  : isCheckingTreatment
                    ? "Checking..."
                    : "Record Treatment"}
              <IoArrowForward className="text-xs group-hover:translate-x-0.5 transition-transform" />
            </button>

            <button
              type="button"
              onClick={() => {
                setExtendError(null);
                setShowExtendModal(true);
              }}
              disabled={isExtending || isRefreshing}
              className={`px-3 py-2 rounded text-sm font-semibold w-full border transition-colors ${
                isExtending || isRefreshing
                  ? "bg-gray-300 text-gray-600 cursor-not-allowed opacity-60"
                  : "border-emerald-100 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
              }`}
            >
              {isExtending ? "Extending..." : "Extend Appointment"}
            </button>

            {hasRecordedTreatment && (
              <p className="text-xs text-emerald-100/95 rounded border border-emerald-200/30 bg-emerald-700/25 px-2.5 py-1.5">
                Treatment already recorded for this appointment.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-2 relative z-10">
            <button
              onClick={handleStartAppointment}
              disabled={!isButtonEnabled() || isStarting || isRefreshing}
              title={
                !isButtonEnabled()
                  ? getDisabledTooltip()
                  : "Mark appointment as in progress"
              }
              className={`px-3 py-2 rounded text-sm font-semibold flex items-center gap-1 group w-full justify-center transition-colors ${
                isButtonEnabled()
                  ? "bg-white text-emerald-600 hover:bg-emerald-50"
                  : "bg-gray-300 text-gray-600 cursor-not-allowed opacity-60"
              }`}
            >
              {isStarting
                ? "Starting..."
                : isRefreshing
                  ? "Refreshing..."
                  : "Set In Progress"}
              <IoArrowForward className="text-xs group-hover:translate-x-0.5 transition-transform" />
            </button>

            {(showNearingNoShowAction ||
              showConfirmedPastStartNoShowAction) && (
              <button
                onClick={handleMarkNoShow}
                disabled={isUpdatingStatus || isStarting || isRefreshing}
                className="px-3 py-2 rounded text-sm font-semibold w-full border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 transition-colors disabled:bg-gray-300 disabled:text-gray-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Mark as No Show
              </button>
            )}
          </div>
        )}

        {isRefreshing && (
          <div className="absolute inset-0 z-20 bg-emerald-900/20 backdrop-blur-[1px] flex items-center justify-center">
            <div className="rounded-lg bg-white/95 text-emerald-700 text-xs font-semibold px-3 py-2 shadow">
              Refreshing next appointment...
            </div>
          </div>
        )}
      </div>

      {showNoShowModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
          onClick={() => {
            if (!isUpdatingStatus) {
              setShowNoShowModal(false);
            }
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="border-b border-gray-100 px-5 py-4">
              <h3 className="text-base font-bold text-gray-900">
                Mark As No Show
              </h3>
              <p className="mt-1 text-sm text-gray-600">
                Mark this appointment as No Show? This means the patient did not
                attend.
              </p>
            </div>

            <div className="flex justify-end gap-2 px-5 py-4">
              <button
                type="button"
                onClick={() => setShowNoShowModal(false)}
                disabled={isUpdatingStatus}
                className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmNoShow}
                disabled={isUpdatingStatus}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isUpdatingStatus ? "Updating..." : "Confirm No Show"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showExtendModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
          onClick={() => {
            if (!isExtending) {
              setShowExtendModal(false);
              setExtendError(null);
            }
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="border-b border-gray-100 px-5 py-4">
              <h3 className="text-base font-bold text-gray-900">
                Extend Appointment
              </h3>
              <p className="mt-1 text-sm text-gray-600">
                This will move later appointments to the next available slot.
              </p>
            </div>

            <div className="px-5 py-4">
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-gray-600">
                Extend By (minutes)
              </label>
              <input
                type="number"
                min={5}
                step="5"
                value={Number.isFinite(extendMinutes) ? extendMinutes : ""}
                onChange={(event) => setExtendMinutes(Number(event.target.value))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-300"
                disabled={isExtending}
              />
              {extendError && (
                <p className="mt-2 text-xs text-red-600">{extendError}</p>
              )}
            </div>

            <div className="flex justify-end gap-2 px-5 py-4">
              <button
                type="button"
                onClick={() => {
                  if (!isExtending) {
                    setShowExtendModal(false);
                    setExtendError(null);
                  }
                }}
                disabled={isExtending}
                className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExtendAppointment}
                disabled={isExtending}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isExtending ? "Extending..." : "Confirm Extend"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
