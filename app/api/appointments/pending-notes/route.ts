import { createServerSupabaseClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

type PendingNoteRow = {
  appointment_id: string;
  patient_name: string;
  appointment_type: string;
  appointment_time: string;
};

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get clinic today's date in Manila timezone
    const clinicToday = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Manila",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    // Get today's completed appointments that are missing doctor notes
    const pendingNotesQuery = supabase
      .from("appointments")
      .select(
        "appointment_id, type, appointment_time, patients(first_name), doctor_notes(note_text)",
      )
      .eq("status", "completed")
      .eq("appointment_date", clinicToday)
      .limit(50);

    const { data: pendingNotesList = [] } = await pendingNotesQuery;

    const result = (pendingNotesList || [])
      .filter(
        (apt: any) =>
          !apt.doctor_notes ||
          apt.doctor_notes.length === 0 ||
          apt.doctor_notes.some((note: any) => !note.note_text),
      )
      .map((apt: any) => ({
        appointment_id: apt.appointment_id,
        patient_name: apt.patients?.first_name || "Unknown Patient",
        appointment_type: apt.type,
        appointment_time: apt.appointment_time,
      })) as PendingNoteRow[];

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error fetching pending notes:", error);
    return NextResponse.json(
      { error: "Failed to fetch pending notes" },
      { status: 500 },
    );
  }
}
