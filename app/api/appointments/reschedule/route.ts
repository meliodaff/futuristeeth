import { createServerSupabaseClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/data/auditLogs";
import {
  buildAppointmentStatusNotificationCopy,
  buildDoctorAppointmentNotificationMessage,
  writeRoleNotifications,
  writeAppointmentNotifications,
} from "@/lib/data/notifications";
import { sendAppointmentStatusEmail } from "@/lib/email/mailer";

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
    const requestedDoctorId = String(body.doctor_id || "").trim();
    const appointmentDate = String(body.appointment_date || "").trim();
    const appointmentTime = String(body.appointment_time || "").trim();
    const type = String(body.type || "").trim();
    const durationMinutes = Number(body.duration_minutes);
    const validateOnly = Boolean(body.validate_only);
    const rescheduleReason = String(body.reschedule_reason || "").trim();
    const source = String(body.source || "").trim() || "appointments_module";

    if (!appointmentId || !appointmentDate || !appointmentTime || !type) {
      return NextResponse.json(
        {
          error:
            "Missing required fields: appointment_id, appointment_date, appointment_time, and type.",
        },
        { status: 400 },
      );
    }

    if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
      return NextResponse.json(
        { error: "Duration must be a valid positive number." },
        { status: 400 },
      );
    }

    if (!validateOnly && !rescheduleReason) {
      return NextResponse.json(
        { error: "Reschedule reason is required." },
        { status: 400 },
      );
    }

    const normalizedTime =
      appointmentTime.length === 5 ? `${appointmentTime}:00` : appointmentTime;
    const proposedTimestamp = new Date(
      `${appointmentDate}T${normalizedTime}`,
    ).getTime();

    const { data: existingAppointment, error: existingAppointmentError } =
      await supabase
        .from("appointments")
        .select(
          "appointment_id,display_id,patient_id,doctor_id,status,appointment_date,appointment_time,duration_minutes,type,reason,receptionist_notes",
        )
        .eq("appointment_id", appointmentId)
        .maybeSingle();

    if (existingAppointmentError) {
      return NextResponse.json(
        { error: existingAppointmentError.message },
        { status: 400 },
      );
    }

    if (!existingAppointment) {
      return NextResponse.json(
        { error: "Appointment not found." },
        { status: 404 },
      );
    }

    const effectiveDoctorId =
      requestedDoctorId || existingAppointment.doctor_id;

    if (!effectiveDoctorId) {
      return NextResponse.json(
        { error: "Doctor is required for rescheduling." },
        { status: 400 },
      );
    }

    if (
      String(existingAppointment.status || "").toLowerCase() === "completed"
    ) {
      return NextResponse.json(
        { error: "Completed appointments cannot be rescheduled." },
        { status: 400 },
      );
    }

    if (!Number.isFinite(proposedTimestamp) || proposedTimestamp < Date.now()) {
      return NextResponse.json(
        { error: "Appointments cannot be rescheduled to a past date or time." },
        { status: 400 },
      );
    }

    const toMinutes = (value?: string | null) => {
      if (!value) return Number.NaN;
      const [hours, minutes] = value.slice(0, 5).split(":").map(Number);
      if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
        return Number.NaN;
      }
      return hours * 60 + minutes;
    };

    const proposedStart = toMinutes(normalizedTime);
    const proposedEnd = proposedStart + durationMinutes;

    if (!Number.isFinite(proposedStart) || !Number.isFinite(proposedEnd)) {
      return NextResponse.json(
        { error: "Invalid appointment time provided." },
        { status: 400 },
      );
    }

    const { data: slotAppointments, error: slotAppointmentsError } =
      await supabase
        .from("appointments")
        .select("appointment_id,appointment_time,duration_minutes,status")
        .eq("doctor_id", effectiveDoctorId)
        .eq("appointment_date", appointmentDate)
        .neq("appointment_id", appointmentId)
        .in("status", ["pending", "confirmed", "in_progress", "re_scheduled"]);

    if (slotAppointmentsError) {
      return NextResponse.json(
        { error: slotAppointmentsError.message },
        { status: 400 },
      );
    }

    const overlappingAppointments = (slotAppointments || []).filter((row) => {
      const rowStart = toMinutes(String(row.appointment_time || ""));
      const rowDuration = Number(row.duration_minutes || 0);
      const rowEnd = rowStart + rowDuration;

      if (!Number.isFinite(rowStart) || !Number.isFinite(rowEnd)) {
        return false;
      }

      return proposedStart < rowEnd && proposedEnd > rowStart;
    });

    const blockingConflict = overlappingAppointments.find((row) =>
      ["pending", "confirmed", "in_progress", "re_scheduled"].includes(
        String(row.status || "").toLowerCase(),
      ),
    );

    const pendingConflictCount = overlappingAppointments.filter(
      (row) => String(row.status || "").toLowerCase() === "pending",
    ).length;

    if (blockingConflict) {
      const { data: patientData } = await supabase
        .from("patients")
        .select("facebook_link")
        .eq("patient_id", existingAppointment.patient_id)
        .maybeSingle();

      return NextResponse.json(
        {
          available: false,
          conflict: true,
          pending_conflict_count: pendingConflictCount,
          patient_facebook_link: patientData?.facebook_link ?? null,
          error:
            "This time slot is unavailable. It overlaps with an existing active appointment.",
        },
        { status: 400 },
      );
    }

    if (validateOnly) {
      return NextResponse.json({
        success: true,
        available: true,
        pending_conflict_count: pendingConflictCount,
      });
    }

    const { error: updateError } = await supabase
      .from("appointments")
      .update({
        doctor_id: effectiveDoctorId,
        appointment_date: appointmentDate,
        appointment_time: normalizedTime,
        duration_minutes: durationMinutes,
        type,
        status: "re_scheduled",
        rescheduled_by: user.id,
        rescheduled_at: new Date().toISOString(),
        reschedule_reason: rescheduleReason || null,
      })
      .eq("appointment_id", appointmentId);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 400 });
    }

    const { data: actorUser } = await supabase
      .from("users")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    const { data: patientRow } = existingAppointment.patient_id
      ? await supabase
          .from("patients")
          .select("first_name,last_name,email")
          .eq("patient_id", existingAppointment.patient_id)
          .maybeSingle()
      : { data: null };

    const { data: doctorRow } = effectiveDoctorId
      ? await supabase
          .from("doctors")
          .select("first_name,last_name")
          .eq("doctor_id", effectiveDoctorId)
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
      action: "appointment_rescheduled",
      entityType: "appointment",
      entityId: appointmentId,
      actorUserId: user.id,
      actorRole: actorUser?.role || null,
      patientId: existingAppointment.patient_id || null,
      appointmentId,
      severity: "info",
      summary: "Appointment rescheduled",
      metadata: {
        previousDoctorId: existingAppointment.doctor_id,
        previousAppointmentDate: existingAppointment.appointment_date,
        previousAppointmentTime: existingAppointment.appointment_time,
        previousDurationMinutes: existingAppointment.duration_minutes,
        previousType: existingAppointment.type,
        nextDoctorId: effectiveDoctorId,
        nextAppointmentDate: appointmentDate,
        nextAppointmentTime: normalizedTime,
        nextDurationMinutes: durationMinutes,
        nextType: type,
        rescheduleReason,
        source,
      },
    });

    const notificationCopy = buildAppointmentStatusNotificationCopy({
      appointmentId,
      appointmentDisplayId: existingAppointment.display_id,
      previousStatus: existingAppointment.status,
      nextStatus: "re_scheduled",
      patientName,
      appointmentDate: appointmentDate,
      appointmentTime: normalizedTime,
      appointmentType: type,
    });

    await writeAppointmentNotifications(supabase, {
      appointmentId,
      appointmentDisplayId: existingAppointment.display_id,
      patientId: existingAppointment.patient_id || null,
      doctorId: effectiveDoctorId || null,
      type: notificationCopy.type,
      title: notificationCopy.title,
      message: notificationCopy.message,
      patientTitle: "Appointment Rescheduled",
      patientMessage: "Your appointment has been rescheduled.",
      doctorTitle: "Appointment Rescheduled",
      doctorMessage: buildDoctorAppointmentNotificationMessage({
        appointmentId,
        appointmentDisplayId: existingAppointment.display_id,
        nextStatus: "re_scheduled",
        patientName,
        appointmentDate: appointmentDate,
        appointmentTime: normalizedTime,
        appointmentType: type,
      }),
    });

    await writeRoleNotifications(supabase, {
      role: "receptionist",
      type: "general",
      title: "Appointment Rescheduled",
      message: notificationCopy.message,
      relatedId: appointmentId,
      relatedType: "appointment",
      excludeUserId: user.id,
    });

    const patientEmail = String(
      (patientRow as { email?: string | null } | null)?.email || "",
    ).trim();
    if (patientEmail) {
      const emailResult = await sendAppointmentStatusEmail({
        recipientEmail: patientEmail,
        patientName,
        appointmentDisplayId: existingAppointment.display_id,
        appointmentId,
        previousStatus: existingAppointment.status,
        nextStatus: "re_scheduled",
        appointmentDate: appointmentDate,
        appointmentTime: normalizedTime,
        appointmentType: type,
        doctorName,
        rescheduleReason,
      });

      if (!emailResult.success) {
        console.error(
          "[appointments/reschedule] failed to send patient reschedule email",
          {
            appointmentId,
            patientEmail,
            error: emailResult.error,
            details: (emailResult as { details?: string }).details,
          },
        );
      }
    }

    return NextResponse.json({
      success: true,
      available: true,
      pending_conflict_count: pendingConflictCount,
      appointment: {
        appointment_id: appointmentId,
        doctor_id: effectiveDoctorId,
        appointment_date: appointmentDate,
        appointment_time: normalizedTime,
        duration_minutes: durationMinutes,
        type,
        status: "re_scheduled",
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Internal server error",
      },
      { status: 500 },
    );
  }
}
