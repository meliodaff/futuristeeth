import { createServerSupabaseClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get receptionist_id for the current user
    const { data: receptionistData, error: receptionistError } = await supabase
      .from("receptionists")
      .select("receptionist_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (receptionistError) {
      return NextResponse.json(
        { error: receptionistError.message },
        { status: 400 },
      );
    }

    const receptionistId = receptionistData?.receptionist_id || null;

    const body = await request.json();
    const appointmentId = String(body.appointment_id || "").trim();
    const appointmentDate = String(body.appointment_date || "").trim();
    const appointmentTime = String(body.appointment_time || "").trim();
    const type = String(body.type || "").trim();
    const durationMinutes = Number(body.duration_minutes);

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

    const normalizedTime =
      appointmentTime.length === 5 ? `${appointmentTime}:00` : appointmentTime;
    const proposedTimestamp = new Date(
      `${appointmentDate}T${normalizedTime}`,
    ).getTime();

    const { data: existingAppointment, error: existingAppointmentError } =
      await supabase
        .from("appointments")
        .select(
          "appointment_id,doctor_id,status,appointment_date,appointment_time,duration_minutes,type,reason,receptionist_notes",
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

    const { data: conflictingAppointment, error: conflictError } =
      await supabase
        .from("appointments")
        .select("appointment_id")
        .eq("doctor_id", existingAppointment.doctor_id)
        .eq("appointment_date", appointmentDate)
        .eq("appointment_time", normalizedTime)
        .neq("appointment_id", appointmentId)
        .maybeSingle();

    if (conflictError) {
      return NextResponse.json(
        { error: conflictError.message },
        { status: 400 },
      );
    }

    if (conflictingAppointment) {
      return NextResponse.json(
        {
          error:
            "This doctor already has another appointment scheduled at that date and time.",
        },
        { status: 400 },
      );
    }

    const { error: updateError } = await supabase
      .from("appointments")
      .update({
        appointment_date: appointmentDate,
        appointment_time: normalizedTime,
        duration_minutes: durationMinutes,
        type,
        status: "re_scheduled",
        rescheduled_by: receptionistId,
        rescheduled_at: new Date().toISOString(),
      })
      .eq("appointment_id", appointmentId);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      appointment: {
        appointment_id: appointmentId,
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
