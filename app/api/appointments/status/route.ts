import { createServerSupabaseClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";

const ALLOWED_STATUSES = new Set([
  "confirmed",
  "cancelled",
  "scheduled",
  "re_scheduled",
  "in_progress",
  "completed",
  "no_show",
]);

const DB_STATUS_BY_NORMALIZED: Record<string, string> = {
  confirmed: "confirmed",
  cancelled: "cancelled",
  scheduled: "scheduled",
  re_scheduled: "re_scheduled",
  in_progress: "in_progress",
  completed: "completed",
  no_show: "no_show",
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

    const { data: appointment, error: appointmentError } = await supabase
      .from("appointments")
      .select("appointment_id,appointment_date,appointment_time,status")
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

    const appointmentTimestamp = new Date(
      `${appointment.appointment_date}T${appointment.appointment_time}`,
    ).getTime();
    const isFutureAppointment =
      Number.isFinite(appointmentTimestamp) &&
      appointmentTimestamp > Date.now();

    if (
      isFutureAppointment &&
      requestedStatus !== "cancelled" &&
      requestedStatus !== "confirmed"
    ) {
      return NextResponse.json(
        {
          error:
            "For future appointments, only the Confirmed or Cancelled status can be selected.",
        },
        { status: 400 },
      );
    }

    const { error: updateError } = await supabase
      .from("appointments")
      .update({ status: DB_STATUS_BY_NORMALIZED[requestedStatus] })
      .eq("appointment_id", appointmentId);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 400 });
    }

    revalidatePath("/doctor/home");
    revalidatePath("/doctor/appointment");

    return NextResponse.json({
      success: true,
      status: requestedStatus,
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
