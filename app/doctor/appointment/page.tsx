'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { supabase } from '../../../lib/supabase/client';

// ─── Types ────────────────────────────────────────────────────────────────────

type AppointmentStatus = 'Confirmed' | 'Pending' | 'Cancelled' | string;

type AppointmentRecord = {
  appointment_id: string;
  patient_id: string;
  doctor_id: string;
  appointment_date: string;
  appointment_time: string;
  duration_minutes: number;
  type: string;
  status: AppointmentStatus;
  reason?: string | null;
  receptionist_notes?: string | null;
};

type AppointmentView = {
  id: string;
  patient: string;
  patientId: string;
  time: string;
  duration: string;
  durationMinutes: number;
  type: string;
  status: AppointmentStatus;
  notes?: string;
};

type NewAppointmentForm = {
  patient_id: string;
  doctor_id: string;
  appointment_date: string;
  appointment_time: string;
  duration_minutes: number;
  type: string;
  status: AppointmentStatus;
  reason: string;
  receptionist_notes: string;
};

// ─── Constants ────────────────────────────────────────────────────────────────

const BLANK_FORM: NewAppointmentForm = {
  patient_id: '',
  doctor_id: '',
  appointment_date: '',
  appointment_time: '',
  duration_minutes: 30,
  type: 'checkup',
  status: 'pending',
  reason: '',
  receptionist_notes: '',
};

const APPOINTMENT_TYPES = ['checkup', 'follow-up', 'consultation', 'emergency', 'procedure', 'lab', 'imaging', 'therapy'];
const DURATION_OPTIONS  = [15, 30, 45, 60, 90, 120];

// ─── Status styles ────────────────────────────────────────────────────────────

