import { createServerSupabaseClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

type PendingNoteRow = {
  appointment_id: string;
  appointment_date: string;
  patient_name: string;
  patient_display_id?: string | null;
  appointment_display_id?: string | null;
  appointment_type: string;
  appointment_time: string;
};

const capitalizeFirstLetter = (value?: string | null) => {
  if (!value) return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
};

const resolveRelationRow = <T,>(value: T | T[] | null | undefined) =>
  (Array.isArray(value) ? value[0] : value) ?? null;

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: doctorRow, error: doctorError } = await supabase
      .from("doctors")
      .select("doctor_id")
      .eq("user_id", authUser.id)
      .maybeSingle();

    if (doctorError) {
      return NextResponse.json({ error: doctorError.message }, { status: 400 });
    }

    if (!doctorRow?.doctor_id) {
      return NextResponse.json(
        { error: "Doctor profile not found." },
        { status: 403 },
      );
    }

    // Get completed appointments that are missing doctor notes
    const pendingNotesQuery = supabase
      .from("appointments")
      .select(
        "appointment_id, appointment_date, display_id, type, appointment_time, patients(first_name, last_name, display_id), doctor_notes(note_text)",
      )
      .eq("status", "completed")
      .eq("doctor_id", doctorRow.doctor_id)
      .order("appointment_date", { ascending: false })
      .order("appointment_time", { ascending: false })
      .limit(50);

    const { data: pendingNotesList = [] } = await pendingNotesQuery;

    const result = (pendingNotesList || [])
      .filter(
        (apt: any) =>
          !apt.doctor_notes ||
          apt.doctor_notes.length === 0 ||
          apt.doctor_notes.some((note: any) => !note.note_text),
      )
      .map((apt: any) => {
        const patient = resolveRelationRow<{
          first_name?: string | null;
          last_name?: string | null;
          display_id?: string | null;
        }>(apt.patients);

        return {
          appointment_id: apt.appointment_id,
          appointment_date: apt.appointment_date,
          appointment_display_id: String(apt.display_id || "").trim() || null,
          patient_name:
            [
              capitalizeFirstLetter(patient?.first_name),
              capitalizeFirstLetter(patient?.last_name),
            ]
              .filter(Boolean)
              .join(" ") || "Unknown Patient",
          patient_display_id: String(patient?.display_id || "").trim() || null,
          appointment_type: apt.type,
          appointment_time: apt.appointment_time,
        };
      }) as PendingNoteRow[];

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error fetching pending notes:", error);
    return NextResponse.json(
      { error: "Failed to fetch pending notes" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const appointmentId = String(body.appointment_id || "").trim();
    const noteText = String(body.note_text || "").trim();

    if (!appointmentId) {
      return NextResponse.json(
        { error: "Appointment ID is required." },
        { status: 400 },
      );
    }

    if (!noteText) {
      return NextResponse.json(
        { error: "Encounter clinical note is required." },
        { status: 400 },
      );
    }

    const { data: doctorRow, error: doctorError } = await supabase
      .from("doctors")
      .select("doctor_id")
      .eq("user_id", authUser.id)
      .maybeSingle();

    if (doctorError) {
      return NextResponse.json({ error: doctorError.message }, { status: 400 });
    }

    if (!doctorRow?.doctor_id) {
      return NextResponse.json(
        { error: "Doctor profile not found." },
        { status: 403 },
      );
    }

    const { data: appointmentRow, error: appointmentError } = await supabase
      .from("appointments")
      .select("appointment_id, doctor_id, patient_id, status")
      .eq("appointment_id", appointmentId)
      .maybeSingle();

    if (appointmentError) {
      return NextResponse.json(
        { error: appointmentError.message },
        { status: 400 },
      );
    }

    if (!appointmentRow) {
      return NextResponse.json(
        { error: "Appointment not found." },
        { status: 404 },
      );
    }

    if (appointmentRow.doctor_id !== doctorRow.doctor_id) {
      return NextResponse.json(
        { error: "You are not authorized to submit notes for this appointment." },
        { status: 403 },
      );
    }

    const normalizedStatus = String(appointmentRow.status || "").toLowerCase();
    if (normalizedStatus !== "completed") {
      return NextResponse.json(
        { error: "Clinical notes can only be submitted for completed appointments." },
        { status: 400 },
      );
    }

    const { data: existingNotes, error: existingNotesError } = await supabase
      .from("doctor_notes")
      .select("note_id")
      .eq("appointment_id", appointmentId)
      .eq("doctor_id", doctorRow.doctor_id)
      .limit(1);

    if (existingNotesError) {
      return NextResponse.json(
        { error: existingNotesError.message },
        { status: 400 },
      );
    }

    const existingNoteId = existingNotes?.[0]?.note_id;

    if (existingNoteId) {
      const { error: updateError } = await supabase
        .from("doctor_notes")
        .update({ note_text: noteText, is_private: true })
        .eq("note_id", existingNoteId);

      if (updateError) {
        return NextResponse.json({ error: updateError.message }, { status: 400 });
      }
    } else {
      const { error: insertError } = await supabase.from("doctor_notes").insert({
        appointment_id: appointmentId,
        patient_id: appointmentRow.patient_id,
        doctor_id: doctorRow.doctor_id,
        note_text: noteText,
        is_private: true,
      });

      if (insertError) {
        return NextResponse.json({ error: insertError.message }, { status: 400 });
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error submitting pending note:", error);
    return NextResponse.json(
      { error: "Failed to submit note." },
      { status: 500 },
    );
  }
}
