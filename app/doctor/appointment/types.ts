// ─── Types ────────────────────────────────────────────────────────────────────

export type AppointmentStatus =
  | "confirmed"
  | "cancelled"
  | "pending"
  | "re_scheduled"
  | "in_progress"
  | "completed"
  | "no_show"
  | string;

export type AppointmentRecord = {
  display_id: string;
  appointment_id: string;
  patient_id: string;
  doctor_id: string;
  booked_by?: string | null;
  cancelled_by?: string | null;
  cancelledBy?: string;
  cancelled_at?: string | null;
  cancellation_reason?: string | null;
  rescheduled_by?: string | null;
  rescheduledBy?: string; // Enriched field added by client
  rescheduled_at?: string | null;
  reschedule_reason?: string | null;
  appointment_date: string;
  appointment_time: string;
  duration_minutes: number;
  type: string;
  status: AppointmentStatus;
  reason?: string | null;
  receptionist_notes?: string | null;
  patients?:
    | {
        first_name: string;
        last_name: string;
        user_id?: string | null;
        phone?: string | null;
        facebook_link?: string | null;
      }
    | {
        first_name: any;
        last_name: any;
        user_id?: any;
        phone?: any;
        facebook_link?: any;
      }[]
    | null;
  doctors?: {
    first_name: string;
    last_name: string;
  } | null;
  receptionists?: {
    first_name: string;
    last_name: string;
  } | null;
};

export type AppointmentView = {
  display_id: string;
  id: string;
  appointment_id: string;
  patient: string;
  patientId: string;
  patient_id: string;
  patientPhone?: string;
  facebookLink?: string;
  doctor_id: string;
  doctor: string;
  receptionist: string;
  cancelledBy?: string;
  cancelledAt?: string;
  cancellationReason?: string;
  rescheduledBy?: string;
  rescheduledAt?: string;
  rescheduleReason?: string;
  rescheduleReason?: string;
  appointmentDate: string;
  appointmentTime: string;
  time: string;
  duration: string;
  durationMinutes: number;
  type: string; // raw DB value e.g. "root_canal"
  typeLabel: string; // formatted label e.g. "Root Canal"
  status: string; // normalized lowercase key e.g. "in_progress"
  statusLabel: string; // human-readable label e.g. "In Progress"
  reason?: string;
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

export const DEFAULT_DOCTOR_ID = "57233ea2-91f2-4238-a5f4-1f4cca609575";

// ─── Constants ────────────────────────────────────────────────────────────────

export const BLANK_FORM: NewAppointmentForm = {
  patient_id: "",
  doctor_id: DEFAULT_DOCTOR_ID,
  appointment_date: "",
  appointment_time: "",
  duration_minutes: 30,
  type: "checkup",
  status: "pending",
  reason: "",
  receptionist_notes: "",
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
  "walk_in",
  "other",
];

export const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120];

// ─── Status styles ────────────────────────────────────────────────────────────
// Color reference:

//   pending     #3B82F6  — Waiting for confirmation    (blue)
//   confirmed   #06B6D4  — Approved & ready            (cyan)
//   in_progress #F97316  — Ongoing treatment
//   completed   #22C55E  — Finished successfully
//   cancelled   #EF4444  — Appointment canceled
//   no_show     #6B7280  — Patient absent

export type StatusStyle = {
  bg: string;
  text: string;
  dot: string;
  event: string;
  ring: string;
  label: string;
};

export const STATUS_STYLES: Record<string, StatusStyle> = {
  pending: {
    bg: "bg-blue-50",
    text: "text-blue-700",
    dot: "bg-blue-500",
    event: "#3B82F6",
    ring: "ring-blue-200",
    label: "Pending",
  },
  re_scheduled: {
    bg: "bg-violet-50",
    text: "text-violet-700",
    dot: "bg-violet-500",
    event: "#8B5CF6",
    ring: "ring-violet-200",
    label: "Re Scheduled",
  },
  confirmed: {
    bg: "bg-cyan-50",
    text: "text-cyan-700",
    dot: "bg-cyan-500",
    event: "#06B6D4",
    ring: "ring-cyan-200",
    label: "Confirmed",
  },
  in_progress: {
    bg: "bg-orange-50",
    text: "text-orange-700",
    dot: "bg-orange-500",
    event: "#F97316",
    ring: "ring-orange-200",
    label: "In Progress",
  },
  completed: {
    bg: "bg-green-50",
    text: "text-green-700",
    dot: "bg-green-500",
    event: "#22C55E",
    ring: "ring-green-200",
    label: "Completed",
  },
  cancelled: {
    bg: "bg-red-50",
    text: "text-red-700",
    dot: "bg-red-500",
    event: "#EF4444",
    ring: "ring-red-200",
    label: "Cancelled",
  },
  no_show: {
    bg: "bg-gray-50",
    text: "text-gray-600",
    dot: "bg-gray-400",
    event: "#6B7280",
    ring: "ring-gray-200",
    label: "No Show",
  },
};

export const DB_STATUS_VALUES = [
  "confirmed",
  "cancelled",
  "pending",
  "in_progress",
  "completed",
  "no_show",
] as const;
export type DBStatus = (typeof DB_STATUS_VALUES)[number];

