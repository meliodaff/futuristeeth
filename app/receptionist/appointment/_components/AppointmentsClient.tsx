"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { createAppointment } from "@/app/actions/appointments";

import {
  AppointmentView,
  NewAppointmentForm,
  BLANK_FORM,
  getStatusStyle,
  toViewAppointment,
} from "@/app/receptionist/appointment/types";

import AppointmentCalendar from "./AppointmentCalendar";
import AppointmentSidebar from "./AppointmentSidebar";
import AppointmentDetailModal from "./AppointmentDetailModal";
import AddAppointmentModal from "./AddAppointmentModal";
import AppointmentsSkeleton from "./AppointmentsSkeleton";
import AllAppointmentsTable from "./AppointmentsTable";

type CalendarView = "dayGridMonth" | "timeGridWeek" | "timeGridDay";
type Breakpoint = "mobile" | "tablet" | "desktop";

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
  patients: Array<{ first_name: string; last_name: string; facebook_link?: string | null }>;
  receptionists?: { receptionist_id: string; first_name: string; last_name: string } | null;
  doctors?: { user_id?: string; doctor_id?: string; first_name: string; last_name: string } | null;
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
}: {
  initialAppointmentId?: string;
}) {
  const breakpoint = useBreakpoint();

  const [appointments, setAppointments] = useState<AppointmentView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentView, setCurrentView] = useState<CalendarView>("dayGridMonth");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedAppointment, setSelectedAppointment] = useState<AppointmentView | null>(null);
  const [viewMode, setViewMode] = useState<"calendar" | "table">("calendar");

  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState<NewAppointmentForm>(BLANK_FORM);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const loadAppointments = async () => {
    setLoading(true);
    setError(null);
    const { data: rawData, error: err } = await supabase
      .from("appointments")
      .select(`
        display_id, appointment_id, patient_id, doctor_id,
        booked_by, rescheduled_by, rescheduled_at,
        appointment_date, appointment_time, duration_minutes,
        type, status, reason, receptionist_notes,
        patients ( first_name, last_name, facebook_link )
      `)
      .order("appointment_date", { ascending: true })
      .order("appointment_time", { ascending: true });

    const data = rawData as EnrichedAppointment[] | null;

    if (err) {
      setError(err.message);
      setAppointments([]);
    } else if (data) {
      const bookedByIds = [...new Set(data.filter(a => a.booked_by).map(a => a.booked_by))];
      const doctorIds = [...new Set(data.filter(a => a.doctor_id).map(a => a.doctor_id))];
      const rescheduledByIds = [...new Set(data.filter(a => a.rescheduled_by).map(a => a.rescheduled_by))];

      const [bookedByReceptionists, bookedByDoctors, doctors, rescheduledDoctors, rescheduledReceptionists] =
        await Promise.all([
          bookedByIds.length > 0
            ? supabase.from("receptionists").select("receptionist_id, first_name, last_name").in("receptionist_id", bookedByIds).then(r => r.data)
            : Promise.resolve([]),
          bookedByIds.length > 0
            ? supabase.from("doctors").select("user_id, first_name, last_name").in("user_id", bookedByIds).then(r => r.data)
            : Promise.resolve([]),
          doctorIds.length > 0
            ? supabase.from("doctors").select("doctor_id, first_name, last_name").in("doctor_id", doctorIds).then(r => r.data)
            : Promise.resolve([]),
          rescheduledByIds.length > 0
            ? supabase.from("doctors").select("user_id, first_name, last_name").in("user_id", rescheduledByIds).then(r => r.data)
            : Promise.resolve([]),
          rescheduledByIds.length > 0
            ? supabase.from("receptionists").select("user_id, first_name, last_name").in("user_id", rescheduledByIds).then(r => r.data)
            : Promise.resolve([]),
        ]);

      data.forEach((apt) => {
        if (apt.booked_by && !apt.receptionists && !apt.doctors) {
          const r = (bookedByReceptionists || []).find((r: any) => r.receptionist_id === apt.booked_by);
          if (r) { apt.receptionists = r; }
          else {
            const d = (bookedByDoctors || []).find((d: any) => d.user_id === apt.booked_by);
            if (d) apt.doctors = d;
          }
        }
      });

      const doctorMap = new Map((doctors || []).map((d: any) => [d.doctor_id, d]));
      data.forEach((apt) => {
        if (apt.doctor_id && !apt.doctors && doctorMap.has(apt.doctor_id)) {
          apt.doctors = doctorMap.get(apt.doctor_id);
        }
      });

      const reschedulerMap = new Map();
      (rescheduledDoctors || []).forEach((d: any) => reschedulerMap.set(d.user_id, d));
      (rescheduledReceptionists || []).forEach((r: any) => reschedulerMap.set(r.user_id, r));
      data.forEach((apt) => {
        if (apt.rescheduled_by && reschedulerMap.has(apt.rescheduled_by)) {
          const p = reschedulerMap.get(apt.rescheduled_by);
          apt.rescheduledBy = `${p.first_name} ${p.last_name}`.trim();
        }
      });

      setAppointments(data.map(toViewAppointment));
    }
    setLoading(false);
  };

  useEffect(() => { loadAppointments(); }, []);

  useEffect(() => {
    if (!initialAppointmentId || loading || appointments.length === 0) return;
    const apt = appointments.find(a => a.id === initialAppointmentId);
    if (apt) setSelectedAppointment(apt);
  }, [initialAppointmentId, appointments, loading]);

  const sidebarAppointments = useMemo(() => {
    if (selectedDate) return appointments.filter(a => a.time.startsWith(selectedDate));
    const now = new Date();
    return appointments.filter(a => new Date(a.time) >= now && a.status?.toLowerCase() !== "cancelled").slice(0, 8);
  }, [appointments, selectedDate]);

  const openAddModal = (dateStr?: string) => {
    setSaveError(null);
    setSaveSuccess(false);
    setForm({ ...BLANK_FORM, appointment_date: dateStr ?? "" });
    setShowAddModal(true);
  };

  const handleFormChange = (field: keyof NewAppointmentForm, value: string | number) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSave = async () => {
    if (!form.patient_id.trim()) { setSaveError("Patient is required."); return; }
    if (!form.doctor_id.trim()) { setSaveError("Doctor is required."); return; }
    if (!form.appointment_date) { setSaveError("Date is required."); return; }
    if (!form.appointment_time) { setSaveError("Time is required."); return; }

    setSaving(true);
    setSaveError(null);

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

    if (result.error) { setSaveError(result.error); setSaving(false); return; }

    setSaveSuccess(true);
    setSaving(false);
    await loadAppointments();
    setTimeout(() => { setShowAddModal(false); setSaveSuccess(false); }, 1200);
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
    onDateClick: (dateStr: string) => setSelectedDate(prev => prev === dateStr ? null : dateStr),
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl md:text-3xl font-bold">Appointments</h1>
        <p className="text-xs sm:text-sm mt-0.5">Manage patient appointments</p>
      </div>

      {error && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-amber-800 text-sm">{error}</div>
      )}

      <div className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setViewMode("calendar")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${viewMode === "calendar" ? "border-blue-600 text-blue-600" : "border-transparent text-slate-600 hover:text-slate-900"}`}
        >
          Calendar
        </button>
        <button
          onClick={() => setViewMode("table")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${viewMode === "table" ? "border-blue-600 text-blue-600" : "border-transparent text-slate-600 hover:text-slate-900"}`}
        >
          Pending Appointments
        </button>
      </div>

      {breakpoint === null ? (
        <AppointmentsSkeleton />
      ) : (
        <>
          {viewMode === "calendar" && (
            <>
              {breakpoint === "desktop" && (
                <div className="flex flex-row gap-6">
                  <AppointmentCalendar {...calendarProps} />
                  <AppointmentSidebar variant="list" {...sharedSidebarProps} />
                </div>
              )}
              {breakpoint === "tablet" && (
                <div className="flex flex-col gap-4">
                  <AppointmentCalendar {...calendarProps} />
                  <AppointmentSidebar variant="cards" {...sharedSidebarProps} />
                </div>
              )}
              {breakpoint === "mobile" && (
                <div className="flex flex-col gap-4">
                  <AppointmentCalendar {...calendarProps} />
                </div>
              )}
            </>
          )}

          {viewMode === "table" && (
            <AllAppointmentsTable
              appointments={appointments}
              onAppointmentUpdated={(appointmentId, newStatus) => {
                setAppointments(prev =>
                  prev.map(apt =>
                    apt.appointment_id === appointmentId
                      ? { ...apt, status: newStatus, statusLabel: getStatusStyle(newStatus).label }
                      : apt
                  )
                );
                loadAppointments();
              }}
            />
          )}
        </>
      )}

      {selectedAppointment && (
        <AppointmentDetailModal
          appointment={selectedAppointment}
          onStatusUpdated={(status) => {
            setAppointments(prev =>
              prev.map(item =>
                item.appointment_id === selectedAppointment.appointment_id
                  ? { ...item, status, statusLabel: getStatusStyle(status).label }
                  : item
              )
            );
            setSelectedAppointment(prev =>
              prev ? { ...prev, status, statusLabel: getStatusStyle(status).label } : prev
            );
          }}
          onRescheduled={(updated) => {
            setAppointments(prev =>
              prev.map(item =>
                item.appointment_id === selectedAppointment.appointment_id
                  ? { ...item, ...updated }
                  : item
              )
            );
            setSelectedAppointment(prev => prev ? { ...prev, ...updated } : prev);
            loadAppointments();
            setTimeout(() => setSelectedAppointment(null), 1500);
          }}
          onClose={() => setSelectedAppointment(null)}
        />
      )}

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