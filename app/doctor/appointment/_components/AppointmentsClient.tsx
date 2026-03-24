"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../../../lib/supabase/client";
import { createAppointment } from "@/app/actions/appointments";

import {
  AppointmentView,
  NewAppointmentForm,
  BLANK_FORM,
  DEFAULT_DOCTOR_ID,
  getStatusStyle,
  toViewAppointment,
} from "@/app/doctor/appointment/types";

import AppointmentCalendar from "@/app/doctor/appointment/_components/AppointmentCalendar";
import AppointmentSidebar from "@/app/doctor/appointment/_components/AppointmentSidebar";
import AppointmentDetailModal from "@/app/doctor/appointment/_components/AppointmentDetailModal";
import AddAppointmentModal from "@/app/doctor/appointment/_components/AddAppointmentModal";
import AppointmentsSkeleton from "@/app/doctor/appointment/_components/AppointmentsSkeleton";

type CalendarView = "dayGridMonth" | "timeGridWeek" | "timeGridDay";
type Breakpoint = "mobile" | "tablet" | "desktop";

// Extended appointment type for enriched data from Supabase
interface EnrichedAppointment {
  display_id: string;
  appointment_id: string;
  patient_id: string;
  doctor_id: string;
  booked_by: string | null;
  rescheduled_by: string | null;
  rescheduled_at: string | null;
  appointment_date: string;
  appointment_time: string;
  duration_minutes: number;
  type: string;
  status: string;
  reason: string | null;
  receptionist_notes: string | null;
  patients: Array<{ first_name: string; last_name: string }>;
  receptionists?: {
    receptionist_id: string;
    first_name: string;
    last_name: string;
  } | null;
  doctors?: {
    user_id?: string;
    doctor_id?: string;
    first_name: string;
    last_name: string;
  } | null;
  rescheduledBy?: string;
}

