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
const REUSABLE_BILL_STATUSES = new Set(["unpaid", "partial"]);
const CLINIC_TIME_ZONE = "Asia/Manila";

const toIsoDate = (value: Date) => {
  const year = value.getUTCFullYear();
  const month = String(value.getUTCMonth() + 1).padStart(2, "0");
  const day = String(value.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getClinicDatePlusDays = (days: number) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CLINIC_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = Number(parts.find((part) => part.type === "year")?.value || 0);
  const month = Number(parts.find((part) => part.type === "month")?.value || 0);
  const day = Number(parts.find((part) => part.type === "day")?.value || 0);

  const baseDate = new Date(Date.UTC(year, month - 1, day));
  baseDate.setUTCDate(baseDate.getUTCDate() + days);

  return toIsoDate(baseDate);
};

type InsertedTreatmentRow = {
  treatment_id: string;
  appointment_id: string;
  patient_id: string;
  treatment_name: string | null;
  cost: number | null;
};

type AppointmentContextRow = {
  appointment_id: string;
  status: string | null;
  patient_id: string | null;
  booked_by: string | null;
  appointment_date: string | null;
};

type BillRow = {
  bill_id: string;
  appointment_id: string;
  total_amount: number | null;
  amount_paid: number | null;
  payment_status: string | null;
};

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
      .select("appointment_id,status,patient_id,booked_by,appointment_date")
      .in("appointment_id", appointmentIds);

    if (appointmentError) {
      return NextResponse.json(
        { error: appointmentError.message },
        { status: 400 },
      );
    }

    const appointmentContextRows =
      (appointmentRows as AppointmentContextRow[] | null) ?? [];

    const appointmentStatusMap = new Map(
      appointmentContextRows.map((row) => [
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
      .insert(treatmentsToInsert)
      .select("treatment_id,appointment_id,patient_id,treatment_name,cost");

    if (error) {
      console.error("Supabase error:", error);
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const insertedTreatments = (data as InsertedTreatmentRow[] | null) ?? [];

    const reusableBillsByAppointment = new Map<string, BillRow>();
    const { data: existingBills, error: existingBillsError } = await supabase
      .from("bills")
      .select(
        "bill_id,appointment_id,total_amount,amount_paid,balance,payment_status,issued_at",
      )
      .in("appointment_id", appointmentIds)
      .order("issued_at", { ascending: false });

    if (existingBillsError) {
      return NextResponse.json(
        { error: existingBillsError.message },
        { status: 400 },
      );
    }

    ((existingBills as BillRow[] | null) ?? []).forEach((row) => {
      const appointmentId = String(row.appointment_id || "").trim();
      const loweredStatus = String(row.payment_status || "").toLowerCase();

      if (!appointmentId || !REUSABLE_BILL_STATUSES.has(loweredStatus)) {
        return;
      }

      if (!reusableBillsByAppointment.has(appointmentId)) {
        reusableBillsByAppointment.set(appointmentId, row);
      }
    });

    const appointmentContextById = new Map(
      appointmentContextRows.map((row) => [String(row.appointment_id), row]),
    );

    const billItemsToInsert: Array<{
      bill_id: string;
      treatment_id: string;
      description: string;
      quantity: number;
      unit_price: number;
    }> = [];

    const affectedBillIds = new Set<string>();

    for (const appointmentId of appointmentIds) {
      const appointmentTreatments = insertedTreatments.filter(
        (treatment) => String(treatment.appointment_id) === appointmentId,
      );

      if (appointmentTreatments.length === 0) {
        continue;
      }

      let billId =
        reusableBillsByAppointment.get(appointmentId)?.bill_id ?? null;

      if (!billId) {
        const appointmentContext = appointmentContextById.get(appointmentId);
        const billTotal = appointmentTreatments.reduce(
          (sum, treatment) => sum + (Number(treatment.cost) || 0),
          0,
        );

        const fallbackPatientId = String(
          appointmentContext?.patient_id || patient_id || "",
        ).trim();

        if (!fallbackPatientId) {
          return NextResponse.json(
            {
              error: "Unable to determine patient_id while auto-creating bill.",
            },
            { status: 400 },
          );
        }

        const issuedAt = new Date();
        const issuedAtIso = issuedAt.toISOString();
        const dueDateIso = getClinicDatePlusDays(7);

        const { data: createdBill, error: createBillError } = await supabase
          .from("bills")
          .insert({
            patient_id: fallbackPatientId,
            appointment_id: appointmentId,
            issued_by: user.id,
            subtotal: billTotal,
            discount: 0,
            total_amount: billTotal,
            amount_paid: 0,
            payment_status: billTotal > 0 ? "unpaid" : "paid",
            issued_at: issuedAtIso,
            due_date: dueDateIso,
          })
          .select("bill_id")
          .single();

        if (createBillError) {
          return NextResponse.json(
            { error: createBillError.message },
            { status: 400 },
          );
        }

        billId = String(createdBill?.bill_id || "").trim();
      }

      if (!billId) {
        return NextResponse.json(
          { error: "Failed to resolve bill_id for auto billing." },
          { status: 400 },
        );
      }

      affectedBillIds.add(billId);

      appointmentTreatments.forEach((treatment) => {
        const unitPrice = Number(treatment.cost) || 0;
        billItemsToInsert.push({
          bill_id: billId as string,
          treatment_id: treatment.treatment_id,
          description: String(treatment.treatment_name || "Treatment"),
          quantity: 1,
          unit_price: unitPrice,
        });
      });
    }

    if (billItemsToInsert.length > 0) {
      const { error: billItemsError } = await supabase
        .from("bill_items")
        .insert(billItemsToInsert);

      if (billItemsError) {
        return NextResponse.json(
          { error: billItemsError.message },
          { status: 400 },
        );
      }
    }

    for (const billId of affectedBillIds) {
      const { data: lineItems, error: lineItemsError } = await supabase
        .from("bill_items")
        .select("quantity,unit_price")
        .eq("bill_id", billId);

      if (lineItemsError) {
        return NextResponse.json(
          { error: lineItemsError.message },
          { status: 400 },
        );
      }

      const totalAmount = (
        (lineItems as
          | {
              quantity: number | null;
              unit_price: number | null;
            }[]
          | null) ?? []
      ).reduce(
        (sum, row) =>
          sum + (Number(row.quantity) || 0) * (Number(row.unit_price) || 0),
        0,
      );

      const { data: existingBill, error: existingBillError } = await supabase
        .from("bills")
        .select("amount_paid")
        .eq("bill_id", billId)
        .single();

      if (existingBillError) {
        return NextResponse.json(
          { error: existingBillError.message },
          { status: 400 },
        );
      }

      const amountPaid = Number(existingBill?.amount_paid) || 0;
      const balance = Math.max(totalAmount - amountPaid, 0);
      const paymentStatus =
        balance <= 0 ? "paid" : amountPaid > 0 ? "partial" : "unpaid";

      const { error: billUpdateError } = await supabase
        .from("bills")
        .update({
          subtotal: totalAmount,
          total_amount: totalAmount,
          payment_status: paymentStatus,
        })
        .eq("bill_id", billId);

      if (billUpdateError) {
        return NextResponse.json(
          { error: billUpdateError.message },
          { status: 400 },
        );
      }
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
      autoBilling: {
        affectedBillCount: affectedBillIds.size,
        createdLineItems: billItemsToInsert.length,
      },
    });
  } catch (err) {
    console.error("API error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 },
    );
  }
}
