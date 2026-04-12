import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

type UserRow = {
  user_id: string;
  role: "doctor" | "receptionist" | "patient";
};

type DoctorRow = {
  doctor_id: string;
};

type CreatePerioPayload = {
  perioId?: string;
  toothRecordId?: string;
  appointmentId?: string | null;
  pocketDepthMm?: number[];
  bleedingPoints?: boolean[];
  recessionMm?: number[];
  furcationGrade?: number | null;
};

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const patientId = String(searchParams.get("patientId") || "").trim();
    const toothRecordId = String(
      searchParams.get("toothRecordId") || "",
    ).trim();

    const adminSupabase = createAdminSupabaseClient();
    let query = adminSupabase
      .from("perio_records")
      .select(
        "perio_id, display_id, tooth_record_id, appointment_id, recorded_by, pocket_depth_mm, bleeding_points, recession_mm, furcation_grade, recorded_at, tooth_records!inner(tooth_code, patient_id)",
      )
      .order("recorded_at", { ascending: false });

    if (patientId) {
      query = query.eq("tooth_records.patient_id", patientId);
    }

    if (toothRecordId) {
      query = query.eq("tooth_record_id", toothRecordId);
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 },
      );
    }

    return NextResponse.json({ success: true, data: data || [] });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to load perio records",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const adminSupabase = createAdminSupabaseClient();

    const { data: userRow, error: userError } = await adminSupabase
      .from("users")
      .select("user_id, role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (userError) {
      return NextResponse.json(
        { success: false, error: userError.message },
        { status: 400 },
      );
    }

    const currentUser = userRow as UserRow | null;
    if (!currentUser || currentUser.role !== "doctor") {
      return NextResponse.json(
        { success: false, error: "Only doctors can save perio records" },
        { status: 403 },
      );
    }

    const { data: doctorRow, error: doctorError } = await adminSupabase
      .from("doctors")
      .select("doctor_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (doctorError) {
      return NextResponse.json(
        { success: false, error: doctorError.message },
        { status: 400 },
      );
    }

    const doctor = doctorRow as DoctorRow | null;
    if (!doctor?.doctor_id) {
      return NextResponse.json(
        { success: false, error: "Doctor profile not found" },
        { status: 400 },
      );
    }

    const body = (await request.json()) as CreatePerioPayload;
    const perioId = String(body.perioId || "").trim();
    const toothRecordId = String(body.toothRecordId || "").trim();
    const appointmentId = String(body.appointmentId || "").trim();

    if (!toothRecordId) {
      return NextResponse.json(
        { success: false, error: "toothRecordId is required" },
        { status: 400 },
      );
    }

    const pocketDepthMm = Array.isArray(body.pocketDepthMm)
      ? body.pocketDepthMm.filter((v) => Number.isFinite(v))
      : [];
    const bleedingPoints = Array.isArray(body.bleedingPoints)
      ? body.bleedingPoints.map((v) => Boolean(v))
      : [];
    const recessionMm = Array.isArray(body.recessionMm)
      ? body.recessionMm.filter((v) => Number.isFinite(v))
      : [];

    const furcationGrade =
      typeof body.furcationGrade === "number" &&
      Number.isFinite(body.furcationGrade)
        ? body.furcationGrade
        : null;

    const payload = {
      tooth_record_id: toothRecordId,
      appointment_id: appointmentId || null,
      recorded_by: doctor.doctor_id,
      pocket_depth_mm: pocketDepthMm,
      bleeding_points: bleedingPoints,
      recession_mm: recessionMm,
      furcation_grade: furcationGrade,
      updated_at: new Date().toISOString(),
    };

    if (perioId) {
      const { data, error } = await adminSupabase
        .from("perio_records")
        .update(payload)
        .eq("perio_id", perioId)
        .select(
          "perio_id, display_id, tooth_record_id, appointment_id, recorded_by, pocket_depth_mm, bleeding_points, recession_mm, furcation_grade, recorded_at",
        )
        .maybeSingle();

      if (error || !data) {
        return NextResponse.json(
          {
            success: false,
            error: error?.message || "Failed to update perio record",
          },
          { status: 400 },
        );
      }

      return NextResponse.json({ success: true, data });
    }

    const { data, error } = await adminSupabase
      .from("perio_records")
      .insert(payload)
      .select(
        "perio_id, display_id, tooth_record_id, appointment_id, recorded_by, pocket_depth_mm, bleeding_points, recession_mm, furcation_grade, recorded_at",
      )
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(
        {
          success: false,
          error: error?.message || "Failed to create perio record",
        },
        { status: 400 },
      );
    }

    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to save perio record",
      },
      { status: 500 },
    );
  }
}
