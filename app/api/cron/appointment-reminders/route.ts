import { NextRequest, NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { sendAppointmentReminderEmail } from "@/lib/email/mailer";

type RelationRow = {
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  user_id?: string | null;
};

type AppointmentReminderRow = {
  appointment_id: string;
  display_id: string | null;
  appointment_date: string;
  appointment_time: string;
  type: string | null;
  status: string | null;
  patient_id: string | null;
  patients: RelationRow | RelationRow[] | null;
  doctors: RelationRow | RelationRow[] | null;
};

const CLINIC_TIME_ZONE = "Asia/Manila";
const REMINDER_CHANNEL = "email";
const REMINDER_STATUSES = ["confirmed", "re_scheduled"];

function getClinicToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CLINIC_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function pickRelation<T extends Record<string, unknown> | null | undefined>(
  relation: T | T[],
): T | null {
  if (Array.isArray(relation)) {
    return relation[0] || null;
  }

  return relation || null;
}

function toFullName(row: RelationRow | null) {
  return [row?.first_name, row?.last_name]
    .map((value) => String(value || "").trim())
    .filter(Boolean)
    .join(" ")
    .trim();
}

function isAuthorized(request: NextRequest) {
  const cronSecret = String(process.env.CRON_SECRET || "").trim();
  if (!cronSecret) {
    return process.env.NODE_ENV !== "production";
  }

  const authorization = String(request.headers.get("authorization") || "").trim();
  return authorization === `Bearer ${cronSecret}`;
}

export async function GET(request: NextRequest) {
  try {
    if (!isAuthorized(request)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabase = createAdminSupabaseClient();
    const clinicToday = getClinicToday();

    const { data: appointments, error: appointmentError } = await supabase
      .from("appointments")
      .select(
        "appointment_id,display_id,appointment_date,appointment_time,type,status,patient_id,patients(first_name,last_name,email,user_id),doctors(first_name,last_name)",
      )
      .eq("appointment_date", clinicToday)
      .in("status", REMINDER_STATUSES)
      .order("appointment_time", { ascending: true });

    if (appointmentError) {
      return NextResponse.json(
        { error: appointmentError.message },
        { status: 400 },
      );
    }

    const reminderRows = (appointments || []) as AppointmentReminderRow[];
    const summary = {
      appointment_date: clinicToday,
      matched: reminderRows.length,
      sent: 0,
      skipped_already_sent: 0,
      skipped_missing_email: 0,
      failed: 0,
    };

    for (const appointment of reminderRows) {
      const existingReminderResult = await supabase
        .from("appointment_reminders")
        .select("reminder_id")
        .eq("appointment_id", appointment.appointment_id)
        .eq("channel", REMINDER_CHANNEL)
        .limit(1)
        .maybeSingle();

      if (existingReminderResult.error) {
        console.error("[cron/appointment-reminders] reminder lookup failed", {
          appointmentId: appointment.appointment_id,
          error: existingReminderResult.error.message,
        });
      }

      if (existingReminderResult.data) {
        summary.skipped_already_sent += 1;
        continue;
      }

      const patient = pickRelation(appointment.patients);
      const doctor = pickRelation(appointment.doctors);
      const patientName = toFullName(patient);
      const doctorName = toFullName(doctor);
      const recipientEmail = String(patient?.email || "").trim();
      const reminderMessage = `Appointment reminder${appointment.display_id ? ` (${appointment.display_id})` : ""}${patientName ? ` for ${patientName}` : ""} on ${appointment.appointment_date} at ${appointment.appointment_time}.`;

      let emailSuccess = false;
      let emailErrorMessage: string | undefined | null = null;

      if (recipientEmail) {
        const emailResult = await sendAppointmentReminderEmail({
          recipientEmail,
          patientName,
          appointmentDisplayId: appointment.display_id,
          appointmentId: appointment.appointment_id,
          appointmentDate: appointment.appointment_date,
          appointmentTime: appointment.appointment_time,
          appointmentType: appointment.type,
          doctorName,
        });

        emailSuccess = emailResult.success;
        if (!emailResult.success) {
          emailErrorMessage = emailResult.error;
        }
      }

      if (!recipientEmail) {
        summary.skipped_missing_email += 1;
      }

      const { error: insertError } = await supabase.from("appointment_reminders").insert([
        {
          appointment_id: appointment.appointment_id,
          patient_id: appointment.patient_id,
          remind_at: new Date().toISOString(),
          channel: REMINDER_CHANNEL,
          message: reminderMessage,
          is_sent: emailSuccess,
          sent_at: emailSuccess ? new Date().toISOString() : null,
        },
      ]);

      if (insertError) {
        console.error("[cron/appointment-reminders] reminder insert failed", {
          appointmentId: appointment.appointment_id,
          error: insertError.message,
        });
        summary.failed += 1;
        continue;
      }

      if (!recipientEmail) {
        continue;
      }

      if (emailSuccess) {
        summary.sent += 1;
      } else {
        summary.failed += 1;
        console.error("[cron/appointment-reminders] reminder email failed", {
          appointmentId: appointment.appointment_id,
          patientId: appointment.patient_id,
          patientEmail: recipientEmail,
          error: emailErrorMessage,
        });
      }
    }

    return NextResponse.json({ success: true, ...summary });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Internal server error",
      },
      { status: 500 },
    );
  }
}