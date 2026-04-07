"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { supabase } from "../../../../lib/supabase/client";
import { createPatientAppointment, deletePatientAppointment, checkPatientMedicalHistory } from "@/app/actions/appointments";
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
  const [activeTab, setActiveTab] = useState<"all" | "upcoming" | "completed">("all");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [hasMedicalHistory, setHasMedicalHistory] = useState(true);

  // Load appointments
  useEffect(() => {
    loadAppointments();
    checkMedicalHistory();
  }, [patientId]);

  const checkMedicalHistory = async () => {
    const result = await checkPatientMedicalHistory(patientId);
    setHasMedicalHistory(result.hasHistory);
  };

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

    // Check medical history before booking
    if (!hasMedicalHistory) {
      setSaveError("Please complete your medical history first before booking an appointment.");
      toast.error("Medical history required to book an appointment");
      setSaving(false);
      return;
    }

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

  const handleDeleteAppointment = async (appointmentId: string) => {
    if (!confirm("Are you sure you want to cancel this appointment?")) {
      return;
    }

    setDeleting(appointmentId);
    try {
      const result = await deletePatientAppointment(appointmentId, patientId);

      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success("Appointment cancelled successfully");
        await loadAppointments();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to cancel appointment";
      toast.error(message);
    } finally {
      setDeleting(null);
    }
  };

  const now = new Date();
  const greeting = now.getHours() < 12 ? "Good morning" : now.getHours() < 18 ? "Good afternoon" : "Good evening";
  const dateStr = now.toLocaleDateString("en-PH", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Calculate stats
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const upcomingAppts = appointments.filter((apt) => {
    const aptDate = new Date(apt.appointment_date);
    aptDate.setHours(0, 0, 0, 0);
    return aptDate >= today && !["cancelled", "no_show"].includes(apt.status);
  });

  const completedAppts = appointments.filter((apt) => apt.status === "completed");
  const pendingAppts = appointments.filter((apt) => apt.status === "pending");

  const filteredAppointments =
    activeTab === "upcoming"
      ? upcomingAppts
      : activeTab === "completed"
      ? completedAppts
      : appointments;

  return (
    <div className="space-y-4 sm:space-y-5 p-3 sm:p-4 md:p-6">
      {/* Page Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-xs text-gray-400 font-medium uppercase tracking-widest mb-1 line-clamp-1">{dateStr}</p>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">{greeting} 👋</h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">Manage your dental appointments.</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          disabled={!hasMedicalHistory}
          className="hidden sm:flex items-center gap-2 bg-gray-900 text-white text-xs font-semibold px-3 py-2 rounded-xl hover:bg-gray-800 disabled:bg-gray-400 disabled:cursor-not-allowed transition whitespace-nowrap"
        >
          <span>+ Book</span>
        </button>
      </div>

      {!hasMedicalHistory && (
        <div className="rounded-lg border-l-4 border-yellow-500 bg-yellow-50 p-3 sm:p-4 md:p-6">
          <div className="flex items-start gap-2 sm:gap-3">
            <div className="text-lg sm:text-xl shrink-0">⚠️</div>
            <div className="flex-1 min-w-0">
              <h3 className="text-xs sm:text-sm font-semibold text-yellow-900">Medical History Required</h3>
              <p className="text-xs text-yellow-700 mt-1">
                Please complete your medical history before booking an appointment.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4 md:gap-6">
        <div className="bg-white rounded-lg md:rounded-2xl p-4 sm:p-5 md:p-6 shadow-sm border border-gray-100">
          <p className="text-xs text-gray-400 mb-1">Total</p>
          <p className="text-2xl md:text-3xl font-bold text-gray-800">{appointments.length}</p>
        </div>
        <div className="bg-white rounded-lg md:rounded-2xl p-4 sm:p-5 md:p-6 shadow-sm border border-gray-100">
          <p className="text-xs text-gray-400 mb-1">Upcoming</p>
          <p className="text-2xl md:text-3xl font-bold text-cyan-600">{upcomingAppts.length}</p>
        </div>
        <div className="bg-white rounded-lg md:rounded-2xl p-4 sm:p-5 md:p-6 shadow-sm border border-gray-100">
          <p className="text-xs text-gray-400 mb-1">Completed</p>
          <p className="text-2xl md:text-3xl font-bold text-green-600">{completedAppts.length}</p>
        </div>
      </div>

      {loadError && (
        <div className="rounded-lg border-l-4 border-red-500 bg-red-50 p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <div className="text-lg sm:text-2xl">⚠️</div>
                <h3 className="text-sm sm:text-base font-semibold text-red-900">Failed to Load Appointments</h3>
              </div>
              <p className="text-xs sm:text-sm text-red-700 mb-3">{loadError}</p>
            </div>
            <button
              onClick={loadAppointments}
              className="px-4 py-2 sm:px-6 sm:py-2.5 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 transition whitespace-nowrap h-fit"
            >
              🔄 Retry
            </button>
          </div>
        </div>
      )}

      {/* Tab Panel */}
      <div className="rounded-lg sm:rounded-xl bg-white border border-gray-200 shadow-sm overflow-hidden">
        {/* Tab Navigation */}
        <div className="flex border-b border-gray-100">
          <button
            onClick={() => setActiveTab("all")}
            className={`flex flex-1 items-center justify-center gap-2 px-2 sm:px-4 py-3 sm:py-3.5 text-xs sm:text-sm font-medium transition-all ${
              activeTab === "all"
                ? "border-b-2 border-gray-900 text-gray-900 bg-gray-50"
                : "text-gray-400 hover:text-gray-700 hover:bg-gray-50"
            }`}
          >
            <span>All</span>
          </button>
          <button
            onClick={() => setActiveTab("upcoming")}
            className={`flex flex-1 items-center justify-center gap-2 px-2 sm:px-4 py-3 sm:py-3.5 text-xs sm:text-sm font-medium transition-all ${
              activeTab === "upcoming"
                ? "border-b-2 border-gray-900 text-gray-900 bg-gray-50"
                : "text-gray-400 hover:text-gray-700 hover:bg-gray-50"
            }`}
          >
            <span className="hidden sm:inline">Upcoming</span>
            <span className="sm:hidden">{upcomingAppts.length}</span>
          </button>
          <button
            onClick={() => setActiveTab("completed")}
            className={`flex flex-1 items-center justify-center gap-2 px-2 sm:px-4 py-3 sm:py-3.5 text-xs sm:text-sm font-medium transition-all ${
              activeTab === "completed"
                ? "border-b-2 border-gray-900 text-gray-900 bg-gray-50"
                : "text-gray-400 hover:text-gray-700 hover:bg-gray-50"
            }`}
          >
            <span className="hidden sm:inline">Completed</span>
            <span className="sm:hidden">{completedAppts.length}</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-3 sm:p-4">
          {loading ? (
            <div className="grid gap-2 sm:gap-3 grid-cols-1 sm:grid-cols-2 md:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-36 sm:h-40 bg-gray-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : filteredAppointments.length === 0 ? (
            <div className="rounded-lg bg-gray-50 border border-gray-100 p-4 sm:p-8 text-center text-gray-400 text-xs sm:text-sm">
              <p>No {activeTab !== "all" ? activeTab : ""} appointments</p>
              {activeTab === "upcoming" && (
                <button
                  onClick={() => setIsModalOpen(true)}
                  className="text-cyan-600 hover:text-cyan-700 font-medium text-xs mt-2 inline-block"
                >
                  Book an appointment →
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-2 sm:gap-3 grid-cols-1 sm:grid-cols-2 md:grid-cols-3">
              {filteredAppointments.map((apt) => {
                const statusColor =
                  apt.status === "confirmed"
                    ? "bg-green-50 text-green-700"
                    : apt.status === "pending"
                    ? "bg-blue-50 text-blue-700"
                    : apt.status === "completed"
                    ? "bg-gray-50 text-gray-700"
                    : "bg-red-50 text-red-700";

                const aptDate = new Date(apt.appointment_date);
                const isToday = new Date().toDateString() === aptDate.toDateString();
                const isTomorrow = new Date(new Date().getTime() + 86400000).toDateString() === aptDate.toDateString();

                return (
                  <div key={apt.appointment_id} className="rounded-lg border border-gray-200 p-3 sm:p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between mb-2 gap-2">
                      <h3 className="font-semibold text-xs sm:text-sm text-gray-900 truncate flex-1 line-clamp-2">{apt.doctor}</h3>
                      <span className={`text-xs font-semibold px-2 py-1 rounded-md whitespace-nowrap shrink-0 ${statusColor}`}>
                        {apt.statusLabel}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 mb-1">
                      📅 {isToday ? "Today" : isTomorrow ? "Tomorrow" : aptDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </p>
                    <p className="text-xs text-gray-600 mb-1">
                      🕐 {apt.appointment_time} ({apt.duration})
                    </p>
                    <p className="text-xs text-gray-500">
                      {apt.typeLabel}
                    </p>
                    {apt.reason && (
                      <div className="mt-2 sm:mt-3 pt-2 sm:pt-3 border-t border-gray-100">
                        <p className="text-xs text-gray-500">
                          <span className="font-medium">Reason:</span> {apt.reason}
                        </p>
                      </div>
                    )}
                    {["pending", "confirmed"].includes(apt.status) && (
                      <div className="mt-2 sm:mt-3 pt-2 sm:pt-3 border-t border-gray-100">
                        <button
                          onClick={() => handleDeleteAppointment(apt.appointment_id)}
                          disabled={deleting === apt.appointment_id}
                          className="text-xs font-medium text-red-600 hover:text-red-700 disabled:text-gray-400 disabled:cursor-not-allowed transition"
                        >
                          {deleting === apt.appointment_id ? "Cancelling..." : "Cancel"}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Book Button */}
      <div className="sm:hidden">
        <button
          onClick={() => setIsModalOpen(true)}
          disabled={!hasMedicalHistory}
          className="w-full px-4 py-3 bg-gray-900 text-white text-sm font-semibold rounded-xl hover:bg-gray-800 disabled:bg-gray-400 disabled:cursor-not-allowed transition"
        >
          + Book Appointment
        </button>
        {!hasMedicalHistory && (
          <p className="text-xs text-red-600 mt-2 text-center">Complete your medical history first to book an appointment</p>
        )}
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
    </div>
  );
}
