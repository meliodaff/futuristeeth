"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaExclamationCircle, FaFileAlt } from "react-icons/fa";

interface PendingNote {
  appointment_id: string;
  appointment_date: string;
  patient_name: string;
  patient_display_id?: string | null;
  appointment_display_id?: string | null;
  appointment_type: string;
  appointment_time: string;
}

interface PendingNotesProps {
  appointments?: PendingNote[];
  loading?: boolean;
}

function formatType(type: string): string {
  return type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatTime(time: string): string {
  const [h, m] = time.split(":");
  const hour = parseInt(h, 10);
  return `${hour % 12 === 0 ? 12 : hour % 12}:${m} ${hour >= 12 ? "PM" : "AM"}`;
}

function formatDate(date: string): string {
  const [year, month, day] = date.split("-").map((part) => Number(part));
  if (!year || !month || !day) return date;
  const dateValue = new Date(year, month - 1, day);
  return dateValue.toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function PendingNotesSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-amber-200 bg-amber-50 p-4">
      <div className="h-5 w-64 rounded bg-amber-200" />
      <div className="mt-3 space-y-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="h-12 rounded-lg bg-amber-100" />
        ))}
      </div>
    </div>
  );
}

export default function PendingNotes({ appointments = [], loading = false }: PendingNotesProps) {
  const [localAppointments, setLocalAppointments] = useState<PendingNote[]>(
    appointments,
  );
  const [selectedAppointment, setSelectedAppointment] =
    useState<PendingNote | null>(null);
  const [noteInput, setNoteInput] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setLocalAppointments(appointments);
  }, [appointments]);

  useEffect(() => {
    if (!selectedAppointment) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedAppointment(null);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedAppointment]);

  const openNotesModal = (appointment: PendingNote) => {
    setSelectedAppointment(appointment);
    setNoteInput("");
    setInputError(null);
  };

  const closeNotesModal = () => {
    if (isSubmitting) return;
    setSelectedAppointment(null);
    setNoteInput("");
    setInputError(null);
  };

  const submitAppointmentNote = async () => {
    if (!selectedAppointment) {
      return;
    }

    const normalizedInput = noteInput.trim();
    if (!normalizedInput) {
      setInputError("Encounter clinical note is required.");
      return;
    }

    setIsSubmitting(true);
    setInputError(null);
    const toastId = toast.loading("Submitting clinical note...");

    try {
      const response = await fetch("/api/appointments/pending-notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appointment_id: selectedAppointment.appointment_id,
          note_text: normalizedInput,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        const message = data?.error || "Failed to submit clinical note.";
        setInputError(message);
        toast.error(message, { id: toastId });
        setIsSubmitting(false);
        return;
      }

      setLocalAppointments((prev) =>
        prev.filter(
          (appointment) =>
            appointment.appointment_id !== selectedAppointment.appointment_id,
        ),
      );
      toast.success("Clinical note submitted.", { id: toastId });
      setSelectedAppointment(null);
      setNoteInput("");
      setInputError(null);
    } catch {
      const message = "Failed to submit clinical note.";
      setInputError(message);
      toast.error(message, { id: toastId });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading && localAppointments.length === 0) return <PendingNotesSkeleton />;
  if (!localAppointments || localAppointments.length === 0) return null;

  return (
    <>
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-100 border border-amber-200 flex items-center justify-center shrink-0 mt-0.5">
            <FaExclamationCircle className="text-amber-600 text-sm" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-amber-900">
              {localAppointments.length} appointment{localAppointments.length !== 1 ? "s" : ""} pending clinical notes
            </p>
            <p className="text-xs text-amber-700 mt-0.5 mb-3">Complete these notes before they become overdue.</p>
            <div className="space-y-1.5">
              {localAppointments.map((apt) => (
                <button
                  key={apt.appointment_id}
                  type="button"
                  onClick={() => openNotesModal(apt)}
                  className="w-full flex items-center justify-between px-3 py-2.5 bg-white border border-amber-200 rounded-lg hover:bg-amber-50 hover:border-amber-300 transition-colors group text-left"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {apt.patient_name}
                      {apt.patient_display_id ? (
                        <span className="text-gray-500">
                          {" "}
                          ({apt.patient_display_id})
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {apt.appointment_display_id
                        ? `${apt.appointment_display_id} - `
                        : ""}
                      {formatType(apt.appointment_type)} - {formatDate(apt.appointment_date)} - {formatTime(apt.appointment_time)}
                    </p>
                  </div>
                  <div className="shrink-0 ml-3 flex items-center gap-1.5 text-amber-600 group-hover:text-amber-700">
                    <FaFileAlt className="text-xs" />
                    <span className="text-xs font-medium hidden sm:inline">Add notes</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      {selectedAppointment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
          onClick={closeNotesModal}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="border-b border-gray-100 px-5 py-4">
              <h3 className="text-base font-bold text-gray-900">
                Add Encounter Clinical Note
              </h3>
              <p className="mt-1 text-sm text-gray-600">
                Enter and submit encounter clinical note for this completed appointment.
              </p>
            </div>

            <div className="px-5 py-4 space-y-1.5 text-sm">
              <p className="font-semibold text-gray-900 truncate">
                {selectedAppointment.patient_name}
                {selectedAppointment.patient_display_id
                  ? ` (${selectedAppointment.patient_display_id})`
                  : ""}
              </p>
              {selectedAppointment.appointment_display_id && (
                <p className="text-gray-600">
                  Appointment ID: {selectedAppointment.appointment_display_id}
                </p>
              )}
              <p className="text-gray-600">
                {formatDate(selectedAppointment.appointment_date)}
              </p>
              <p className="text-gray-600">
                {formatType(selectedAppointment.appointment_type)}
              </p>
              <p className="text-gray-600">
                {formatTime(selectedAppointment.appointment_time)}
              </p>

              <div className="pt-2">
                <label
                  htmlFor="pending-notes-input"
                  className="block text-xs font-semibold uppercase tracking-wide text-gray-600 mb-1"
                >
                  Encounter Clinical Note
                </label>
                <textarea
                  id="pending-notes-input"
                  value={noteInput}
                  disabled={isSubmitting}
                  onChange={(event) => {
                    setNoteInput(event.target.value);
                    if (inputError) {
                      setInputError(null);
                    }
                  }}
                  placeholder="Overall clinical summary for this appointment."
                  rows={3}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 placeholder:text-gray-400 focus:outline-hidden focus:ring-2 focus:ring-amber-400"
                />
                {inputError && (
                  <p className="mt-1 text-xs text-red-600">{inputError}</p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 px-5 py-4">
              <button
                type="button"
                onClick={closeNotesModal}
                disabled={isSubmitting}
                className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitAppointmentNote}
                disabled={!noteInput.trim() || isSubmitting}
                className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:bg-amber-300"
              >
                {isSubmitting ? "Submitting..." : "Submit Note"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
