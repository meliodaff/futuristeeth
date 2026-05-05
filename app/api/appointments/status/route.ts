import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getClinicDateTime } from "@/lib/date/clinicTime";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { writeAuditLog } from "@/lib/data/auditLogs";
import {
  buildAppointmentStatusNotificationCopy,
  buildDoctorAppointmentNotificationMessage,
  writeRoleNotifications,
  writeAppointmentNotifications,
} from "@/lib/data/notifications";
import { sendAppointmentStatusEmail } from "@/lib/email/mailer";

const ALLOWED_STATUSES = new Set([
  "confirmed",
  "cancelled",
  "pending",
  "re_scheduled",
  "in_progress",
  "completed",
  "no_show",
]);

const DB_STATUS_BY_NORMALIZED: Record<string, string> = {
  confirmed: "confirmed",
  cancelled: "cancelled",
  pending: "pending",
  re_scheduled: "re_scheduled",
  in_progress: "in_progress",
  completed: "completed",
  no_show: "no_show",
};

type SlotAppointmentRow = {
  appointment_id: string;
  status: string | null;
};

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const appointmentId = String(body.appointment_id || "").trim();
    const requestedStatus = String(body.status || "")
      .trim()
      .toLowerCase();
    const source = String(body.source || "").trim() || "appointments_module";
    const cancellationReason = String(body.cancellation_reason || "").trim();

    if (!appointmentId || !requestedStatus) {
      return NextResponse.json(
        { error: "Missing required fields: appointment_id and status." },
        { status: 400 },
      );
    }

    if (!ALLOWED_STATUSES.has(requestedStatus)) {
      return NextResponse.json(
        { error: "Invalid appointment status." },
        { status: 400 },
      );
    }

    if (requestedStatus === "cancelled" && !cancellationReason) {
      return NextResponse.json(
        { error: "Cancellation reason is required." },
        { status: 400 },
      );
    }

    const { data: appointment, error: appointmentError } = await supabase
      .from("appointments")
      .select(
        "appointment_id,display_id,doctor_id,patient_id,appointment_date,appointment_time,type,status",
      )
      .eq("appointment_id", appointmentId)
      .maybeSingle();

    if (appointmentError) {
      return NextResponse.json(
        { error: appointmentError.message },
        { status: 400 },
      );
    }

    if (!appointment) {
      return NextResponse.json(
        { error: "Appointment not found." },
        { status: 404 },
      );
    }

    const appointmentDateTime = getClinicDateTime(
      appointment.appointment_date,
      appointment.appointment_time,
    );
    const appointmentTimestamp = appointmentDateTime
      ? appointmentDateTime.getTime()
      : Number.NaN;
    const nowTimestamp = Date.now();
    const windowStartTimestamp = appointmentTimestamp - 15 * 60 * 1000;
    const isFutureAppointment =
      Number.isFinite(appointmentTimestamp) &&
      appointmentTimestamp > nowTimestamp;

    const isPreStartWindowStatus =
      requestedStatus === "in_progress" || requestedStatus === "no_show";

    if (
      isFutureAppointment &&
      isPreStartWindowStatus &&
      nowTimestamp < windowStartTimestamp
    ) {
      const minutesBeforeWindow =
        (windowStartTimestamp - nowTimestamp) / (60 * 1000);

      return NextResponse.json(
        {
          error: `Appointment window opens in ${Math.ceil(minutesBeforeWindow)} minutes.`,
        },
        { status: 400 },
      );
    }

    if (
      isFutureAppointment &&
      requestedStatus !== "cancelled" &&
      requestedStatus !== "confirmed" &&
      !isPreStartWindowStatus
    ) {
      return NextResponse.json(
        {
          error:
            "For future appointments, only the Confirmed or Cancelled status can be selected.",
        },
        { status: 400 },
      );
    }

    let autoCancelledConflicts = 0;

    if (requestedStatus === "confirmed") {
      const { data: sameSlotAppointments, error: sameSlotError } =
        await supabase
          .from("appointments")
          .select("appointment_id,status")
          .eq("doctor_id", appointment.doctor_id)
          .eq("appointment_date", appointment.appointment_date)
          .eq("appointment_time", appointment.appointment_time)
          .neq("appointment_id", appointmentId);

      if (sameSlotError) {
        return NextResponse.json(
          { error: sameSlotError.message },
          { status: 400 },
        );
      }

      const slotRows = (sameSlotAppointments || []) as SlotAppointmentRow[];
      const blockingStatuses = new Set([
        "confirmed",
        "in_progress",
        "re_scheduled",
      ]);
      const hasBlockingConflict = slotRows.some((row) =>
        blockingStatuses.has(String(row.status || "").toLowerCase()),
      );

      if (hasBlockingConflict) {
        return NextResponse.json(
          {
            conflict: true,
            error:
              "This schedule slot already has an active appointment. Please reschedule the selected appointment.",
          },
          { status: 409 },
        );
      }

      const pendingConflictIds = slotRows
        .filter((row) => String(row.status || "").toLowerCase() === "pending")
        .map((row) => row.appointment_id)
        .filter(Boolean);

      if (pendingConflictIds.length > 0) {
        const { error: cancelConflictsError } = await supabase
          .from("appointments")
          .update({
            status: "cancelled",
            cancelled_by: user.id,
            cancelled_at: new Date().toISOString(),
            cancellation_reason:
              "Auto-cancelled due to another appointment confirmation in the same slot.",
          })
          .in("appointment_id", pendingConflictIds);

        if (cancelConflictsError) {
          return NextResponse.json(
            { error: cancelConflictsError.message },
            { status: 400 },
          );
        }

        autoCancelledConflicts = pendingConflictIds.length;
      }
    }

    const nextStatusValue = DB_STATUS_BY_NORMALIZED[requestedStatus];
    const updatePayload: Record<string, string | null> = {
      status: nextStatusValue,
    };

    if (requestedStatus === "cancelled") {
      updatePayload.cancelled_by = user.id;
      updatePayload.cancelled_at = new Date().toISOString();
      updatePayload.cancellation_reason = cancellationReason;
    }

    const { error: updateError } = await supabase
      .from("appointments")
      .update(updatePayload)
      .eq("appointment_id", appointmentId);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 400 });
    }

    const { data: actorUser } = await supabase
      .from("users")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    const { data: patientRow } = appointment.patient_id
      ? await supabase
          .from("patients")
          .select("first_name,last_name,email")
          .eq("patient_id", appointment.patient_id)
          .maybeSingle()
      : { data: null };

    const { data: doctorRow } = appointment.doctor_id
      ? await supabase
          .from("doctors")
          .select("first_name,last_name")
          .eq("doctor_id", appointment.doctor_id)
          .maybeSingle()
      : { data: null };

    const patientName = [patientRow?.first_name, patientRow?.last_name]
      .map((value) => String(value || "").trim())
      .filter(Boolean)
      .join(" ")
      .trim();

    const doctorName = [doctorRow?.first_name, doctorRow?.last_name]
      .map((value) => String(value || "").trim())
      .filter(Boolean)
      .join(" ")
      .trim();

    await writeAuditLog(supabase, {
      action: "appointment_status_changed",
      entityType: "appointment",
      entityId: appointmentId,
      actorUserId: user.id,
      actorRole: actorUser?.role || null,
      patientId: appointment.patient_id || null,
      appointmentId,
      severity: "info",
      summary: `Appointment status changed to ${DB_STATUS_BY_NORMALIZED[requestedStatus]}`,
      metadata: {
        appointmentDisplayId: appointment.display_id,
        previousStatus: appointment.status,
        nextStatus: DB_STATUS_BY_NORMALIZED[requestedStatus],
        appointmentDate: appointment.appointment_date,
        appointmentTime: appointment.appointment_time,
        autoCancelledConflicts,
        source,
      },
    });

    const notificationCopy = buildAppointmentStatusNotificationCopy({
      appointmentId,
      appointmentDisplayId: appointment.display_id,
      previousStatus: appointment.status,
      nextStatus: DB_STATUS_BY_NORMALIZED[requestedStatus],
      patientName,
      appointmentDate: appointment.appointment_date,
      appointmentTime: appointment.appointment_time,
      appointmentType: appointment.type,
    });

    await writeAppointmentNotifications(supabase, {
      appointmentId,
      appointmentDisplayId: appointment.display_id,
      patientId: appointment.patient_id || null,
      doctorId: appointment.doctor_id || null,
      type: notificationCopy.type,
      title: notificationCopy.title,
      message: notificationCopy.message,
      patientTitle:
        requestedStatus === "confirmed"
          ? "Appointment Confirmed"
          : requestedStatus === "cancelled"
            ? "Appointment Cancelled"
            : "Appointment Updated",
      patientMessage:
        requestedStatus === "confirmed"
          ? "Your appointment is confirmed."
          : requestedStatus === "cancelled"
            ? "Your appointment has been cancelled."
            : "Your appointment details were updated.",
      doctorTitle: "Appointment Update",
      doctorMessage: buildDoctorAppointmentNotificationMessage({
        appointmentId,
        appointmentDisplayId: appointment.display_id,
        nextStatus: DB_STATUS_BY_NORMALIZED[requestedStatus],
        patientName,
        appointmentDate: appointment.appointment_date,
        appointmentTime: appointment.appointment_time,
        appointmentType: appointment.type,
      }),
    });

    await writeRoleNotifications(supabase, {
      role: "receptionist",
      type:
        requestedStatus === "confirmed"
          ? "appointment_confirmed"
          : requestedStatus === "cancelled"
            ? "appointment_cancelled"
            : "general",
      title:
        requestedStatus === "confirmed"
          ? "Appointment Confirmed"
          : requestedStatus === "cancelled"
            ? "Appointment Cancelled"
            : "Appointment Updated",
      message: notificationCopy.message,
      relatedId: appointmentId,
      relatedType: "appointment",
      excludeUserId: user.id,
    });

    const patientEmail = String((patientRow as { email?: string | null } | null)?.email || "").trim();
    if (patientEmail && requestedStatus !== "in_progress") {
      const emailResult = await sendAppointmentStatusEmail({
        recipientEmail: patientEmail,
        patientName,
        appointmentDisplayId: appointment.display_id,
        appointmentId,
        previousStatus: appointment.status,
        nextStatus: DB_STATUS_BY_NORMALIZED[requestedStatus],
        cancellationReason,
        appointmentDate: appointment.appointment_date,
        appointmentTime: appointment.appointment_time,
        appointmentType: appointment.type,
        doctorName,
      });

      if (!emailResult.success) {
        console.error("[appointments/status] failed to send patient status email", {
          appointmentId,
          patientId: appointment.patient_id,
          error: emailResult.error,
          details: "details" in emailResult ? emailResult.details : undefined,
        });
      }
    }

    revalidatePath("/doctor/home");
    revalidatePath("/doctor/appointment");
    revalidatePath("/receptionist/home");
    revalidatePath("/receptionist/appointment");

    const response = NextResponse.json({
      success: true,
      status: requestedStatus,
      auto_cancelled_conflicts: autoCancelledConflicts,
    });

    response.cookies.set("home_refresh_key", Date.now().toString(), {
      path: "/",
      sameSite: "lax",
      httpOnly: false,
      maxAge: 60 * 60 * 24,
    });

    return response;
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Internal server error",
      },
      { status: 500 },
    );
  }
}