function useBreakpoint(): Breakpoint | null {
  const [bp, setBp] = useState<Breakpoint | null>(null);

  useEffect(() => {
    const compute = (): Breakpoint => {
      const w = window.innerWidth;
      if (w < 768) return "mobile";
      if (w < 1536) return "tablet";
      return "desktop";
    };

    setBp(compute());

    const handler = () => setBp(compute());
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);

  return bp;
}

export default function AppointmentsClient({
  initialAppointmentId,
  initialOpenTreatment,
}: {
  initialAppointmentId?: string;
  initialOpenTreatment?: boolean;
}) {
  const breakpoint = useBreakpoint();

  // ── State ────────────────────────────────────────────────────────────────
  const [appointments, setAppointments] = useState<AppointmentView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentView, setCurrentView] = useState<CalendarView>("dayGridMonth");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedAppointment, setSelectedAppointment] =
    useState<AppointmentView | null>(null);
  const [shouldAutoOpenTreatment, setShouldAutoOpenTreatment] = useState(
    Boolean(initialOpenTreatment),
  );

  // Add modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState<NewAppointmentForm>(BLANK_FORM);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // ── Data fetching ────────────────────────────────────────────────────────
  const loadAppointments = async () => {
    setLoading(true);
    setError(null);
    const { data: rawData, error: err } = await supabase
      .from("appointments")
      .select(
        `
        display_id,
        appointment_id,
        patient_id,
        doctor_id,
        booked_by,
        rescheduled_by,
        rescheduled_at,
        appointment_date,
        appointment_time,
        duration_minutes,
        type,
        status,
        reason,
        receptionist_notes,
        patients (
          first_name,
          last_name
        )
      `,
      )
      .order("appointment_date", { ascending: true })
      .order("appointment_time", { ascending: true });

    const data = rawData as EnrichedAppointment[] | null;

    if (err) {
      console.error("Appointments query error:", err);
      setError(err.message);
      setAppointments([]);
    } else if (data) {
      // Fetch booked_by names separately (can be either receptionist or doctor)
      const aptsWithMissingBookedBy = data.filter(
        (apt) => apt.booked_by && !apt.receptionists && !apt.doctors,
      );

      if (aptsWithMissingBookedBy.length > 0) {
        const bookedByIds = [
          ...new Set(aptsWithMissingBookedBy.map((apt) => apt.booked_by)),
        ];

        // Try fetching from both receptionists and doctors tables
        const { data: receptionistData } = await supabase
          .from("receptionists")
          .select("receptionist_id, first_name, last_name")
          .in("receptionist_id", bookedByIds);

        const { data: doctorData } = await supabase
          .from("doctors")
          .select("user_id, first_name, last_name")
          .in("user_id", bookedByIds);

        // Enrich appointments with booked_by data
        data.forEach((apt) => {
          if (apt.booked_by && !apt.receptionists && !apt.doctors) {
            const foundReceptionist = (receptionistData || []).find(
              (r) => r.receptionist_id === apt.booked_by,
            );
            if (foundReceptionist) {
              apt.receptionists = foundReceptionist;
            } else {
              const foundDoctor = (doctorData || []).find(
                (d) => d.user_id === apt.booked_by,
              );
              if (foundDoctor) {
                apt.doctors = foundDoctor;
              }
            }
          }
        });
      }

      // Fetch receptionist names separately for appointments where receptionists is null (legacy)
      const aptsWithMissingReceptionists = data.filter(
        (apt) => apt.booked_by && !apt.receptionists,
      );

      if (aptsWithMissingReceptionists.length > 0) {
        const bookedByIds = [
          ...new Set(aptsWithMissingReceptionists.map((apt) => apt.booked_by)),
        ];

        const { data: receptionistData } = await supabase
          .from("receptionists")
          .select("receptionist_id, first_name, last_name")
          .in("receptionist_id", bookedByIds);

        // Enrich appointments with receptionist data
        const receptionistMap = new Map(
          (receptionistData || []).map((r) => [r.receptionist_id, r]),
        );

        data.forEach((apt) => {
          if (
            apt.booked_by &&
            !apt.receptionists &&
            receptionistMap.has(apt.booked_by)
          ) {
            apt.receptionists = receptionistMap.get(apt.booked_by);
          }
        });
      }

      // Fetch doctor names separately for appointments where doctors is null
      const aptsWithMissingDoctors = data.filter(
        (apt) => apt.doctor_id && !apt.doctors,
      );

      if (aptsWithMissingDoctors.length > 0) {
        const doctorIds = [
          ...new Set(aptsWithMissingDoctors.map((apt) => apt.doctor_id)),
        ];

        const { data: doctorData } = await supabase
          .from("doctors")
          .select("doctor_id, first_name, last_name")
          .in("doctor_id", doctorIds);

        // Enrich appointments with doctor data
        const doctorMap = new Map(
          (doctorData || []).map((d) => [d.doctor_id, d]),
        );

        data.forEach((apt) => {
          if (apt.doctor_id && !apt.doctors && doctorMap.has(apt.doctor_id)) {
            apt.doctors = doctorMap.get(apt.doctor_id);
          }
        });
      }

      // Fetch rescheduler names for appointments with rescheduled_by
      const aptsWithRescheduledBy = data.filter(
        (apt) => apt.rescheduled_by && !apt.rescheduledBy,
      );

      if (aptsWithRescheduledBy.length > 0) {
        const rescheduledByIds = [
          ...new Set(aptsWithRescheduledBy.map((apt) => apt.rescheduled_by)),
        ];

        // Try fetching from doctors table first
        const { data: doctorsData } = await supabase
          .from("doctors")
          .select("user_id, first_name, last_name")
          .in("user_id", rescheduledByIds);

        // Then fetch from receptionists table
        const { data: receptionistsData } = await supabase
          .from("receptionists")
          .select("user_id, first_name, last_name")
          .in("user_id", rescheduledByIds);

        // Create a map combining both doctors and receptionists
        const reschedulerMap = new Map();
        (doctorsData || []).forEach((d) => reschedulerMap.set(d.user_id, d));
        (receptionistsData || []).forEach((r) =>
          reschedulerMap.set(r.user_id, r),
        );

        // Add rescheduledBy name to appointments
        data.forEach((apt) => {
          if (apt.rescheduled_by && reschedulerMap.has(apt.rescheduled_by)) {
            const person = reschedulerMap.get(apt.rescheduled_by);
            apt.rescheduledBy =
              `${person.first_name} ${person.last_name}`.trim();
          }
        });
      }

      setAppointments(data.map(toViewAppointment));
    }
    setLoading(false);
  };

  useEffect(() => {
    loadAppointments();
  }, []);

  // Auto-open detail modal if appointmentId is in query params
  useEffect(() => {
    if (!initialAppointmentId || loading || appointments.length === 0) {
      return;
    }

    const appointmentToOpen = appointments.find(
      (apt) => apt.id === initialAppointmentId,
    );
    if (appointmentToOpen) {
      setSelectedAppointment(appointmentToOpen);
      setShouldAutoOpenTreatment(Boolean(initialOpenTreatment));
    }
  }, [initialAppointmentId, initialOpenTreatment, appointments, loading]);

  // ── Derived data ─────────────────────────────────────────────────────────
  const sidebarAppointments = useMemo(() => {
    if (selectedDate) {
      return appointments.filter((a) => a.time.startsWith(selectedDate));
    }
    const now = new Date();
    return appointments
      .filter(
        (a) =>
          new Date(a.time) >= now && a.status?.toLowerCase() !== "cancelled",
      )
      .slice(0, 8);
  }, [appointments, selectedDate]);

  // ── Modal helpers ────────────────────────────────────────────────────────
  const openAddModal = (dateStr?: string) => {
    setSaveError(null);
    setSaveSuccess(false);
    setForm({
      ...BLANK_FORM,
      doctor_id: DEFAULT_DOCTOR_ID,
      appointment_date: dateStr ?? "",
    });
    setShowAddModal(true);
  };

  const handleFormChange = (
    field: keyof NewAppointmentForm,
    value: string | number,
  ) => setForm((prev: NewAppointmentForm) => ({ ...prev, [field]: value }));

  const handleSave = async () => {
    if (!form.patient_id.trim()) {
      setSaveError("Patient is required.");
      return;
    }
    if (!form.doctor_id.trim()) {
      setSaveError("Doctor is required.");
      return;
    }
    if (!form.appointment_date) {
      setSaveError("Date is required.");
      return;
    }
    if (!form.appointment_time) {
      setSaveError("Time is required.");
      return;
    }

    setSaving(true);
    setSaveError(null);

    // Call Server Action to create appointment
    const result = await createAppointment({
      patient_id: form.patient_id,
      doctor_id: form.doctor_id,
      appointment_date: form.appointment_date,
      appointment_time: form.appointment_time,
      duration_minutes: Number(form.duration_minutes),
      type: form.type,
      reason: form.reason.trim() || null,
      receptionist_notes: form.receptionist_notes.trim() || null,
    });

    if (result.error) {
      setSaveError(result.error);
      setSaving(false);
      return;
    }

    setSaveSuccess(true);
    setSaving(false);
    await loadAppointments();
    setTimeout(() => {
      setShowAddModal(false);
      setSaveSuccess(false);
    }, 1200);
  };

  const sharedSidebarProps = {
    appointments: sidebarAppointments,
    selectedDate,
    loading,
    onAppointmentClick: setSelectedAppointment,
    onClearDate: () => setSelectedDate(null),
    onAddClick: () => openAddModal(selectedDate ?? undefined),
  };

  const calendarProps = {
    appointments,
    currentView,
    loading,
    selectedDate,
    onViewChange: setCurrentView,
    onEventClick: setSelectedAppointment,
    onDateClick: (dateStr: string) =>
      setSelectedDate((prev) => (prev === dateStr ? null : dateStr)),
  };

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl md:text-3xl font-bold">
          Appointments
        </h1>
        <p className="text-xs sm:text-sm  mt-0.5">
          Manage your patient appointments
        </p>
      </div>

      {error && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-amber-800 text-sm">
          {error}
        </div>
      )}

      {breakpoint === null ? (
        <AppointmentsSkeleton />
      ) : (
        <>
          {/* ── Desktop ── */}
          {breakpoint === "desktop" && (
            <div className="flex flex-row gap-6">
              <AppointmentCalendar {...calendarProps} />
              <AppointmentSidebar variant="list" {...sharedSidebarProps} />
            </div>
          )}

          {/* ── Tablet ── */}
          {breakpoint === "tablet" && (
            <div className="flex flex-col gap-4">
              <AppointmentCalendar {...calendarProps} />
              <AppointmentSidebar variant="cards" {...sharedSidebarProps} />
            </div>
          )}

          {/* ── Mobile ── */}
          {breakpoint === "mobile" && (
            <div className="flex flex-col gap-4">
              <AppointmentCalendar {...calendarProps} />
            </div>
          )}
        </>
      )}

      {/* Detail modal */}
      {selectedAppointment && (
        <AppointmentDetailModal
          appointment={selectedAppointment}
          autoOpenTreatment={shouldAutoOpenTreatment}
          onStatusUpdated={(status) => {
            setAppointments((prev) =>
              prev.map((item) =>
                item.appointment_id === selectedAppointment.appointment_id
                  ? {
                      ...item,
                      status,
                      statusLabel: getStatusStyle(status).label,
                    }
                  : item,
              ),
            );
            setSelectedAppointment((prev) =>
              prev
                ? {
                    ...prev,
                    status,
                    statusLabel: getStatusStyle(status).label,
                  }
                : prev,
            );
          }}
          onRescheduled={(updated) => {
            // Reload appointments to get enriched rescheduledBy data
            setAppointments((prev) =>
              prev.map((item) =>
                item.appointment_id === selectedAppointment.appointment_id
                  ? {
                      ...item,
                      ...updated,
                    }
                  : item,
              ),
            );
            setSelectedAppointment((prev) =>
              prev
                ? {
                    ...prev,
                    ...updated,
                  }
                : prev,
            );
            // Reload all appointments to enrich rescheduledBy with name
            loadAppointments();
            // Auto-close modal after successful reschedule
            setTimeout(() => {
              setSelectedAppointment(null);
            }, 1500);
          }}
          onClose={() => setSelectedAppointment(null)}
          onAutoOpenTreatmentHandled={() => setShouldAutoOpenTreatment(false)}
        />
      )}

      {/* Add appointment modal */}
      {showAddModal && (
        <AddAppointmentModal
          form={form}
          saving={saving}
          saveError={saveError}
          saveSuccess={saveSuccess}
          onClose={() => setShowAddModal(false)}
          onSave={handleSave}
          onChange={handleFormChange}
        />
      )}
    </div>
  );
}
