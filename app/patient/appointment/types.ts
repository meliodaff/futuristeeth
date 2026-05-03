export type AppointmentStatus =
  | "pending"
  | "confirmed"
  | "cancelled"
  | "in_progress"
  | "completed"
  | "no_show"
  | "re_scheduled";

export type PatientAppointmentRecord = {
  display_id: string;
  appointment_id: string;
  patient_id: string;
  doctor_id: string;
  booked_by?: string | null;
  appointment_date: string;
  appointment_time: string;
  duration_minutes: number;
  type: string;
  status: AppointmentStatus;
  reason?: string | null;
  cancelled_by?: string | null;
  cancelled_at?: string | null;
  cancellation_reason?: string | null;
  rescheduled_by?: string | null;
  rescheduled_at?: string | null;
  reschedule_reason?: string | null;
  doctors?:
    | {
        first_name: string;
        last_name: string;
      }
    | {
        first_name: string;
        last_name: string;
      }[]
    | null;
};

export type PatientAppointmentView = {
  display_id: string;
  appointment_id: string;
  patient_id: string;
  doctor_id: string;
  doctor: string;
  appointment_date: string;
  appointment_time: string;
  duration: string;
  durationMinutes: number;
  type: string;
  typeLabel: string;
  status: AppointmentStatus;
  statusLabel: string;
  reason?: string | null;
  cancelledByUserId?: string | null;
  cancelledByLabel?: string | null;
  cancelledAt?: string | null;
  cancellationReason?: string | null;
  rescheduledByUserId?: string | null;
  rescheduledByLabel?: string | null;
  rescheduledAt?: string | null;
  rescheduleReason?: string | null;
};

export type BookAppointmentForm = {
  doctor_id: string;
  appointment_date: string;
  appointment_time: string;
  duration_minutes: number;
  type: string;
  reason: string;
};

export const BLANK_FORM: BookAppointmentForm = {
  doctor_id: "",
  appointment_date: "",
  appointment_time: "",
  duration_minutes: 30,
  type: "checkup",
  reason: "",
};

export const APPOINTMENT_TYPES = [
  "checkup",
  "dental_cleaning",
  "dental_filling",
  "tooth_extraction",
  "root_canal_therapy",
  "esthetic_cosmetic_dentistry",
  "crown_fixed_bridges",
  "orthodontics_braces",
  "dentures",
  "whitening",
  "implant",
  "veneer",
  "other",
];

export const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120];

export type StatusStyle = {
  bg: string;
  text: string;
  dot: string;
  ring: string;
  label: string;
};

export const STATUS_STYLES: Record<AppointmentStatus, StatusStyle> = {
  pending: {
    bg: "bg-blue-50",
    text: "text-blue-700",
    dot: "bg-blue-500",
    ring: "ring-blue-200",
    label: "Pending",
  },
  confirmed: {
    bg: "bg-cyan-50",
    text: "text-cyan-700",
    dot: "bg-cyan-500",
    ring: "ring-cyan-200",
    label: "Confirmed",
  },
  in_progress: {
    bg: "bg-orange-50",
    text: "text-orange-700",
    dot: "bg-orange-500",
    ring: "ring-orange-200",
    label: "In Progress",
  },
  completed: {
    bg: "bg-green-50",
    text: "text-green-700",
    dot: "bg-green-500",
    ring: "ring-green-200",
    label: "Completed",
  },
  cancelled: {
    bg: "bg-red-50",
    text: "text-red-700",
    dot: "bg-red-500",
    ring: "ring-red-200",
    label: "Cancelled",
  },
  no_show: {
    bg: "bg-gray-50",
    text: "text-gray-600",
    dot: "bg-gray-400",
    ring: "ring-gray-200",
    label: "No Show",
  },
  re_scheduled: {
    bg: "bg-violet-50",
    text: "text-violet-700",
    dot: "bg-violet-500",
    ring: "ring-violet-200",
    label: "Rescheduled",
  },
};

const APPOINTMENT_TYPE_LABELS: Record<string, string> = {
  cleaning: "Dental Cleaning",
  filling: "Dental Filling",
  extraction: "Tooth Extraction",
  root_canal: "Root Canal Therapy",
  orthodontics: "Orthodontics / Braces",
  crown: "Crown / Fixed Bridges",
  dental_cleaning: "Dental Cleaning",
  dental_filling: "Dental Filling",
  tooth_extraction: "Tooth Extraction",
  root_canal_therapy: "Root Canal Therapy",
  esthetic_cosmetic_dentistry: "Esthetic / Cosmetic Dentistry",
  crown_fixed_bridges: "Crown / Fixed Bridges",
  orthodontics_braces: "Orthodontics / Braces",
};

export const formatLabel = (value?: string | null): string => {
  if (!value) return "";
  const normalizedValue =
    value.trim().toLowerCase() === "root_canall" ? "root_canal" : value;
  if (APPOINTMENT_TYPE_LABELS[normalizedValue]) {
    return APPOINTMENT_TYPE_LABELS[normalizedValue];
  }
  return normalizedValue
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

export const getStatusStyle = (
  status: AppointmentStatus | string,
): StatusStyle =>
  STATUS_STYLES[status as AppointmentStatus] ?? {
    bg: "bg-slate-50",
    text: "text-slate-600",
    dot: "bg-slate-400",
    ring: "ring-slate-200",
    label: status ?? "Unknown",
  };

export const toViewAppointment = (
  r: PatientAppointmentRecord,
): PatientAppointmentView => {
  const doctorData = Array.isArray(r.doctors) ? r.doctors[0] : r.doctors;
  const doctorName = doctorData
    ? `${doctorData.first_name} ${doctorData.last_name}`.trim()
    : "Unassigned";

  return {
    display_id: r.display_id,
    appointment_id: r.appointment_id,
    patient_id: r.patient_id,
    doctor_id: r.doctor_id,
    doctor: doctorName,
    appointment_date: r.appointment_date,
    appointment_time: r.appointment_time,
    duration: `${r.duration_minutes} min`,
    durationMinutes: r.duration_minutes,
    type: r.type,
    typeLabel: formatLabel(r.type),
    status: r.status,
    statusLabel: getStatusStyle(r.status).label,
    reason: r.reason,
    cancelledByUserId: r.cancelled_by || null,
    cancelledByLabel: null,
    cancelledAt: r.cancelled_at || null,
    cancellationReason: r.cancellation_reason || null,
    rescheduledByUserId: r.rescheduled_by || null,
    rescheduledByLabel: null,
    rescheduledAt: r.rescheduled_at || null,
    rescheduleReason: r.reschedule_reason || null,
  };
};
