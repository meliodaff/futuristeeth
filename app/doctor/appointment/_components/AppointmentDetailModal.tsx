"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AppointmentView,
  BLANK_FORM,
  DB_STATUS_VALUES,
  formatLabel,
  getStatusStyle,
  NewAppointmentForm,
} from "../types";
import { createAppointment } from "@/app/actions/appointments";
import { supabase } from "@/lib/supabase/client";
import toast from "react-hot-toast";
import AddAppointmentModal from "./AddAppointmentModal";
import RescheduleAppointmentModal from "./RescheduleAppointmentModal";
import TreatmentRecordModal from "./TreatmentRecordModal";

type PrescriptionFormState = {
  medicationName: string;
  dosage: string;
  frequency: string;
  duration: string;
  quantity: string;
  instructions: string;
  notes: string;
  status: "active" | "completed" | "cancelled";
};

const BLANK_PRESCRIPTION_FORM: PrescriptionFormState = {
  medicationName: "",
  dosage: "",
  frequency: "",
  duration: "",
  quantity: "",
  instructions: "",
  notes: "",
  status: "active",
};

const PRESCRIPTION_PLACEHOLDER_MODE = false;
const PRESCRIPTION_PLACEHOLDER_TOAST =
  "Prescription creation from treatment flow is currently unavailable.";

type Props = {
  appointment: AppointmentView;
  autoOpenTreatment?: boolean;
  onAutoOpenTreatmentHandled?: () => void;
  onClose: () => void;
  onStatusUpdated: (status: string) => void;
  onRescheduled: (updated: {
    time: string;
    duration: string;
    durationMinutes: number;
    type: string;
    typeLabel: string;
    status: string;
    statusLabel: string;
    rescheduledBy?: string;
    rescheduledAt?: string;
  }) => void;
  onExtended: (updated: {
    durationMinutes: number;
    duration: string;
    rescheduledCount: number;
  }) => void;
};

