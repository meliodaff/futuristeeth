// ─── Types ────────────────────────────────────────────────────────────────────

export type AppointmentStatus = 'Confirmed' | 'Pending' | 'Cancelled' | string;

export type AppointmentRecord = {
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

export type AppointmentView = {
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

export type NewAppointmentForm = {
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

export const BLANK_FORM: NewAppointmentForm = {
  patient_id: '',
  doctor_id: '',
  appointment_date: '',
  appointment_time: '',
  duration_minutes: 30,
  type: 'checkup',
  status: 'Pending',
  reason: '',
  receptionist_notes: '',
};

export const APPOINTMENT_TYPES = [
  'checkup', 'follow-up', 'consultation', 'emergency',
  'procedure', 'lab', 'imaging', 'therapy',
];

export const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120];

// ─── Status styles ────────────────────────────────────────────────────────────

export type StatusStyle = {
  bg: string; text: string; dot: string; event: string; ring: string; label: string;
};

export const STATUS_STYLES: Record<string, StatusStyle> = {
  confirmed: { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500', event: '#059669', ring: 'ring-emerald-200', label: 'Confirmed' },
  pending:   { bg: 'bg-amber-50',   text: 'text-amber-700',   dot: 'bg-amber-400',   event: '#f59e0b', ring: 'ring-amber-200',   label: 'Pending'   },
  cancelled: { bg: 'bg-red-50',     text: 'text-red-600',     dot: 'bg-red-400',     event: '#ef4444', ring: 'ring-red-200',     label: 'Cancelled' },
};

// Maps DB enum values (capitalized) to style keys (lowercase)
export const DB_STATUS_VALUES = ['Confirmed', 'Pending', 'Cancelled'] as const;
export type DBStatus = typeof DB_STATUS_VALUES[number];

export const getStatusStyle = (status: string) =>
  STATUS_STYLES[status?.toLowerCase()] ?? {
    bg: 'bg-slate-50', text: 'text-slate-600', dot: 'bg-slate-400',
    event: '#94a3b8', ring: 'ring-slate-200', label: status,
  };

// ─── Helpers ──────────────────────────────────────────────────────────────────

export const formatPatientDisplay = (id: string) => `Patient ${id.slice(0, 8)}`;

export const toViewAppointment = (r: AppointmentRecord): AppointmentView => ({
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