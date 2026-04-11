import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

type CreatePrescriptionPayload = {
  patientId?: string;
  medicationName?: string;
  dosage?: string;
  frequency?: string;
  duration?: string;
  quantity?: number;
  instructions?: string;
  notes?: string | null;
  status?: string;
};

type UserRow = {
  user_id: string;
  role: "doctor" | "receptionist" | "patient";
};

type DoctorRow = {
  doctor_id: string;
};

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

    const body = (await request.json()) as CreatePrescriptionPayload;

    const patientId = String(body.patientId || "").trim();
    const medicationName = String(body.medicationName || "").trim();
    const dosage = String(body.dosage || "").trim();
    const frequency = String(body.frequency || "").trim();
    const duration = String(body.duration || "").trim();
    const instructions = String(body.instructions || "").trim();
    const status = String(body.status || "active")
      .trim()
      .toLowerCase();

    const quantityRaw = body.quantity;
    const quantity =
      typeof quantityRaw === "number"
        ? quantityRaw
        : Number(String(quantityRaw || "").trim());

    if (
      !patientId ||
      !medicationName ||
      !dosage ||
      !frequency ||
      !duration ||
      !instructions
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "patientId, medicationName, dosage, frequency, duration, and instructions are required",
        },
        { status: 400 },
      );
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
      return NextResponse.json(
        {
          success: false,
          error: "quantity must be a valid number greater than zero",
        },
        { status: 400 },
      );
    }

    if (!["active", "completed", "cancelled"].includes(status)) {
      return NextResponse.json(
        {
          success: false,
          error: "status must be active, completed, or cancelled",
        },
        { status: 400 },
      );
    }

    const adminSupabase = createAdminSupabaseClient();

    const { data: userRow, error: userRowError } = await adminSupabase
      .from("users")
      .select("user_id, role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (userRowError) {
      return NextResponse.json(
        { success: false, error: userRowError.message },
        { status: 400 },
      );
    }

    const currentUser = userRow as UserRow | null;
    if (!currentUser || currentUser.role !== "doctor") {
      return NextResponse.json(
        {
          success: false,
          error: "Only doctor accounts can create prescriptions",
        },
        { status: 403 },
      );
    }

    const { data: doctorRow, error: doctorRowError } = await adminSupabase
      .from("doctors")
      .select("doctor_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (doctorRowError) {
      return NextResponse.json(
        { success: false, error: doctorRowError.message },
        { status: 400 },
      );
    }

    const doctor = doctorRow as DoctorRow | null;
    if (!doctor?.doctor_id) {
      return NextResponse.json(
        {
          success: false,
          error: "Doctor profile not found for current account",
        },
        { status: 400 },
      );
    }

    const prescribedAt = new Date().toISOString();

    const { data: insertedRow, error: insertError } = await adminSupabase
      .from("prescriptions")
      .insert({
        patient_id: patientId,
        doctor_id: doctor.doctor_id,
        appointment_id: null,
        medication_name: medicationName,
        generic_name: null,
        dosage,
        frequency,
        duration,
        quantity,
        instructions,
        status,
        prescribed_at: prescribedAt,
      })
      .select(
        "prescription_id, medication_name, dosage, frequency, duration, quantity, instructions, status, prescribed_at",
      )
      .maybeSingle();

    if (insertError || !insertedRow) {
      return NextResponse.json(
        {
          success: false,
          error: insertError?.message || "Failed to create prescription",
        },
        { status: 400 },
      );
    }

    return NextResponse.json({
      success: true,
      prescription: {
        prescriptionId: insertedRow.prescription_id,
        medication: insertedRow.medication_name,
        dosage: insertedRow.dosage,
        frequency: insertedRow.frequency,
        duration: insertedRow.duration,
        quantity: insertedRow.quantity,
        instructions: insertedRow.instructions,
        status: insertedRow.status,
        prescribedDate: insertedRow.prescribed_at,
      },
      ignoredFields: {
        notes: body.notes ?? null,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to create prescription",
      },
      { status: 500 },
    );
  }
}
