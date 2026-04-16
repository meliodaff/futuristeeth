import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { writeAuditLog } from "@/lib/data/auditLogs";

type CreatePrescriptionPayload = {
  patientId?: string;
  appointmentId?: string;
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
  role: "doctor" | "patient" | "receptionist";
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
    const appointmentId = String(body.appointmentId || "").trim();
    const medicationName = String(body.medicationName || "").trim();
    const dosage = String(body.dosage || "").trim();
    const frequency = String(body.frequency || "").trim();
    const duration = String(body.duration || "").trim();
    const instructions = String(body.instructions || "").trim();
    const notes =
      typeof body.notes === "string" ? body.notes.trim() || null : null;
    const status = String(body.status || "active")
      .trim()
      .toLowerCase();
    const source = String((body as { source?: string }).source || "").trim();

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
        appointment_id: appointmentId || null,
        medication_name: medicationName,
        generic_name: null,
        dosage,
        frequency,
        duration,
        quantity,
        instructions,
        notes,
        status,
        prescribed_at: prescribedAt,
      })
      .select(
        "prescription_id, display_id, medication_name, dosage, frequency, duration, quantity, instructions, notes, status, prescribed_at",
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

    await writeAuditLog(supabase, {
      action: "prescription_created",
      entityType: "prescription",
      entityId: insertedRow.prescription_id,
      actorUserId: user.id,
      actorRole: currentUser.role,
      patientId,
      appointmentId: appointmentId || null,
      severity: "info",
      summary: "Prescription created",
      metadata: {
        medicationName,
        dosage,
        frequency,
        duration,
        quantity,
        status,
        source: source || "treatment_post_flow",
      },
    });

    return NextResponse.json({
      success: true,
      prescription: {
        prescriptionId: insertedRow.prescription_id,
        prescriptionDisplayId: insertedRow.display_id,
        medication: insertedRow.medication_name,
        dosage: insertedRow.dosage,
        frequency: insertedRow.frequency,
        duration: insertedRow.duration,
        quantity: insertedRow.quantity,
        instructions: insertedRow.instructions,
        notes: insertedRow.notes,
        status: insertedRow.status,
        prescribedDate: insertedRow.prescribed_at,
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