export const getStatusStyle = (status: string): StatusStyle =>
  STATUS_STYLES[status?.toLowerCase()] ?? {
    bg: "bg-slate-50",
    text: "text-slate-600",
    dot: "bg-slate-400",
    event: "#94a3b8",
    ring: "ring-slate-200",
    label: status ?? "Unknown",
  };

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Converts any snake_case or underscore string into Title Case.
 * e.g. "root_canal" → "Root Canal"
 *      "in_progress" → "In Progress"
 *      "checkup"    → "Checkup"
 */
export const formatLabel = (value?: string | null): string => {
  if (!value) return "";
  const normalizedValue =
    value.trim().toLowerCase() === "root_canall" ? "root_canal" : value;
  const label = {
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
  }[normalizedValue];
  if (label) return label;
  return normalizedValue
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

export const formatPatientDisplay = (
  firstName?: string | null,
  lastName?: string | null,
  fallbackId?: string,
): string => {
  if (firstName || lastName)
    return `${firstName ?? ""} ${lastName ?? ""}`.trim();
  return fallbackId ? `Patient ${fallbackId.slice(0, 8)}` : "Unknown Patient";
};

const extractPatient = (patients: AppointmentRecord["patients"]) => {
  if (!patients)
    return {
      first_name: null,
      last_name: null,
      user_id: null,
      phone: null,
      facebook_link: null,
    };
  if (Array.isArray(patients)) {
    const p = patients[0];
    return {
      first_name: p?.first_name ?? null,
      last_name: p?.last_name ?? null,
      user_id: p?.user_id ?? null,
      phone: p?.phone ?? null,
      facebook_link: p?.facebook_link ?? null,
    };
  }
  return {
    first_name: patients.first_name,
    last_name: patients.last_name,
    user_id: patients.user_id ?? null,
    phone: patients.phone ?? null,
    facebook_link: patients.facebook_link ?? null,
  };
};

const getBookedByName = (r: AppointmentRecord): string => {
  if (!r.booked_by) return "Unassigned";

  // Try receptionist first (most common case per schema)
  const receptionistData = Array.isArray(r.receptionists)
    ? r.receptionists[0]
    : r.receptionists;
  if (receptionistData?.first_name || receptionistData?.last_name) {
    return (
      `${receptionistData.first_name ?? ""} ${receptionistData.last_name ?? ""}`.trim() ||
      "Unassigned"
    );
  }

  // Fall back to doctor if receptionist data not found (booked_by might be doctor_id)
  const doctorData = Array.isArray(r.doctors) ? r.doctors[0] : r.doctors;
  if (doctorData?.first_name || doctorData?.last_name) {
    return (
      `${doctorData.first_name ?? ""} ${doctorData.last_name ?? ""}`.trim() ||
      "Unassigned"
    );
  }

  return "Unassigned";
};

export const toViewAppointment = (r: AppointmentRecord): AppointmentView => {
  const { first_name, last_name, phone, facebook_link } = extractPatient(
    r.patients,
  );
  const doctorData = Array.isArray(r.doctors) ? r.doctors[0] : r.doctors;
  const doctorFirstName = doctorData?.first_name ?? "";
  const doctorLastName = doctorData?.last_name ?? "";
  const doctorName =
    `${doctorFirstName} ${doctorLastName}`.trim() || "Unassigned";

  const statusKey = r.status?.toLowerCase() ?? "";
  const statusLabel = getStatusStyle(statusKey).label;

  const rescheduledAtDate = r.rescheduled_at
    ? new Date(r.rescheduled_at).toLocaleString()
    : undefined;
  const cancelledAtDate = r.cancelled_at
    ? new Date(r.cancelled_at).toLocaleString()
    : undefined;

  return {
    display_id: r.display_id,
    id: r.appointment_id,
    appointment_id: r.appointment_id,
    patient: formatPatientDisplay(first_name, last_name, r.patient_id),
    patientId: r.patient_id,
    patient_id: r.patient_id,
    patientPhone: typeof phone === "string" ? phone.trim() : "",
    facebookLink: typeof facebook_link === "string" ? facebook_link.trim() : "",
    doctor_id: r.doctor_id,
    doctor: doctorName,
    receptionist: getBookedByName(r),
    cancelledBy: r.cancelledBy,
    cancelledAt: cancelledAtDate,
    cancellationReason: r.cancellation_reason ?? undefined,
    rescheduledBy: r.rescheduledBy,
    rescheduledAt: rescheduledAtDate,
    rescheduleReason: r.reschedule_reason ?? undefined,
    appointmentDate: r.appointment_date,
    appointmentTime: String(r.appointment_time || "").slice(0, 5),
    time: new Date(`${r.appointment_date}T${r.appointment_time}`).toISOString(),
    duration: `${r.duration_minutes} min`,
    durationMinutes: r.duration_minutes,
    type: r.type,
    typeLabel: formatLabel(r.type), // "root_canal" → "Root Canal"
    status: statusKey,
    statusLabel,
    reason: r.reason ?? undefined,
    notes: r.reason ?? r.receptionist_notes ?? undefined,
  };
};
