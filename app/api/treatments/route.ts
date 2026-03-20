import { createServerSupabaseClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();

    // Get authenticated user
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();

    const {
      appointment_id,
      patient_id,
      doctor_id,
      treatment_name,
      description,
      tooth_codes,
      cost,
      duration_minutes,
      notes,
    } = body;

    // Validate required fields
    if (!appointment_id || !patient_id || !doctor_id || !treatment_name) {
      return NextResponse.json(
        {
          error:
            "Missing required fields: appointment_id, patient_id, doctor_id, treatment_name",
        },
        { status: 400 },
      );
    }

    // Insert treatment record
    const { data, error } = await supabase.from("treatments").insert([
      {
        appointment_id,
        patient_id,
        doctor_id,
        treatment_name,
        description: description || null,
        tooth_codes: tooth_codes || [],
        cost: cost || null,
        duration_minutes: duration_minutes || null,
        notes: notes || null,
        performed_at: new Date().toISOString(),
      },
    ]);

    if (error) {
      console.error("Supabase error:", error);
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message: "Treatment recorded successfully",
      data,
    });
  } catch (err) {
    console.error("API error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 },
    );
  }
}