export default function AppointmentDetailModal({
  appointment,
  autoOpenTreatment = false,
  onAutoOpenTreatmentHandled,
  onClose,
  onStatusUpdated,
  onRescheduled,
  onExtended,
}: Props) {
  const isLikelyUuid = (value: string) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value.trim(),
    );

  const sanitizeCancelledBy = (value: string | null | undefined) => {
    const normalized = String(value || "").trim();
    if (!normalized) return null;
    return isLikelyUuid(normalized) ? "User" : normalized;
  };

  const router = useRouter();
  const [showTreatmentModal, setShowTreatmentModal] = useState(false);
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [showExtendModal, setShowExtendModal] = useState(false);
  const [showPrescriptionModal, setShowPrescriptionModal] = useState(false);
  const [showFollowUpModal, setShowFollowUpModal] = useState(false);
  const [showCancelReasonModal, setShowCancelReasonModal] = useState(false);
  const [cancelReasonInput, setCancelReasonInput] = useState("");
  const [cancelReasonError, setCancelReasonError] = useState<string | null>(
    null,
  );
  const [extendMinutes, setExtendMinutes] = useState(0);
  const [extendError, setExtendError] = useState<string | null>(null);
  const [isExtending, setIsExtending] = useState(false);
  const [isCheckingTreatment, setIsCheckingTreatment] = useState(false);
  const [hasRecordedTreatment, setHasRecordedTreatment] = useState(false);
  const [isLoadingDoctorNote, setIsLoadingDoctorNote] = useState(false);
  const [doctorNoteText, setDoctorNoteText] = useState<string | null>(null);
  const [currentStatus, setCurrentStatus] = useState(appointment.status);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [prescriptionForm, setPrescriptionForm] =
    useState<PrescriptionFormState>(BLANK_PRESCRIPTION_FORM);
  const [prescriptionFieldErrors, setPrescriptionFieldErrors] = useState({
    medicationName: false,
    dosage: false,
    frequency: false,
    duration: false,
    quantity: false,
    instructions: false,
  });
  const [prescriptionError, setPrescriptionError] = useState<string | null>(
    null,
  );
  const [isSavingPrescription, setIsSavingPrescription] = useState(false);
  const [followUpForm, setFollowUpForm] = useState<NewAppointmentForm>(() => ({
    ...BLANK_FORM,
    patient_id: appointment.patient_id,
    doctor_id: appointment.doctor_id,
    duration_minutes: appointment.durationMinutes || BLANK_FORM.duration_minutes,
    type: appointment.type || BLANK_FORM.type,
    reason: appointment.type
      ? `Follow-up for ${formatLabel(appointment.type)}`
      : BLANK_FORM.reason,
  }));
  const [isSavingFollowUp, setIsSavingFollowUp] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);
  const [followUpSuccess, setFollowUpSuccess] = useState(false);
  const [showPostTreatmentPOSModal, setShowPostTreatmentPOSModal] =
    useState(false);
  const [cancelledByDisplay, setCancelledByDisplay] = useState<string | null>(
    sanitizeCancelledBy(appointment.cancelledBy),
  );
  const [cancelledAtDisplay, setCancelledAtDisplay] = useState<string | null>(
    appointment.cancelledAt || null,
  );
  const [cancellationReasonDisplay, setCancellationReasonDisplay] = useState<
    string | null
  >(appointment.cancellationReason || null);

  const statusStyle = getStatusStyle(currentStatus);
  const appointmentDateInput = appointment.appointmentDate;
  const appointmentTimeInput = String(appointment.appointmentTime || "").slice(
    0,
    5,
  );
  const appointmentTimestamp = new Date(
    `${appointmentDateInput}T${appointmentTimeInput}`,
  ).getTime();
  const isFutureAppointment =
    Number.isFinite(appointmentTimestamp) && appointmentTimestamp > Date.now();
  const isPastAppointment =
    Number.isFinite(appointmentTimestamp) && appointmentTimestamp < Date.now();
  const isPastConfirmedAppointment =
    isPastAppointment &&
    String(currentStatus || "").toLowerCase() === "confirmed";
  const canRecordTreatment =
    currentStatus === "in_progress" || currentStatus === "completed";
  const canRescheduleAppointment =
    currentStatus !== "completed" && !isPastAppointment;
  const canOpenTreatmentModal =
    canRecordTreatment && !isCheckingTreatment && !hasRecordedTreatment;
  const canExtendAppointment = currentStatus === "in_progress";

  useEffect(() => {
    setExtendMinutes(0);
  }, [appointment.durationMinutes]);

  useEffect(() => {
    let isCancelled = false;

    const checkExistingTreatment = async () => {
      setIsCheckingTreatment(true);

      try {
        const response = await fetch(
          `/api/treatments?appointment_id=${encodeURIComponent(appointment.appointment_id)}`,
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
  }, [appointment.appointment_id]);

  useEffect(() => {
    let isCancelled = false;

    const loadDoctorNote = async () => {
      setIsLoadingDoctorNote(true);

      const { data, error } = await supabase
        .from("doctor_notes")
        .select("note_text")
        .eq("appointment_id", appointment.appointment_id)
        .eq("doctor_id", appointment.doctor_id)
        .limit(1);

      if (isCancelled) return;

      if (error) {
        setDoctorNoteText(null);
        setIsLoadingDoctorNote(false);
        return;
      }

      const noteText = String(data?.[0]?.note_text || "").trim();
      setDoctorNoteText(noteText || null);
      setIsLoadingDoctorNote(false);
    };

    loadDoctorNote();

    return () => {
      isCancelled = true;
    };
  }, [appointment.appointment_id, appointment.doctor_id]);

  useEffect(() => {
    if (!autoOpenTreatment || isCheckingTreatment) return;

    if (canOpenTreatmentModal) {
      setShowTreatmentModal(true);
    }

    onAutoOpenTreatmentHandled?.();
  }, [
    autoOpenTreatment,
    canOpenTreatmentModal,
    isCheckingTreatment,
    onAutoOpenTreatmentHandled,
  ]);

  useEffect(() => {
    setFollowUpForm((prev) => ({
      ...prev,
      patient_id: appointment.patient_id,
      doctor_id: appointment.doctor_id,
      duration_minutes:
        appointment.durationMinutes || BLANK_FORM.duration_minutes,
      type: appointment.type || BLANK_FORM.type,
      reason: appointment.type
        ? `Follow-up for ${formatLabel(appointment.type)}`
        : prev.reason,
    }));
  }, [
    appointment.patient_id,
    appointment.doctor_id,
    appointment.durationMinutes,
    appointment.type,
  ]);

  const typeDisplay =
    appointment.typeLabel || formatLabel(appointment.type) || "-";
  const isWalkIn = String(appointment.type || "").toLowerCase() === "walk_in";
  const appointmentIdDisplay = isWalkIn
    ? `WALK-IN • ${appointment.display_id || appointment.appointment_id}`
    : appointment.display_id || appointment.appointment_id;
  const statusDisplay =
    getStatusStyle(currentStatus).label || formatLabel(currentStatus) || "-";
  const rows = [
    { label: "Appointment ID", value: appointmentIdDisplay || "-" },
    { label: "Doctor", value: appointment.doctor || "-" },
    ...(currentStatus === "cancelled"
      ? [
          {
            label: "Cancelled By",
            value: cancelledByDisplay || "-",
          },
          {
            label: "Cancelled At",
            value: cancelledAtDisplay || "-",
          },
        ]
      : []),
    ...(currentStatus === "re_scheduled"
      ? [
          {
            label: "Rescheduled By",
            value: appointment.rescheduledBy || "-",
          },
          {
            label: "Rescheduled At",
            value: appointment.rescheduledAt
              ? new Date(appointment.rescheduledAt).toLocaleString("en-US", {
                  weekday: "short",
                  month: "long",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })
              : "-",
          },
          {
            label: "Reschedule Reason",
            value: appointment.rescheduleReason || "-",
          },
        ]
      : [{ label: "Booked By", value: appointment.receptionist || "-" }]),
    {
      label: "Date & Time",
      value: new Date(appointment.time).toLocaleString("en-US", {
        weekday: "short",
        month: "long",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }),
    },
    { label: "Duration", value: appointment.duration || "-" },
    { label: "Type", value: typeDisplay },
  ];

  const handleStatusUpdate = async (
    nextStatus: (typeof DB_STATUS_VALUES)[number],
    cancellationReason?: string,
  ) => {
    const normalizedNextStatus = nextStatus.toLowerCase();
    if (normalizedNextStatus === currentStatus) return;

    if (normalizedNextStatus === "cancelled") {
      const normalizedReason = String(cancellationReason || "").trim();
      if (!normalizedReason) {
        setShowCancelReasonModal(true);
        setCancelReasonError("Cancellation reason is required.");
        return;
      }
    }

    setIsUpdatingStatus(true);
    setStatusError(null);

    const response = await fetch("/api/appointments/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        appointment_id: appointment.appointment_id,
        status: normalizedNextStatus,
        source: "doctor_appointment_page",
        ...(normalizedNextStatus === "cancelled"
          ? {
              cancellation_reason: String(cancellationReason || "").trim(),
            }
          : {}),
      }),
    });

    if (!response.ok) {
      const data = await response.json();
      setStatusError(data.error || "Failed to update appointment status.");
      setIsUpdatingStatus(false);
      return;
    }

    setCurrentStatus(normalizedNextStatus);
    onStatusUpdated(normalizedNextStatus);
    if (normalizedNextStatus === "cancelled") {
      const normalizedReason = String(cancellationReason || "").trim();
      setCancelledByDisplay("You");
      setCancelledAtDisplay(new Date().toLocaleString());
      setCancellationReasonDisplay(normalizedReason || null);
      setShowCancelReasonModal(false);
      setCancelReasonInput("");
      setCancelReasonError(null);
    }
    setIsUpdatingStatus(false);
  };

  const handleConfirmCancelledStatus = () => {
    const normalizedReason = cancelReasonInput.trim();
    if (!normalizedReason) {
      setCancelReasonError("Cancellation reason is required.");
      return;
    }

    handleStatusUpdate("cancelled", normalizedReason);
  };

  const handleExtendAppointment = async () => {
    const normalizedMinutes = Number(extendMinutes);
    if (!Number.isFinite(normalizedMinutes) || normalizedMinutes <= 0) {
      setExtendError("Extension must be a valid positive number.");
      return;
    }

    const nextDurationMinutes =
      Number(appointment.durationMinutes || 0) + normalizedMinutes;

    setExtendError(null);
    setIsExtending(true);

    const response = await fetch("/api/appointments/extend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        appointment_id: appointment.appointment_id,
        duration_minutes: nextDurationMinutes,
        source: "doctor_appointment_page",
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      setExtendError(data.error || "Failed to extend appointment.");
      setIsExtending(false);
      return;
    }

    const rescheduledCount = Array.isArray(data.rescheduled)
      ? data.rescheduled.length
      : 0;

    onExtended({
      durationMinutes: nextDurationMinutes,
      duration: `${nextDurationMinutes} min`,
      rescheduledCount,
    });
    setShowExtendModal(false);
    setIsExtending(false);
  };

  const handleProceedToPOS = () => {
    setShowPostTreatmentPOSModal(false);

    const params = new URLSearchParams({
      appointmentId: appointment.appointment_id,
      patientId: appointment.patient_id,
      customerMode: "registered",
    });

    router.push(`/doctor/billing/pos?${params.toString()}`);
    onClose();
  };

  const handleSkipPOS = () => {
    setShowPostTreatmentPOSModal(false);
  };

  const closePrescriptionModal = () => {
    if (isSavingPrescription) return;
    setShowPrescriptionModal(false);
  };

  const proceedWithoutPrescription = () => {
    setPrescriptionForm(BLANK_PRESCRIPTION_FORM);
    setPrescriptionFieldErrors({
      medicationName: false,
      dosage: false,
      frequency: false,
      duration: false,
      quantity: false,
      instructions: false,
    });
    setPrescriptionError(null);
    setShowPrescriptionModal(false);
    setShowPostTreatmentPOSModal(true);
  };

  const handlePrescriptionFieldChange = (
    field: keyof PrescriptionFormState,
    value: string,
  ) => {
    setPrescriptionForm((prev) => ({ ...prev, [field]: value }));

    if (
      (field === "medicationName" ||
        field === "dosage" ||
        field === "frequency" ||
        field === "duration" ||
        field === "quantity" ||
        field === "instructions") &&
      prescriptionFieldErrors[field]
    ) {
      setPrescriptionFieldErrors((prev) => ({ ...prev, [field]: false }));
    }
  };

  const savePrescription = async () => {
    if (PRESCRIPTION_PLACEHOLDER_MODE) {
      toast(PRESCRIPTION_PLACEHOLDER_TOAST);
      setShowPrescriptionModal(false);
      setShowPostTreatmentPOSModal(true);
      return;
    }

    const medicationName = prescriptionForm.medicationName.trim();
    const dosage = prescriptionForm.dosage.trim();
    const frequency = prescriptionForm.frequency.trim();
    const duration = prescriptionForm.duration.trim();
    const instructions = prescriptionForm.instructions.trim();
    const quantity = Number(prescriptionForm.quantity.trim());

    const nextFieldErrors = {
      medicationName: !medicationName,
      dosage: !dosage,
      frequency: !frequency,
      duration: !duration,
      quantity: !prescriptionForm.quantity.trim(),
      instructions: !instructions,
    };

    if (
      nextFieldErrors.medicationName ||
      nextFieldErrors.dosage ||
      nextFieldErrors.frequency ||
      nextFieldErrors.duration ||
      nextFieldErrors.quantity ||
      nextFieldErrors.instructions
    ) {
      setPrescriptionFieldErrors(nextFieldErrors);
      setPrescriptionError(
        "Medication, dosage, frequency, duration, quantity, and instructions are required.",
      );
      return;
    }

    setPrescriptionFieldErrors({
      medicationName: false,
      dosage: false,
      frequency: false,
      duration: false,
      quantity: false,
      instructions: false,
    });

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setPrescriptionError(
        "Quantity must be a valid number greater than zero.",
      );
      setPrescriptionFieldErrors((prev) => ({ ...prev, quantity: true }));
      return;
    }

    setIsSavingPrescription(true);
    setPrescriptionError(null);

    try {
      const response = await fetch("/api/doctor/prescriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: appointment.patient_id,
          appointmentId: appointment.appointment_id,
          medicationName,
          dosage,
          frequency,
          duration,
          quantity,
          instructions,
          notes: prescriptionForm.notes.trim() || null,
          status: prescriptionForm.status,
        }),
      });

      const result = (await response.json()) as {
        success?: boolean;
        error?: string;
      };

      if (!response.ok || !result.success) {
        const message = result.error || "Failed to save prescription.";
        setPrescriptionError(message);
        toast.error(message);
        setIsSavingPrescription(false);
        return;
      }

      toast.success("Prescription saved successfully.");

      setPrescriptionForm(BLANK_PRESCRIPTION_FORM);
      setShowPrescriptionModal(false);
      setShowPostTreatmentPOSModal(true);
      setIsSavingPrescription(false);
    } catch {
      const message = "Network error while saving prescription.";
      setPrescriptionError(message);
      toast.error(message);
      setIsSavingPrescription(false);
    }
  };

  const openFollowUpModal = () => {
    setFollowUpError(null);
    setFollowUpSuccess(false);
    setFollowUpForm({
      ...BLANK_FORM,
      patient_id: appointment.patient_id,
      doctor_id: appointment.doctor_id,
      duration_minutes:
        appointment.durationMinutes || BLANK_FORM.duration_minutes,
      type: appointment.type || BLANK_FORM.type,
      reason: appointment.type
        ? `Follow-up for ${formatLabel(appointment.type)}`
        : BLANK_FORM.reason,
    });
    setShowFollowUpModal(true);
  };

  const handleFollowUpChange = (
    field: keyof NewAppointmentForm,
    value: string | number,
  ) => {
    setFollowUpForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSaveFollowUp = async () => {
    if (!followUpForm.patient_id.trim()) {
      setFollowUpError("Patient is required.");
      return;
    }
    if (!followUpForm.doctor_id.trim()) {
      setFollowUpError("Doctor is required.");
      return;
    }
    if (!followUpForm.appointment_date) {
      setFollowUpError("Date is required.");
      return;
    }
    if (!followUpForm.appointment_time) {
      setFollowUpError("Time is required.");
      return;
    }

    setIsSavingFollowUp(true);
    setFollowUpError(null);

    const result = await createAppointment({
      patient_id: followUpForm.patient_id,
      doctor_id: followUpForm.doctor_id,
      appointment_date: followUpForm.appointment_date,
      appointment_time: followUpForm.appointment_time,
      duration_minutes: Number(followUpForm.duration_minutes),
      type: followUpForm.type,
      reason: followUpForm.reason.trim() || null,
      receptionist_notes: followUpForm.receptionist_notes.trim() || null,
      source: "doctor_follow_up",
    });

    if (result.error) {
      setFollowUpError(result.error);
      setIsSavingFollowUp(false);
      return;
    }

    setFollowUpSuccess(true);
    setIsSavingFollowUp(false);
    router.refresh();
    setTimeout(() => {
      setShowFollowUpModal(false);
      setFollowUpSuccess(false);
    }, 1200);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="border-b border-gray-100 bg-white px-6 py-4">
          <h3 className="text-base font-bold tracking-wide text-gray-900">
            Appointment Details
          </h3>
          <p className="mt-0.5 text-sm font-medium text-gray-600">
            {appointment.patient}
          </p>
        </div>

        <div className="max-h-[60vh] space-y-3 overflow-y-auto px-6 py-4">
          {rows.map(({ label, value }) => (
            <div
              key={label}
              className="flex items-start justify-between gap-4 text-sm"
            >
              <span className="shrink-0 font-bold text-gray-900">{label}</span>
              <span className="text-right font-semibold text-gray-900">
                {value}
              </span>
            </div>
          ))}

          <div className="flex items-center justify-between text-sm">
            <span className="font-bold text-gray-900">Status</span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${statusStyle.bg} ${statusStyle.text}`}
            >
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: statusStyle.event }}
              />
              {statusDisplay}
            </span>
          </div>

          <div className="border-t border-gray-100" />

          <div>
            {currentStatus === "cancelled" && (
              <div className="mb-3">
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-700">
                  Cancellation Reason
                </p>
                <p className="text-sm leading-relaxed text-gray-700">
                  {cancellationReasonDisplay ||
                    "No cancellation reason provided."}
                </p>
              </div>
            )}

            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-600">
              Update Status
            </p>
            <div className="flex flex-wrap gap-2">
              {DB_STATUS_VALUES.map((status) => {
                const normalizedStatus = status.toLowerCase();
                const style = getStatusStyle(normalizedStatus);
                const active = normalizedStatus === currentStatus;
                const disabledForCompleted =
                  String(currentStatus || "").toLowerCase() === "completed";
                const disabledForFuture =
                  isFutureAppointment &&
                  normalizedStatus !== "cancelled" &&
                  normalizedStatus !== "confirmed";
                const disabledForPastConfirmed =
                  isPastConfirmedAppointment &&
                  !["completed", "no_show", "cancelled"].includes(
                    normalizedStatus,
                  );

                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => {
                      if (normalizedStatus === "cancelled") {
                        setShowCancelReasonModal(true);
                        setCancelReasonInput("");
                        setCancelReasonError(null);
                        return;
                      }

                      handleStatusUpdate(status);
                    }}
                    disabled={
                      isUpdatingStatus ||
                      active ||
                      disabledForCompleted ||
                      disabledForFuture ||
                      disabledForPastConfirmed
                    }
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-all ${
                      active
                        ? `${style.bg} ${style.text} border-transparent ring-2 shadow-sm ${style.ring}`
                        : "border-gray-200 bg-white text-gray-500 shadow-sm hover:border-gray-300 hover:text-gray-700 hover:shadow"
                    } disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none`}
                  >
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        active ? style.dot : "bg-gray-300"
                      }`}
                    />
                    {style.label}
                  </button>
                );
              })}
            </div>

            {statusError && (
              <div className="mt-3 rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs text-red-600">
                {statusError}
              </div>
            )}

            {isFutureAppointment && !isPastConfirmedAppointment && (
              <div className="mt-3 rounded-lg border border-amber-100 bg-amber-50 px-3 py-2.5 text-xs text-amber-700">
                For future appointments, you can select Confirmed or Cancelled
                status.
              </div>
            )}

            {isPastConfirmedAppointment && (
              <div className="mt-3 rounded-lg border border-amber-100 bg-amber-50 px-3 py-2.5 text-xs text-amber-700">
                This confirmed appointment is already in the past. You can only
                change it to Completed, No Show, or Cancelled.
              </div>
            )}
          </div>

          {appointment.notes ? (
            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-600">
                Notes
              </p>
              <p className="text-sm leading-relaxed text-gray-700">
                {appointment.notes}
              </p>
            </div>
          ) : (
            <p className="text-xs italic text-gray-400">
              No notes for this appointment.
            </p>
          )}

          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-600">
              Clinical Note
            </p>
            {isLoadingDoctorNote ? (
              <p className="text-sm text-gray-500">Loading clinical note...</p>
            ) : doctorNoteText ? (
              <p className="text-sm leading-relaxed text-gray-700 whitespace-pre-wrap">
                {doctorNoteText}
              </p>
            ) : (
              <p className="text-xs italic text-gray-400">
                No clinical note recorded yet.
              </p>
            )}
          </div>

          {currentStatus !== "completed" && (
            <button
              type="button"
              onClick={() => {
                if (canRescheduleAppointment) {
                  setShowRescheduleModal(true);
                }
              }}
              disabled={!canRescheduleAppointment}
              className={`w-full rounded-lg border px-4 py-2.5 text-sm font-semibold transition-colors ${
                canRescheduleAppointment
                  ? "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  : "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
              }`}
            >
              Reschedule Appointment
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (canExtendAppointment) {
                setShowExtendModal(true);
                setExtendError(null);
              }
            }}
            disabled={!canExtendAppointment}
            className={`w-full rounded-lg border px-4 py-2.5 text-sm font-semibold transition-colors ${
              canExtendAppointment
                ? "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                : "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
            }`}
          >
            Extend Appointment
          </button>

          <button
            type="button"
            onClick={openFollowUpModal}
            className="w-full rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
          >
            Schedule Follow-Up
          </button>

          {currentStatus !== "completed" && !canRescheduleAppointment && (
            <div className="rounded-lg border border-amber-100 bg-amber-50 px-3 py-2.5 text-xs text-amber-700">
              Past appointments can no longer be rescheduled.
            </div>
          )}

          {!canExtendAppointment && (
            <div className="rounded-lg border border-amber-100 bg-amber-50 px-3 py-2.5 text-xs text-amber-700">
              Appointment duration can only be extended while it is In Progress.
            </div>
          )}

          {!canRecordTreatment && (
            <div className="rounded-lg border border-amber-100 bg-amber-50 px-3 py-2.5 text-xs text-amber-700">
              Treatments can only be recorded when the appointment status is In
              Progress or Completed.
            </div>
          )}

          {hasRecordedTreatment && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700">
              This appointment already has recorded treatment.
            </div>
          )}
        </div>

        <div className="flex gap-3 px-6 pb-4 pt-3">
          <button
            className="flex-1 rounded-xl bg-gray-400 py-2.5 text-sm font-semibold text-white transition-all hover:bg-gray-500 active:scale-[0.98]"
            onClick={onClose}
          >
            Close
          </button>
          <button
            className={`flex-1 rounded-xl py-2.5 text-sm font-semibold transition-all ${
              canOpenTreatmentModal
                ? "bg-blue-600 text-white hover:bg-blue-700 active:scale-[0.98]"
                : "cursor-not-allowed bg-gray-200 text-gray-400"
            }`}
            onClick={() => {
              if (canOpenTreatmentModal) {
                setShowTreatmentModal(true);
              }
            }}
            disabled={!canOpenTreatmentModal}
          >
            {isCheckingTreatment ? "Checking..." : "Record Treatment"}
          </button>
        </div>
      </div>

      {showCancelReasonModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
          onClick={() => {
            if (isUpdatingStatus) return;
            setShowCancelReasonModal(false);
            setCancelReasonError(null);
          }}
        >
          <div
            className="w-full max-w-md rounded-xl bg-white shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="border-b border-slate-200 px-5 py-4">
              <h4 className="text-base font-semibold text-slate-900">
                Cancellation Reason Required
              </h4>
              <p className="mt-1 text-sm text-slate-600">
                Please provide a reason before cancelling this appointment.
              </p>
            </div>

            <div className="px-5 py-4">
              <textarea
                value={cancelReasonInput}
                onChange={(event) => {
                  setCancelReasonInput(event.target.value);
                  if (cancelReasonError) setCancelReasonError(null);
                }}
                placeholder="Enter cancellation reason"
                rows={4}
                maxLength={300}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-300"
                disabled={isUpdatingStatus}
              />
              <div className="mt-1 flex items-center justify-between">
                {cancelReasonError ? (
                  <p className="text-xs text-red-600">{cancelReasonError}</p>
                ) : (
                  <span />
                )}
                <p className="text-xs text-slate-400">
                  {cancelReasonInput.length}/300
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  if (isUpdatingStatus) return;
                  setShowCancelReasonModal(false);
                  setCancelReasonError(null);
                }}
                disabled={isUpdatingStatus}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleConfirmCancelledStatus}
                disabled={isUpdatingStatus}
                className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
              >
                {isUpdatingStatus ? "Cancelling..." : "Confirm Cancel"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showExtendModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
          onClick={() => {
            if (isExtending) return;
            setShowExtendModal(false);
            setExtendError(null);
          }}
        >
          <div
            className="w-full max-w-md rounded-xl bg-white shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="border-b border-slate-200 px-5 py-4">
              <h4 className="text-base font-semibold text-slate-900">
                Extend Appointment Duration
              </h4>
              <p className="mt-1 text-sm text-slate-600">
                This will move any conflicting appointments to a later time.
              </p>
            </div>

            <div className="px-5 py-4">
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-600">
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

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  if (isExtending) return;
                  setShowExtendModal(false);
                  setExtendError(null);
                }}
                disabled={isExtending}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleExtendAppointment}
                disabled={isExtending}
                className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {isExtending ? "Extending..." : "Extend"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showTreatmentModal && (
        <TreatmentRecordModal
          appointment={{
            display_id: appointment.display_id,
            appointment_id: appointment.appointment_id,
            patient_id: appointment.patient_id,
            doctor_id: appointment.doctor_id,
            patient: appointment.patient,
            appointmentDateLabel: new Date(appointment.time).toLocaleString(
              "en-US",
              {
                month: "long",
                day: "numeric",
                year: "numeric",
                hour: "numeric",
                minute: "2-digit",
              },
            ),
          }}
          onClose={() => setShowTreatmentModal(false)}
          onSuccess={(nextStatus) => {
            if (nextStatus) {
              setCurrentStatus(nextStatus);
              onStatusUpdated(nextStatus);
            }

            // Avoid auto-reopening the treatment modal while the prescription flow is active.
            setHasRecordedTreatment(true);
            setShowTreatmentModal(false);
            setPrescriptionForm(BLANK_PRESCRIPTION_FORM);
            setPrescriptionFieldErrors({
              medicationName: false,
              dosage: false,
              frequency: false,
              duration: false,
              quantity: false,
              instructions: false,
            });
            setPrescriptionError(null);
            setShowPrescriptionModal(true);
          }}
        />
      )}

      {showPrescriptionModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
          onClick={closePrescriptionModal}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-white p-5 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h4 className="text-base font-bold text-gray-900">
              Add Prescription
            </h4>
            <p className="mt-1 text-sm text-gray-600">
              {PRESCRIPTION_PLACEHOLDER_MODE
                ? "Prescription creation is currently a placeholder in this flow."
                : "Add a prescription for this treated appointment before proceeding to product checkout."}
            </p>

            <fieldset
              disabled={PRESCRIPTION_PLACEHOLDER_MODE}
              className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 [color-scheme:light]"
            >
              <input
                type="text"
                value={prescriptionForm.medicationName}
                onChange={(event) =>
                  handlePrescriptionFieldChange(
                    "medicationName",
                    event.target.value,
                  )
                }
                placeholder="Medication name (e.g. Amoxicillin)"
                className={`rounded-md border px-3 py-2 text-sm focus:outline-none ${
                  prescriptionFieldErrors.medicationName
                    ? "border-red-400 focus:border-red-500"
                    : "border-slate-300 focus:border-slate-500"
                } bg-white text-slate-800 placeholder:text-slate-500 disabled:opacity-100 disabled:text-slate-600 disabled:placeholder:text-slate-400 [color-scheme:light]`}
              />
              <input
                type="text"
                value={prescriptionForm.dosage}
                onChange={(event) =>
                  handlePrescriptionFieldChange("dosage", event.target.value)
                }
                placeholder="Dosage (e.g. 500mg)"
                className={`rounded-md border px-3 py-2 text-sm focus:outline-none ${
                  prescriptionFieldErrors.dosage
                    ? "border-red-400 focus:border-red-500"
                    : "border-slate-300 focus:border-slate-500"
                } bg-white text-slate-800 placeholder:text-slate-500 disabled:opacity-100 disabled:text-slate-600 disabled:placeholder:text-slate-400 [color-scheme:light]`}
              />
              <input
                type="text"
                value={prescriptionForm.frequency}
                onChange={(event) =>
                  handlePrescriptionFieldChange("frequency", event.target.value)
                }
                placeholder="Frequency (e.g. 3x a day)"
                className={`rounded-md border px-3 py-2 text-sm focus:outline-none ${
                  prescriptionFieldErrors.frequency
                    ? "border-red-400 focus:border-red-500"
                    : "border-slate-300 focus:border-slate-500"
                } bg-white text-slate-800 placeholder:text-slate-500 disabled:opacity-100 disabled:text-slate-600 disabled:placeholder:text-slate-400 [color-scheme:light]`}
              />
              <input
                type="text"
                value={prescriptionForm.duration}
                onChange={(event) =>
                  handlePrescriptionFieldChange("duration", event.target.value)
                }
                placeholder="Duration (e.g. 7 days)"
                className={`rounded-md border px-3 py-2 text-sm focus:outline-none ${
                  prescriptionFieldErrors.duration
                    ? "border-red-400 focus:border-red-500"
                    : "border-slate-300 focus:border-slate-500"
                } bg-white text-slate-800 placeholder:text-slate-500 disabled:opacity-100 disabled:text-slate-600 disabled:placeholder:text-slate-400 [color-scheme:light]`}
              />
              <input
                type="number"
                min="1"
                step="1"
                value={prescriptionForm.quantity}
                onChange={(event) =>
                  handlePrescriptionFieldChange("quantity", event.target.value)
                }
                placeholder="Quantity (e.g. 21)"
                className={`rounded-md border px-3 py-2 text-sm focus:outline-none ${
                  prescriptionFieldErrors.quantity
                    ? "border-red-400 focus:border-red-500"
                    : "border-slate-300 focus:border-slate-500"
                } bg-white text-slate-800 placeholder:text-slate-500 disabled:opacity-100 disabled:text-slate-600 disabled:placeholder:text-slate-400 [color-scheme:light]`}
              />
              <select
                value={prescriptionForm.status}
                onChange={(event) =>
                  setPrescriptionForm((prev) => ({
                    ...prev,
                    status: event.target
                      .value as PrescriptionFormState["status"],
                  }))
                }
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-500 focus:border-slate-500 focus:outline-none disabled:opacity-100 disabled:text-slate-600 [color-scheme:light]"
              >
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <textarea
                rows={3}
                value={prescriptionForm.instructions}
                onChange={(event) =>
                  handlePrescriptionFieldChange(
                    "instructions",
                    event.target.value,
                  )
                }
                placeholder="Instructions (e.g. Take after meals)"
                className={`sm:col-span-2 rounded-md border px-3 py-2 text-sm focus:outline-none ${
                  prescriptionFieldErrors.instructions
                    ? "border-red-400 focus:border-red-500"
                    : "border-slate-300 focus:border-slate-500"
                } bg-white text-slate-800 placeholder:text-slate-500 disabled:opacity-100 disabled:text-slate-600 disabled:placeholder:text-slate-400 [color-scheme:light]`}
              />
              <textarea
                rows={2}
                value={prescriptionForm.notes}
                onChange={(event) =>
                  setPrescriptionForm((prev) => ({
                    ...prev,
                    notes: event.target.value,
                  }))
                }
                placeholder="Notes (optional, e.g. Avoid alcohol)"
                className="sm:col-span-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-500 focus:border-slate-500 focus:outline-none disabled:opacity-100 disabled:text-slate-600 disabled:placeholder:text-slate-400 [color-scheme:light]"
              />
            </fieldset>

            {prescriptionError && (
              <div className="mt-3 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-700">
                {prescriptionError}
              </div>
            )}

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={proceedWithoutPrescription}
                disabled={isSavingPrescription}
                className="flex-1 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-60"
              >
                Skip for Now
              </button>
              <button
                type="button"
                onClick={savePrescription}
                disabled={isSavingPrescription}
                className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
              >
                {isSavingPrescription
                  ? "Saving..."
                  : PRESCRIPTION_PLACEHOLDER_MODE
                    ? "Save and Continue"
                    : "Save and Continue"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showPostTreatmentPOSModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
          onClick={(event) => event.stopPropagation()}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h4 className="text-base font-bold text-gray-900">
              Product Checkout
            </h4>
            <p className="mt-2 text-sm text-gray-600">
              Treatment recorded successfully. Does the patient need to buy any
              clinic products now related to this {typeDisplay}?
            </p>

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={handleSkipPOS}
                className="flex-1 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
              >
                No, Finish
              </button>
              <button
                type="button"
                onClick={handleProceedToPOS}
                className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
              >
                Yes, Open POS
              </button>
            </div>
          </div>
        </div>
      )}

      {showRescheduleModal && (
        <RescheduleAppointmentModal
          appointment={{
            appointment_id: appointment.appointment_id,
            doctor_id: appointment.doctor_id,
            doctor: appointment.doctor,
            patient: appointment.patient,
            facebookLink: appointment.facebookLink,
            date: appointmentDateInput,
            time: appointmentTimeInput,
            durationMinutes: appointment.durationMinutes,
            type: appointment.type,
          }}
          onClose={() => setShowRescheduleModal(false)}
          onSuccess={(updated) => {
            const nextTime = new Date(
              `${updated.appointmentDate}T${updated.appointmentTime}`,
            ).toISOString();
            setCurrentStatus(updated.status);
            onRescheduled({
              time: nextTime,
              duration: `${updated.durationMinutes} min`,
              durationMinutes: updated.durationMinutes,
              type: updated.type,
              typeLabel: formatLabel(updated.type),
              status: updated.status,
              statusLabel: getStatusStyle(updated.status).label,
              rescheduledBy: updated.rescheduledBy,
              rescheduledAt: updated.rescheduledAt,
            });
          }}
        />
      )}

      {showFollowUpModal && (
        <AddAppointmentModal
          form={followUpForm}
          saving={isSavingFollowUp}
          saveError={followUpError}
          saveSuccess={followUpSuccess}
          onClose={() => {
            if (isSavingFollowUp) return;
            setShowFollowUpModal(false);
            setFollowUpError(null);
          }}
          onSave={handleSaveFollowUp}
          onChange={handleFollowUpChange}
        />
      )}
    </div>
  );
}
