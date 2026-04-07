"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { supabase } from "../../../../lib/supabase/client";
import { createPatientAppointment } from "@/app/actions/appointments";
import {
  PatientAppointmentView,
  BookAppointmentForm,
  getStatusStyle,
  toViewAppointment,
} from "../types";
import BookAppointmentModal from "./BookAppointmentModal";

interface Props {
  patientId: string;
}

export default function AppointmentsClient({ patientId }: Props) {
  const [appointments, setAppointments] = useState<PatientAppointmentView[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Load appointments
  useEffect(() => {
    loadAppointments();
  }, [patientId]);

  const loadAppointments = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const { data, error } = await supabase
        .from("appointments")
        .select(
          `
          display_id,
          appointment_id,
          patient_id,
          doctor_id,
          appointment_date,
          appointment_time,
          duration_minutes,
          type,
          status,
          reason,
          doctors (
            first_name,
            last_name
          )
        `,
        )
        .eq("patient_id", patientId)
        .order("appointment_date", { ascending: false });

      if (error) {
        const errorMessage = error.message || "Failed to load appointments. Please try again.";
        console.error("Error loading appointments:", error);
        setLoadError(errorMessage);
        toast.error(errorMessage);
      } else {
        const viewAppointments = (data ?? []).map(toViewAppointment);
        setAppointments(viewAppointments);
        setLoadError(null);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "An unexpected error occurred while loading appointments.";
      console.error("Exception loading appointments:", err);
      setLoadError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleBookAppointment = async (form: BookAppointmentForm) => {
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(false);

    try {
      const result = await createPatientAppointment({
        patient_id: patientId,
        doctor_id: form.doctor_id,
        appointment_date: form.appointment_date,
        appointment_time: form.appointment_time,
        duration_minutes: form.duration_minutes,
        type: form.type,
        reason: form.reason || null,
      });

      if (result.error) {
        setSaveError(result.error);
        toast.error(result.error);
      } else {
        setSaveSuccess(true);
        toast.success("Appointment request submitted!");
        setIsModalOpen(false);
        await loadAppointments();
        // Reset success message after 3 seconds
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to book appointment";
      setSaveError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">My Appointments</h1>
          <p className="mt-1 text-xs sm:text-sm text-gray-600">View and manage your dental appointments</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2.5 sm:py-2 bg-[#045458] text-white text-sm sm:text-base font-medium rounded-lg hover:bg-[#0a6b70] transition whitespace-nowrap"
        >
          + Book Appointment
        </button>
      </div>

      {/* Modal */}
      <BookAppointmentModal
        patientId={patientId}
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSaveError(null);
          setSaveSuccess(false);
        }}
        onSave={handleBookAppointment}
        saving={saving}
        saveError={saveError}
        saveSuccess={saveSuccess}
      />

      {/* Appointments List */}
      {loading ? (
        <div className="space-y-2 sm:space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 sm:h-28 bg-gray-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : loadError ? (
        <div className="rounded-lg border-l-4 border-red-500 bg-red-50 p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <div className="text-lg sm:text-2xl">⚠️</div>
                <h3 className="text-sm sm:text-base font-semibold text-red-900">Failed to Load Appointments</h3>
              </div>
              <p className="text-xs sm:text-sm text-red-700 mb-3">{loadError}</p>
              <p className="text-xs text-red-600">Please check your internet connection and try again.</p>
            </div>
            <button
              onClick={loadAppointments}
              className="px-4 py-2 sm:px-6 sm:py-2.5 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 transition whitespace-nowrap h-fit"
            >
              🔄 Retry
            </button>
          </div>
        </div>
      ) : appointments.length === 0 ? (
        <div className="rounded-lg border-2 border-dashed border-gray-300 p-6 sm:p-12 text-center">
          <div className="text-4xl sm:text-6xl mb-3 sm:mb-4">📅</div>
          <h3 className="text-base sm:text-lg font-semibold text-gray-900">No appointments yet</h3>
          <p className="mt-1 sm:mt-2 text-xs sm:text-sm text-gray-600">You haven't booked any appointments. Click the button above to request one.</p>
        </div>
      ) : (
        <div className="grid gap-2 sm:gap-4">
          {appointments.map((apt) => {
            const statusStyle = getStatusStyle(apt.status);
            return (
              <div key={apt.appointment_id} className={`rounded-lg border p-3 sm:p-4 ${statusStyle.bg}`}>
                <div className="flex flex-col gap-3 sm:gap-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className={`w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full ${statusStyle.dot} shrink-0`} />
                      <h3 className="font-semibold text-gray-900 text-sm sm:text-lg truncate">{apt.doctor}</h3>
                    </div>
                    <span className={`text-xs font-medium px-2 py-1 rounded whitespace-nowrap shrink-0 ${statusStyle.text} ${statusStyle.bg}`}>
                      {apt.statusLabel}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4 text-xs sm:text-sm text-gray-700">
                    <div>
                      <span className="font-medium text-gray-900">Date:</span>
                      <p className="mt-0.5 text-gray-700">{new Date(apt.appointment_date).toLocaleDateString("en-US", { weekday: "short", year: "numeric", month: "short", day: "numeric" })}</p>
                    </div>
                    <div>
                      <span className="font-medium text-gray-900">Time:</span>
                      <p className="mt-0.5 text-gray-700">{apt.appointment_time}</p>
                    </div>
                    <div>
                      <span className="font-medium text-gray-900">Duration:</span>
                      <p className="mt-0.5 text-gray-700">{apt.duration}</p>
                    </div>
                    <div>
                      <span className="font-medium text-gray-900">Type:</span>
                      <p className="mt-0.5 text-gray-700">{apt.typeLabel}</p>
                    </div>
                  </div>
                  {apt.reason && (
                    <div className="text-xs sm:text-sm text-gray-700 pt-2 border-t border-gray-200">
                      <span className="font-medium text-gray-900">Reason:</span>
                      <p className="mt-0.5">{apt.reason}</p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