// DB stores lowercase enum: 'confirmed' | 'pending' | 'cancelled'
const STATUS_STYLES: Record<string, { bg: string; text: string; dot: string; event: string; ring: string; label: string }> = {
  confirmed:  { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500', event: '#059669', ring: 'ring-emerald-200', label: 'Confirmed' },
  pending:    { bg: 'bg-amber-50',   text: 'text-amber-700',   dot: 'bg-amber-400',   event: '#f59e0b', ring: 'ring-amber-200',   label: 'Pending'   },
  cancelled:  { bg: 'bg-red-50',     text: 'text-red-600',     dot: 'bg-red-400',     event: '#ef4444', ring: 'ring-red-200',     label: 'Cancelled' },
};

const getStatusStyle = (status: string) =>
  STATUS_STYLES[status?.toLowerCase()] ?? { bg: 'bg-slate-50', text: 'text-slate-600', dot: 'bg-slate-400', event: '#94a3b8', ring: 'ring-slate-200', label: status };

// ─── Helpers ──────────────────────────────────────────────────────────────────

const formatPatientDisplay = (id: string) => `Patient ${id.slice(0, 8)}`;

const toViewAppointment = (r: AppointmentRecord): AppointmentView => ({
  id: r.appointment_id,
  patient: formatPatientDisplay(r.patient_id),
  patientId: r.patient_id,
  time: new Date(`${r.appointment_date}T${r.appointment_time}`).toISOString(),
  duration: `${r.duration_minutes} min`,
  durationMinutes: r.duration_minutes,
  type: r.type,
  status: r.status,
  notes: r.reason ?? r.receptionist_notes ?? undefined,
});

// ─── Component ────────────────────────────────────────────────────────────────

export default function AppointmentsPage() {
  const [currentView, setCurrentView]                   = useState('dayGridMonth');
  const [appointments, setAppointments]                 = useState<AppointmentView[]>([]);
  const [selectedAppointment, setSelectedAppointment]   = useState<AppointmentView | null>(null);
  const [selectedDate, setSelectedDate]                 = useState<string | null>(null);
  const [loading, setLoading]                           = useState(true);
  const [error, setError]                               = useState<string | null>(null);

  // Add modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm]                 = useState<NewAppointmentForm>(BLANK_FORM);
  const [saving, setSaving]             = useState(false);
  const [saveError, setSaveError]       = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess]   = useState(false);

  const calendarRef = useRef<FullCalendar>(null);

  // ── Responsive breakpoint (safe for SSR) ──────────────────────────────────
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const update = () => setIsMobile(window.innerWidth < 768);
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  // ── View switch ────────────────────────────────────────────────────────────
  useEffect(() => { calendarRef.current?.getApi().changeView(currentView); }, [currentView]);

  // ── Load ───────────────────────────────────────────────────────────────────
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

  // ── Calendar events ────────────────────────────────────────────────────────
  const calendarEvents = useMemo(() =>
    appointments.map(apt => {
      const s = getStatusStyle(apt.status);
      return { id: apt.id, title: `${apt.patient} · ${apt.type}`, start: apt.time, backgroundColor: s.event, borderColor: s.event, textColor: '#ffffff' };
    }), [appointments]);

  // ── Sidebar ────────────────────────────────────────────────────────────────
  const upcomingAppointments = useMemo(() => {
    const now = new Date();
    return appointments.filter(a => new Date(a.time) >= now && a.status?.toLowerCase() !== 'cancelled').slice(0, 5);
  }, [appointments]);

  const dateAppointments = useMemo(() => {
    if (!selectedDate) return [];
    return appointments.filter(a => a.time.startsWith(selectedDate));
  }, [appointments, selectedDate]);

  const sidebarAppointments = selectedDate ? dateAppointments : upcomingAppointments;
  const sidebarTitle = selectedDate
    ? new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
    : 'Upcoming';

  // ── Status counts ──────────────────────────────────────────────────────────
  const statusCounts = useMemo(() => {
    const c: Record<string, number> = { confirmed: 0, pending: 0, cancelled: 0 };
    appointments.forEach(a => { if (c[a.status?.toLowerCase()] !== undefined) c[a.status.toLowerCase()]++; });
    return c;
  }, [appointments]);

  // ── Add modal helpers ──────────────────────────────────────────────────────
  const openAddModal = (dateStr?: string) => {
    setSaveError(null);
    setSaveSuccess(false);
    setForm({ ...BLANK_FORM, appointment_date: dateStr ?? '' });
    setShowAddModal(true);
  };

  const handleFormChange = (field: keyof NewAppointmentForm, value: string | number) =>
    setForm(prev => ({ ...prev, [field]: value }));

  const handleSave = async () => {
    if (!form.patient_id.trim()) { setSaveError('Patient ID is required.'); return; }
    if (!form.doctor_id.trim())  { setSaveError('Doctor ID is required.');  return; }
    if (!form.appointment_date)  { setSaveError('Date is required.');        return; }
    if (!form.appointment_time)  { setSaveError('Time is required.');        return; }

    setSaving(true);
    setSaveError(null);

    const { error: insertErr } = await supabase.from('appointments').insert([{
      patient_id:         form.patient_id.trim(),
      doctor_id:          form.doctor_id.trim(),
      appointment_date:   form.appointment_date,
      appointment_time:   form.appointment_time + ':00',
      duration_minutes:   Number(form.duration_minutes),
      type:               form.type,
      status:             form.status,
      reason:             form.reason.trim() || null,
      receptionist_notes: form.receptionist_notes.trim() || null,
    }]);

    if (insertErr) { setSaveError(insertErr.message); setSaving(false); return; }

    setSaveSuccess(true);
    setSaving(false);
    await loadAppointments();
    setTimeout(() => { setShowAddModal(false); setSaveSuccess(false); }, 1200);
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-emerald-900">Appointments</h1>
            <p className="text-xs sm:text-sm text-emerald-600 mt-0.5">Manage your patient appointments</p>
          </div>
        </div>
        {/* Status legend — wraps gracefully on tablet */}
        <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
          {Object.entries(STATUS_STYLES).map(([status, s]) => (
            <div key={status} className="flex items-center gap-1.5 text-xs sm:text-sm bg-white border border-emerald-100 rounded-lg px-2.5 py-1.5 shadow-sm">
              <span className={`w-2 h-2 rounded-full flex-shrink-0 ${s.dot}`} />
              <span className="text-emerald-700 whitespace-nowrap">{s.label} <span className="font-bold text-emerald-900">({statusCounts[status] ?? 0})</span></span>
            </div>
          ))}
        </div>
      </div>

      {error && <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-amber-800 text-sm">{error}</div>}

      {/* Main layout: always stacked on mobile+tablet, side-by-side on 2xl+ */}
      <div className="flex flex-col 2xl:flex-row gap-4 2xl:gap-6">

        {/* Calendar — full width on mobile+tablet, flex-1 on 2xl+ */}
        <div className="w-full 2xl:flex-1 2xl:min-w-0 bg-white border border-emerald-100 rounded-xl shadow-sm overflow-hidden">
          {/* Toolbar */}
          <div className="flex items-center justify-between px-3 sm:px-5 pt-3 sm:pt-4 pb-2 sm:pb-3 border-b border-emerald-50">
            <div className="flex items-center gap-1 sm:gap-2">
              {(['timeGridDay', 'timeGridWeek', 'dayGridMonth'] as const).map(view => (
                <button key={view} onClick={() => setCurrentView(view)}
                  className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors ${currentView === view ? 'bg-emerald-600 text-white' : 'text-emerald-700 hover:bg-emerald-50'}`}>
                  {view === 'timeGridDay' ? 'Day' : view === 'timeGridWeek' ? 'Week' : 'Month'}
                </button>
              ))}
            </div>
          </div>

          <div className="p-2 sm:p-4">
            <style>{`
              .fc .fc-toolbar-title { font-size:0.9rem; font-weight:600; color:#065f46; }
              .fc .fc-button { display:none; }
              .fc .fc-prev-button, .fc .fc-next-button {
                display:inline-flex; align-items:center; justify-content:center;
                background:#f0fdf4; border:1px solid #bbf7d0; color:#059669;
                border-radius:6px; padding:3px 8px; font-size:13px;
              }
              .fc .fc-prev-button:hover, .fc .fc-next-button:hover { background:#dcfce7; }
              .fc .fc-daygrid-event {
                border-radius:4px; font-size:10px; padding:1px 4px;
                cursor:pointer; font-weight:500; border:none !important;
                white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
              }
              .fc .fc-daygrid-event:hover { filter: brightness(0.92); }
              .fc .fc-timegrid-event {
                border-radius:4px; font-size:10px; cursor:pointer;
                border:none !important; font-weight:500;
              }
              .fc .fc-timegrid-event:hover { filter: brightness(0.92); }
              .fc .fc-event-title { font-size:10px; font-weight:500; overflow:hidden; text-overflow:ellipsis; }
              .fc .fc-event-time { font-size:9px; opacity:0.85; }
              .fc .fc-col-header-cell { background:#f0fdf4; font-size:11px; color:#065f46; font-weight:600; }
              .fc .fc-day-today { background:#f0fdf4 !important; }
              .fc td, .fc th { border-color:#d1fae5 !important; }
              .fc .fc-scrollgrid { border-color:#d1fae5 !important; }
              .fc .fc-daygrid-day-number { color:#065f46; font-size:11px; }
              .fc .fc-daygrid-day:hover .fc-daygrid-day-frame { background:rgba(16,185,129,0.04); }
              @media (max-width: 640px) {
                .fc .fc-toolbar-title { font-size:0.8rem; }
                .fc .fc-daygrid-day-number { font-size:10px; }
                .fc .fc-col-header-cell-cushion { font-size:10px; padding:4px 2px; }
              }
            `}</style>
            {loading ? (
              <div className="flex items-center justify-center h-64 sm:h-[480px] text-emerald-600 text-sm animate-pulse">Loading appointments…</div>
            ) : (
              <FullCalendar
                ref={calendarRef}
                plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
                initialView={currentView}
                headerToolbar={{ left: 'prev,next', center: 'title', right: '' }}
                events={calendarEvents}
                height="auto"
                selectable={false}
                eventClick={({ event }) => {
                  const apt = appointments.find(a => a.id === event.id);
                  if (apt) setSelectedAppointment(apt);
                }}
                dateClick={({ dateStr }) => setSelectedDate(prev => prev === dateStr ? null : dateStr)}
              />
            )}
          </div>
        </div>

        {/* Upcoming — full width below calendar on mobile+tablet, fixed sidebar on 2xl+ */}
        <div className="w-full 2xl:w-72 2xl:flex-shrink-0 flex flex-col gap-3">
          <div className="bg-white border border-emerald-100 rounded-xl shadow-sm overflow-hidden flex-1">
            <div className="px-4 py-3 border-b border-emerald-50 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-emerald-900">{sidebarTitle}</h2>
              {selectedDate && (
                <button onClick={() => setSelectedDate(null)} className="text-xs text-emerald-400 hover:text-emerald-700 transition-colors">Clear</button>
              )}
            </div>

            <div className="2xl:overflow-y-auto 2xl:max-h-[500px]">
              {loading ? (
                <div className="p-4 text-sm text-emerald-600">Loading…</div>
              ) : sidebarAppointments.length === 0 ? (
                <div className="p-6 text-center">
                  <p className="text-sm text-emerald-400">{selectedDate ? 'No appointments on this day.' : 'No upcoming appointments.'}</p>
                </div>
              ) : (
                <>
                  {/* Mobile: horizontal scroll strip */}
                  <div className="flex sm:hidden gap-3 p-3 overflow-x-auto pb-3">
                    {sidebarAppointments.map(apt => {
                      const s = getStatusStyle(apt.status);
                      return (
                        <div key={apt.id}
                          className="flex-shrink-0 w-44 bg-white border border-emerald-100 rounded-xl p-3 shadow-sm cursor-pointer hover:shadow-md transition-shadow"
                          onClick={() => setSelectedAppointment(apt)}>
                          <div className="flex items-center justify-between mb-2">
                            <span className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${s.bg} ${s.text}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
                              {s.label}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-emerald-900 truncate">{apt.patient}</p>
                          <p className="text-xs text-emerald-600 mt-1 capitalize">{apt.type}</p>
                          <p className="text-xs text-emerald-500 mt-0.5">
                            {new Date(apt.time).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Tablet/Desktop: card grid below calendar */}
                  <div className="hidden sm:grid 2xl:hidden grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 p-4">
                    {sidebarAppointments.map(apt => {
                      const s = getStatusStyle(apt.status);
                      return (
                        <div key={apt.id}
                          className="bg-white border border-emerald-100 rounded-xl p-4 shadow-sm cursor-pointer hover:shadow-md transition-shadow"
                          onClick={() => setSelectedAppointment(apt)}>
                          <div className="flex items-center justify-between mb-2">
                            <span className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${s.bg} ${s.text}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
                              {s.label}
                            </span>
                            <span className="text-xs text-emerald-400">{apt.duration}</span>
                          </div>
                          <p className="text-sm font-semibold text-emerald-900 truncate">{apt.patient}</p>
                          <p className="text-xs text-emerald-600 mt-1 capitalize">{apt.type}</p>
                          <p className="text-xs text-emerald-500 mt-1">
                            {new Date(apt.time).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Wide desktop: vertical list sidebar */}
                  <ul className="hidden 2xl:block divide-y divide-emerald-50">
                    {sidebarAppointments.map(apt => {
                      const s = getStatusStyle(apt.status);
                      return (
                        <li key={apt.id} className="px-4 py-3 hover:bg-emerald-50/60 cursor-pointer transition-colors" onClick={() => setSelectedAppointment(apt)}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-emerald-900 truncate">{apt.patient}</p>
                              <p className="text-xs text-emerald-600 mt-0.5">
                                {new Date(apt.time).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                                {' · '}{apt.duration}
                              </p>
                              <p className="text-xs text-emerald-500 capitalize mt-0.5">{apt.type}</p>
                            </div>
                            <span className={`mt-0.5 flex-shrink-0 flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${s.bg} ${s.text}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
                              {s.label}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>
          </div>

          {/* Add Appointment button */}
          <button
            onClick={() => openAddModal(selectedDate ?? undefined)}
            className="w-full flex items-center justify-center gap-2 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-sm font-semibold rounded-xl shadow-sm transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            Add Appointment
          </button>
        </div>
      </div>

      {/* ── Detail Modal ── */}
      {selectedAppointment && (
        <div className="fixed inset-0 bg-black/25 backdrop-blur-[2px] flex items-center justify-center z-50 p-4" onClick={() => setSelectedAppointment(null)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="px-5 py-4" style={{ backgroundColor: getStatusStyle(selectedAppointment.status).event }}>
              <h3 className="text-base font-semibold text-white">Appointment Details</h3>
              <p className="text-white/80 text-sm mt-0.5">{selectedAppointment.patient}</p>
            </div>
            <div className="px-5 py-4 space-y-3">
              {[
                { label: 'Date & Time', value: new Date(selectedAppointment.time).toLocaleString('en-US', { weekday: 'short', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }) },
                { label: 'Duration', value: selectedAppointment.duration },
                { label: 'Type', value: selectedAppointment.type },
              ].map(({ label, value }) => (
                <div key={label} className="flex justify-between text-sm">
                  <span className="text-emerald-500 font-medium">{label}</span>
                  <span className="text-emerald-900 font-medium capitalize">{value}</span>
                </div>
              ))}
              <div className="flex justify-between text-sm items-center">
                <span className="text-emerald-500 font-medium">Status</span>
                <span className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${getStatusStyle(selectedAppointment.status).bg} ${getStatusStyle(selectedAppointment.status).text}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${getStatusStyle(selectedAppointment.status).dot}`} />
                  {getStatusStyle(selectedAppointment.status).label}
                </span>
              </div>
              {selectedAppointment.notes && (
                <div className="pt-2 border-t border-emerald-50">
                  <p className="text-xs font-medium text-emerald-500 mb-1">Notes</p>
                  <p className="text-sm text-emerald-800">{selectedAppointment.notes}</p>
                </div>
              )}
            </div>
            <div className="px-5 pb-5">
              <button className="w-full py-2 bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-emerald-700 transition-colors" onClick={() => setSelectedAppointment(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Add Appointment Modal ── */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-[2px] flex items-end sm:items-center justify-center z-50 p-0 sm:p-4" onClick={() => setShowAddModal(false)}>
          <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl w-full sm:max-w-lg md:max-w-xl overflow-hidden" onClick={e => e.stopPropagation()}>

            {/* Modal header */}
            <div className="flex items-center justify-between px-6 py-4 bg-emerald-600">
              <div>
                <h3 className="text-base font-bold text-white">New Appointment</h3>
                <p className="text-xs text-emerald-100 mt-0.5">Fill in the details to schedule</p>
              </div>
              <button onClick={() => setShowAddModal(false)} className="text-white/70 hover:text-white transition-colors">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Form body */}
            <div className="px-4 sm:px-6 py-4 sm:py-5 space-y-3 sm:space-y-4 overflow-y-auto max-h-[60vh] sm:max-h-[65vh]">

              {/* Patient ID + Doctor ID */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label className="block text-xs font-semibold text-emerald-700 mb-1">Patient ID <span className="text-red-400">*</span></label>
                  <input type="text" placeholder="Patient UUID" value={form.patient_id}
                    onChange={e => handleFormChange('patient_id', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-emerald-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-400 placeholder:text-emerald-300" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-700 mb-1">Doctor ID <span className="text-red-400">*</span></label>
                  <input type="text" placeholder="Doctor UUID" value={form.doctor_id}
                    onChange={e => handleFormChange('doctor_id', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-emerald-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-400 placeholder:text-emerald-300" />
                </div>
              </div>

              {/* Date + Time */}
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label className="block text-xs font-semibold text-emerald-700 mb-1">Date <span className="text-red-400">*</span></label>
                  <input type="date" value={form.appointment_date}
                    onChange={e => handleFormChange('appointment_date', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-emerald-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-400" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-700 mb-1">Time <span className="text-red-400">*</span></label>
                  <input type="time" value={form.appointment_time}
                    onChange={e => handleFormChange('appointment_time', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-emerald-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-400" />
                </div>
              </div>

              {/* Type + Duration */}
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label className="block text-xs font-semibold text-emerald-700 mb-1">Appointment Type</label>
                  <select value={form.type} onChange={e => handleFormChange('type', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-emerald-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-white capitalize">
                    {APPOINTMENT_TYPES.map(t => <option key={t} value={t} className="capitalize">{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-700 mb-1">Duration</label>
                  <select value={form.duration_minutes} onChange={e => handleFormChange('duration_minutes', Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-emerald-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-white">
                    {DURATION_OPTIONS.map(d => <option key={d} value={d}>{d} min</option>)}
                  </select>
                </div>
              </div>

              {/* Status toggle */}
              <div>
                <label className="block text-xs font-semibold text-emerald-700 mb-2">Status</label>
                <div className="flex gap-2">
                  {(['confirmed', 'pending', 'cancelled'] as const).map(s => {
                    const style = getStatusStyle(s);
                    const active = form.status === s;
                    return (
                      <button key={s} type="button" onClick={() => handleFormChange('status', s)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                          active ? `${style.bg} ${style.text} border-current ring-2 ${style.ring}` : 'bg-white text-slate-500 border-slate-200 hover:border-emerald-200'
                        }`}>
                        <span className={`w-2 h-2 rounded-full ${active ? style.dot : 'bg-slate-300'}`} />
                        {style.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Reason */}
              <div>
                <label className="block text-xs font-semibold text-emerald-700 mb-1">Reason / Chief Complaint</label>
                <input type="text" placeholder="e.g. Annual checkup, follow-up on labs…" value={form.reason}
                  onChange={e => handleFormChange('reason', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-emerald-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-400 placeholder:text-emerald-300" />
              </div>

              {/* Receptionist notes */}
              <div>
                <label className="block text-xs font-semibold text-emerald-700 mb-1">Receptionist Notes</label>
                <textarea rows={2} placeholder="Internal notes…" value={form.receptionist_notes}
                  onChange={e => handleFormChange('receptionist_notes', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-emerald-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-400 placeholder:text-emerald-300 resize-none" />
              </div>

              {/* Error / success banners */}
              {saveError && (
                <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg px-3 py-2">
                  <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                  </svg>
                  {saveError}
                </div>
              )}
              {saveSuccess && (
                <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-lg px-3 py-2">
                  <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  Appointment saved! Updating calendar…
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-slate-50 border-t border-emerald-50 flex gap-3 justify-end">
              <button onClick={() => setShowAddModal(false)}
                className="px-4 py-2 text-sm font-medium text-emerald-700 bg-white border border-emerald-200 rounded-lg hover:bg-emerald-50 transition-colors">
                Cancel
              </button>
              <button onClick={handleSave} disabled={saving || saveSuccess}
                className="flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors disabled:opacity-60 disabled:cursor-not-allowed">
                {saving ? (
                  <>
                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                    Saving…
                  </>
                ) : saveSuccess ? (
                  <>
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    Saved!
                  </>
                ) : 'Save Appointment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}