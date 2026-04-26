import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

type NotificationType =
  | "appointment_reminder"
  | "appointment_confirmed"
  | "appointment_cancelled"
  | "new_patient"
  | "prescription_due"
  | "billing_alert"
  | "report_ready"
  | "general";

type AppointmentNotificationInput = {
  appointmentId: string;
  appointmentDisplayId?: string | null;
  patientId?: string | null;
  doctorId?: string | null;
  type: NotificationType;
  title: string;
  message: string;
  patientTitle?: string;
  patientMessage?: string;
  doctorTitle?: string;
  doctorMessage?: string;
};

function formatReference(displayId?: string | null, appointmentId?: string | null) {
  if (displayId && displayId.trim()) return displayId.trim();
  if (appointmentId && appointmentId.trim()) return appointmentId.trim().slice(0, 8);
  return "appointment";
}

function toLabel(value?: string | null) {
  return String(value || "")
    .replaceAll("_", " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatDate(value?: string | null) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const parsed = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!parsed) return raw;
  const year = Number(parsed[1]);
  const month = Number(parsed[2]) - 1;
  const day = Number(parsed[3]);
  const date = new Date(Date.UTC(year, month, day));
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatTime(value?: string | null) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const parsed = raw.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!parsed) return raw;
  const hour = Number(parsed[1]);
  const minute = Number(parsed[2]);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return raw;
  const suffix = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 || 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

function toDoctorStatusPhrase(nextStatus: string) {
  const normalized = String(nextStatus || "").trim().toLowerCase();
  if (normalized === "confirmed") return "is now confirmed";
  if (normalized === "cancelled") return "has been cancelled";
  if (normalized === "re_scheduled") return "has been rescheduled";
  if (normalized === "in_progress") return "is now in progress";
  if (normalized === "completed") return "is now completed";
  if (normalized === "no_show") return "is now marked as no show";
  if (normalized === "pending") return "is now pending";
  return "was updated";
}

export function buildDoctorAppointmentNotificationMessage(input: {
  appointmentDisplayId?: string | null;
  appointmentId?: string | null;
  nextStatus: string;
  patientName?: string | null;
  appointmentDate?: string | null;
  appointmentTime?: string | null;
  appointmentType?: string | null;
}) {
  const reference = formatReference(input.appointmentDisplayId, input.appointmentId);
  const phrase = toDoctorStatusPhrase(input.nextStatus);
  const details: string[] = [];
  const prettyDate = formatDate(input.appointmentDate);
  const prettyTime = formatTime(input.appointmentTime);
  const prettyType = toLabel(input.appointmentType);

  if (input.patientName && input.patientName.trim()) {
    details.push(`Patient: ${input.patientName.trim()}`);
  }
  if (input.appointmentDate && input.appointmentDate.trim()) {
    details.push(`Date: ${prettyDate || input.appointmentDate.trim()}`);
  }
  if (input.appointmentTime && input.appointmentTime.trim()) {
    details.push(`Time: ${prettyTime || input.appointmentTime.trim()}`);
  }
  if (input.appointmentType && input.appointmentType.trim()) {
    details.push(`Type: ${prettyType || input.appointmentType.trim()}`);
  }

  const firstSentence = `You have an appointment (${reference}) that ${phrase}.`;
  if (details.length === 0) return firstSentence;
  return `${firstSentence} ${details.join(" | ")}.`;
}

export function buildAppointmentStatusNotificationCopy(input: {
  appointmentDisplayId?: string | null;
  appointmentId?: string | null;
  previousStatus?: string | null;
  nextStatus: string;
  patientName?: string | null;
  appointmentDate?: string | null;
  appointmentTime?: string | null;
  appointmentType?: string | null;
}) {
  const reference = formatReference(input.appointmentDisplayId, input.appointmentId);
  const nextLabel = toLabel(input.nextStatus) || "Updated";
  const previousLabel = toLabel(input.previousStatus);
  const prettyType = toLabel(input.appointmentType);

  const prettyDate = formatDate(input.appointmentDate);
  const prettyTime = formatTime(input.appointmentTime);

  let type: NotificationType = "general";
  let title = "Appointment Updated";

  if (String(input.nextStatus || "").toLowerCase() === "confirmed") {
    type = "appointment_confirmed";
    title = "Appointment Confirmed";
  } else if (String(input.nextStatus || "").toLowerCase() === "cancelled") {
    type = "appointment_cancelled";
    title = "Appointment Cancelled";
  }

  const message = previousLabel
    ? `${reference} status changed from ${previousLabel} to ${nextLabel}.`
    : `${reference} status changed to ${nextLabel}.`;

  const details: string[] = [];

  if (input.patientName && input.patientName.trim()) {
    details.push(`Patient: ${input.patientName.trim()}`);
  }
  if (input.appointmentDate && input.appointmentDate.trim()) {
    details.push(`Date: ${prettyDate || input.appointmentDate.trim()}`);
  }
  if (input.appointmentTime && input.appointmentTime.trim()) {
    details.push(`Time: ${prettyTime || input.appointmentTime.trim()}`);
  }
  if (input.appointmentType && input.appointmentType.trim()) {
    details.push(`Type: ${prettyType || input.appointmentType.trim()}`);
  }

  const detailedMessage =
    details.length > 0 ? `${message} ${details.join(" | ")}` : message;

  return { type, title, message: detailedMessage };
}

export async function writeAppointmentNotifications(
  supabase: SupabaseClient,
  input: AppointmentNotificationInput,
): Promise<void> {
  const [patientResult, doctorResult] = await Promise.all([
    input.patientId
      ? supabase
          .from("patients")
          .select("user_id")
          .eq("patient_id", input.patientId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    input.doctorId
      ? supabase
          .from("doctors")
          .select("user_id")
          .eq("doctor_id", input.doctorId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (patientResult.error || doctorResult.error) {
    console.error("[notifications] failed to resolve appointment recipients", {
      appointmentId: input.appointmentId,
      patientError: patientResult.error?.message || null,
      doctorError: doctorResult.error?.message || null,
    });
    return;
  }

  const patientUserId = String(patientResult.data?.user_id || "").trim();
  const doctorUserId = String(doctorResult.data?.user_id || "").trim();
  const payload: NotificationInsertRow[] = [];

  if (patientUserId) {
    payload.push({
      user_id: patientUserId,
      type: input.type,
      title: input.patientTitle || input.title,
      message: input.patientMessage || input.message,
      related_id: input.appointmentId,
      related_type: "appointment",
    });
  }

  if (doctorUserId && doctorUserId !== patientUserId) {
    payload.push({
      user_id: doctorUserId,
      type: input.type,
      title: input.doctorTitle || input.title,
      message: input.doctorMessage || input.message,
      related_id: input.appointmentId,
      related_type: "appointment",
    });
  }

  if (payload.length === 0) return;
  await insertNotificationRows(supabase, payload, {
    context: "appointment",
    relatedId: input.appointmentId,
  });
}

type NotificationInsertRow = {
  user_id: string;
  type: NotificationType;
  title: string;
  message: string;
  related_id: string;
  related_type: string;
};

async function insertNotificationRows(
  supabase: SupabaseClient,
  rows: NotificationInsertRow[],
  meta?: { context?: string; relatedId?: string | null },
) {
  if (rows.length === 0) return;

  const { error } = await supabase.from("notifications").insert(rows);
  if (!error) return;

  const shouldRetryAsAdmin =
    process.env.SUPABASE_SECRET_KEY &&
    (error.code === "42501" ||
      /row-level security|permission denied/i.test(error.message));

  if (!shouldRetryAsAdmin) {
    console.error("[notifications] failed to write", {
      context: meta?.context || null,
      relatedId: meta?.relatedId || null,
      message: error.message,
    });
    return;
  }

  const adminSupabase = createAdminSupabaseClient();
  const { error: adminError } = await adminSupabase
    .from("notifications")
    .insert(rows);

  if (!adminError) return;

  console.error("[notifications] failed to write with admin fallback", {
    context: meta?.context || null,
    relatedId: meta?.relatedId || null,
    message: adminError.message,
  });
}

export async function writeRoleNotifications(
  supabase: SupabaseClient,
  input: {
    role: "doctor" | "receptionist" | "patient";
    type: NotificationType;
    title: string;
    message: string;
    relatedId: string;
    relatedType: string;
    excludeUserId?: string | null;
  },
): Promise<void> {
  const { data: users, error } = await supabase
    .from("users")
    .select("user_id")
    .eq("role", input.role)
    .eq("is_active", true);

  if (error) {
    console.error("[notifications] failed to resolve role recipients", {
      role: input.role,
      relatedId: input.relatedId,
      message: error.message,
    });
    return;
  }

  const excluded = String(input.excludeUserId || "").trim();
  const rows: NotificationInsertRow[] = ((users as { user_id?: string }[] | null) ?? [])
    .map((row) => String(row.user_id || "").trim())
    .filter((userId) => Boolean(userId) && userId !== excluded)
    .map((userId) => ({
      user_id: userId,
      type: input.type,
      title: input.title,
      message: input.message,
      related_id: input.relatedId,
      related_type: input.relatedType,
    }));

  await insertNotificationRows(supabase, rows, {
    context: `role:${input.role}`,
    relatedId: input.relatedId,
  });
}
