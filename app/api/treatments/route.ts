import { createServerSupabaseClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

type IncomingToothSelection = {
  tooth?: string | number | null;
  surfaces?: string[] | null;
};

type IncomingTreatmentPayload = {
  appointment_id?: string | number | null;
  procedure?: string | null;
  treatment_name?: string | null;
  teeth?: IncomingToothSelection[] | null;
  tooth_codes?: string[] | null;
  price?: number | null;
  cost?: number | null;
  description?: string | null;
  duration_minutes?: number | null;
  notes?: string | null;
};

const ALLOWED_SURFACES = new Set([
  "mesial",
  "distal",
  "buccal",
  "lingual",
  "occlusal",
  "incisal",
]);
const RECORDABLE_APPOINTMENT_STATUSES = new Set(["in_progress", "completed"]);

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const appointmentId = request.nextUrl.searchParams
      .get("appointment_id")
      ?.trim();

    if (!appointmentId) {
      return NextResponse.json(
        { error: "Missing required query param: appointment_id" },
        { status: 400 },
      );
    }

    const { count, error } = await supabase
      .from("treatments")
      .select("treatment_id", { count: "exact", head: true })
      .eq("appointment_id", appointmentId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      appointment_id: appointmentId,
      hasTreatment: (count ?? 0) > 0,
      count: count ?? 0,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 },
    );
  }
}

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

    const patient_id = body.patient_id;
    const doctor_id = body.doctor_id;
    const doctorNoteText = String(body.doctor_note_text || "").trim();
    const incomingTreatments: IncomingTreatmentPayload[] = Array.isArray(
      body.treatments,
    )
      ? body.treatments
      : [
          {
            appointment_id: body.appointment_id,
            procedure: body.procedure || body.treatment_name,
            teeth: Array.isArray(body.teeth)
              ? body.teeth
              : Array.isArray(body.tooth_codes)
                ? body.tooth_codes.map((tooth: string) => ({
                    tooth,
                    surfaces: null,
                  }))
                : [],
            price: body.price ?? body.cost ?? null,
            description: body.description ?? null,
            duration_minutes: body.duration_minutes ?? null,
            notes: body.notes ?? null,
          },
        ];

    if (!patient_id || !doctor_id || incomingTreatments.length === 0) {
      return NextResponse.json(
        {
          error:
            "Missing required fields: patient_id, doctor_id, and treatments",
        },
        { status: 400 },
      );
    }

    const treatmentsToInsert = incomingTreatments.map((treatment) => {
      const teeth = Array.isArray(treatment.teeth) ? treatment.teeth : [];
      const toothCodes = teeth
        .map((entry: any) => String(entry?.tooth || "").trim())
        .filter(Boolean);
      const flattenedSurfaces = teeth.flatMap((entry: any) =>
        Array.isArray(entry?.surfaces)
          ? entry.surfaces
              .map((surface: string) => String(surface).trim().toLowerCase())
              .filter((surface: string) => ALLOWED_SURFACES.has(surface))
          : [],
      );
      const humanReadableTeeth =
        teeth.length > 0
          ? teeth
              .map((entry: any) => {
                const tooth = String(entry?.tooth || "").trim();
                if (!tooth) return "";
                const surfaces = Array.isArray(entry?.surfaces)
                  ? entry.surfaces.filter(Boolean)
                  : [];
                return surfaces.length > 0
                  ? `${tooth} (${surfaces.join(", ")})`
                  : tooth;
              })
              .filter(Boolean)
              .join("; ")
          : null;

      return {
        appointment_id: treatment.appointment_id,
        patient_id,
        doctor_id,
        treatment_name: treatment.procedure,
        description: treatment.description || humanReadableTeeth,
        tooth_codes: toothCodes,
        surfaces: flattenedSurfaces.length > 0 ? flattenedSurfaces : null,
        cost:
          typeof treatment.price === "number"
            ? treatment.price
            : typeof treatment.cost === "number"
              ? treatment.cost
              : null,
        duration_minutes:
          typeof treatment.duration_minutes === "number"
            ? treatment.duration_minutes
            : null,
        notes: treatment.notes || null,
        performed_at: new Date().toISOString(),
      };
    });

    const hasInvalidTreatment = treatmentsToInsert.some(
      (treatment) => !treatment.appointment_id || !treatment.treatment_name,
    );

    if (hasInvalidTreatment) {
      return NextResponse.json(
        {
          error: "Each treatment must include appointment_id and procedure.",
        },
        { status: 400 },
      );
    }

    const appointmentIds = [
      ...new Set(
        treatmentsToInsert
          .map((treatment) => String(treatment.appointment_id || "").trim())
          .filter(Boolean),
      ),
    ];

    const { data: appointmentRows, error: appointmentError } = await supabase
      .from("appointments")
      .select("appointment_id,status")
      .in("appointment_id", appointmentIds);

    if (appointmentError) {
      return NextResponse.json(
        { error: appointmentError.message },
        { status: 400 },
      );
    }

    const appointmentStatusMap = new Map(
      (
        (appointmentRows as {
          appointment_id: string;
          status: string | null;
        }[]) ?? []
      ).map((row) => [
        String(row.appointment_id),
        String(row.status || "").toLowerCase(),
      ]),
    );

    const invalidAppointmentId = appointmentIds.find((appointmentId) => {
      const status = appointmentStatusMap.get(appointmentId);
      return !status || !RECORDABLE_APPOINTMENT_STATUSES.has(status);
    });

    if (invalidAppointmentId) {
      return NextResponse.json(
        {
          error:
            "Treatments can only be recorded for appointments that are In Progress or Completed.",
        },
        { status: 400 },
      );
    }

    if (doctorNoteText) {
      for (const appointmentId of appointmentIds) {
        const { data: existingNotes, error: noteLookupError } = await supabase
          .from("doctor_notes")
          .select("note_id")
          .eq("appointment_id", appointmentId)
          .eq("doctor_id", doctor_id)
          .limit(1);

        if (noteLookupError) {
          return NextResponse.json(
            { error: noteLookupError.message },
            { status: 400 },
          );
        }

        const existingNoteId = existingNotes?.[0]?.note_id;

        if (existingNoteId) {
          const { error: noteUpdateError } = await supabase
            .from("doctor_notes")
            .update({ note_text: doctorNoteText, is_private: true })
            .eq("note_id", existingNoteId);

          if (noteUpdateError) {
            return NextResponse.json(
              { error: noteUpdateError.message },
              { status: 400 },
            );
          }
        } else {
          const { error: noteInsertError } = await supabase
            .from("doctor_notes")
            .insert({
              appointment_id: appointmentId,
              patient_id,
              doctor_id,
              note_text: doctorNoteText,
              is_private: true,
            });

          if (noteInsertError) {
            return NextResponse.json(
              { error: noteInsertError.message },
              { status: 400 },
            );
          }
        }
      }
    }

    const { data, error } = await supabase
      .from("treatments")
      .insert(treatmentsToInsert);

    if (error) {
      console.error("Supabase error:", error);
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const appointmentIdsToComplete = appointmentIds.filter(
      (appointmentId) =>
        appointmentStatusMap.get(appointmentId) === "in_progress",
    );

    if (appointmentIdsToComplete.length > 0) {
      const { error: updateError } = await supabase
        .from("appointments")
        .update({ status: "completed" })
        .in("appointment_id", appointmentIdsToComplete);

      if (updateError) {
        return NextResponse.json(
          { error: updateError.message },
          { status: 400 },
        );
      }
    }

    return NextResponse.json({
      success: true,
      message: "Treatment recorded successfully",
      data,
      completedAppointmentIds: appointmentIdsToComplete,
    });
  } catch (err) {
    console.error("API error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 },
    );
  }
}
