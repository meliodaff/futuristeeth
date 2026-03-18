'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../../../lib/supabase/client';

import {
  AppointmentView,
  NewAppointmentForm,
  BLANK_FORM,
  toViewAppointment,
} from '@/app/doctor/appointment/types';

import AppointmentStatusLegend from '@/app/doctor/appointment/_components/AppointmentStatusLegend';
import AppointmentCalendar     from '@/app/doctor/appointment/_components/AppointmentCalendar';
import AppointmentSidebar      from '@/app/doctor/appointment/_components/AppointmentSidebar';
import AppointmentDetailModal  from '@/app/doctor/appointment/_components/AppointmentDetailModal';
import AddAppointmentModal     from '@/app/doctor/appointment/_components/AddAppointmentModal';

type CalendarView = 'dayGridMonth' | 'timeGridWeek' | 'timeGridDay';

/** Returns the current Tailwind-like breakpoint tier based on window width. */
function useBreakpoint() {
  const getBreakpoint = () => {
    if (typeof window === 'undefined') return 'desktop';
    const w = window.innerWidth;
    if (w < 768)  return 'mobile';   // < md
    if (w < 1536) return 'tablet';   // md → 2xl
    return 'desktop';                // ≥ 2xl
  };

  const [bp, setBp] = useState<'mobile' | 'tablet' | 'desktop'>(getBreakpoint);

  useEffect(() => {
    const handler = () => setBp(getBreakpoint());
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, []);

  return bp;
}

export default function AppointmentsClient() {
  const breakpoint = useBreakpoint();

  // ── State ────────────────────────────────────────────────────────────────
  const [appointments,        setAppointments]        = useState<AppointmentView[]>([]);
  const [loading,             setLoading]             = useState(true);
  const [error,               setError]               = useState<string | null>(null);
  const [currentView,         setCurrentView]         = useState<CalendarView>('dayGridMonth');
  const [selectedDate,        setSelectedDate]        = useState<string | null>(null);
  const [selectedAppointment, setSelectedAppointment] = useState<AppointmentView | null>(null);

  // Add modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [form,         setForm]         = useState<NewAppointmentForm>(BLANK_FORM);
  const [saving,       setSaving]       = useState(false);
  const [saveError,    setSaveError]    = useState<string | null>(null);
  const [saveSuccess,  setSaveSuccess]  = useState(false);

  // ── Data fetching ────────────────────────────────────────────────────────
  const loadAppointments = async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('appointments')
      .select('appointment_id,patient_id,doctor_id,appointment_date,appointment_time,duration_minutes,type,status,reason,receptionist_notes')
      .order('appointment_date', { ascending: true })
      .order('appointment_time',  { ascending: true });

    if (err) { setError(err.message); setAppointments([]); }
    else if (data) setAppointments(data.map(toViewAppointment));
    setLoading(false);
  };

  useEffect(() => { loadAppointments(); }, []);

  // ── Derived data ─────────────────────────────────────────────────────────
  const statusCounts = useMemo(() => {
    const c: Record<string, number> = { confirmed: 0, pending: 0, cancelled: 0 };
    appointments.forEach(a => {
      if (c[a.status?.toLowerCase()] !== undefined) c[a.status.toLowerCase()]++;
    });
    return c;
  }, [appointments]);

  const sidebarAppointments = useMemo(() => {
    if (selectedDate) {
      return appointments.filter(a => a.time.startsWith(selectedDate));
    }
    const now = new Date();
    return appointments
      .filter(a => new Date(a.time) >= now && a.status?.toLowerCase() !== 'cancelled')
      .slice(0, 8);
  }, [appointments, selectedDate]);

  // ── Modal helpers ────────────────────────────────────────────────────────
  const openAddModal = (dateStr?: string) => {
    setSaveError(null);
    setSaveSuccess(false);
    setForm({ ...BLANK_FORM, appointment_date: dateStr ?? '' });
    setShowAddModal(true);
  };

  const handleFormChange = (field: keyof NewAppointmentForm, value: string | number) =>
    setForm((prev: NewAppointmentForm) => ({ ...prev, [field]: value }));

  const handleSave = async () => {
    if (!form.patient_id.trim()) { setSaveError('Patient is required.');  return; }
    if (!form.doctor_id.trim())  { setSaveError('Doctor is required.');   return; }
    if (!form.appointment_date)  { setSaveError('Date is required.');     return; }
    if (!form.appointment_time)  { setSaveError('Time is required.');     return; }

    setSaving(true);
    setSaveError(null);

    const toDBEnum = (val: string) =>
      val.charAt(0).toUpperCase() + val.slice(1).toLowerCase();

    const { error: insertErr } = await supabase.from('appointments').insert([{
      patient_id:         form.patient_id.trim(),
      doctor_id:          form.doctor_id.trim(),
      appointment_date:   form.appointment_date,
      appointment_time:   form.appointment_time.length === 5
                            ? form.appointment_time + ':00'
                            : form.appointment_time,
      duration_minutes:   Number(form.duration_minutes),
      type:               form.type,
      status:             toDBEnum(form.status as string),
      reason:             form.reason.trim()             || null,
      receptionist_notes: form.receptionist_notes.trim() || null,
    }]);

    if (insertErr) { setSaveError(insertErr.message); setSaving(false); return; }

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
    onClearDate:        () => setSelectedDate(null),
    onAddClick:         () => openAddModal(selectedDate ?? undefined),
  };

  const calendarProps = {
    appointments,
    currentView,
    loading,
    onViewChange: setCurrentView,
    onEventClick: setSelectedAppointment,
    onDateClick:  (dateStr: string) =>
      setSelectedDate(prev => prev === dateStr ? null : dateStr),
  };

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-col gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-emerald-900">Appointments</h1>
          <p className="text-xs sm:text-sm text-emerald-600 mt-0.5">Manage your patient appointments</p>
        </div>
        <AppointmentStatusLegend statusCounts={statusCounts} />
      </div>

      {error && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-amber-800 text-sm">
          {error}
        </div>
      )}

      {/*
        Layout strategy — driven by JS breakpoint hook (avoids CSS class conflicts):
        mobile  (< 768px)   → calendar only, no upcoming section
        tablet  (768–1536px)→ calendar stacked above metric cards  [variant="cards"]
        desktop (≥ 1536px)  → calendar + list sidebar side by side [variant="list"]
      */}

      {/* ── Desktop ── */}
      {breakpoint === 'desktop' && (
        <div className="flex flex-row gap-6">
          <AppointmentCalendar {...calendarProps} />
          <AppointmentSidebar variant="list" {...sharedSidebarProps} />
        </div>
      )}

      {/* ── Tablet ── */}
      {breakpoint === 'tablet' && (
        <div className="flex flex-col gap-4">
          <AppointmentCalendar {...calendarProps} />
          <AppointmentSidebar variant="cards" {...sharedSidebarProps} />
        </div>
      )}

      {/* ── Mobile ── */}
      {breakpoint === 'mobile' && (
        <div className="flex flex-col gap-4">
          <AppointmentCalendar {...calendarProps} />
        </div>
      )}

      {/* Detail modal */}
      {selectedAppointment && (
        <AppointmentDetailModal
          appointment={selectedAppointment}
          onClose={() => setSelectedAppointment(null)}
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