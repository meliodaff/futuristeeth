import { createServerSupabaseClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/data/auditLogs";

type IncomingToothSelection = {
  tooth?: string | number | null;
  surfaces?: string[] | null;
};

type IncomingTreatmentPayload = {
  appointment_id?: string | number | null;
  procedure?: string | null;
  treatment_name?: string | null;
  filling_material?: string | null;
  tooth_filling_materials?: Record<string, string> | null;
  toothFillingMaterials?: Record<string, string> | null;
  tooth_filling_quantities?: Record<string, number | string> | null;
  toothFillingQuantities?: Record<string, number | string> | null;
  teeth?: IncomingToothSelection[] | null;
  tooth_codes?: string[] | null;
  price?: number | null;
  cost?: number | null;
  description?: string | null;
  duration_minutes?: number | null;
  notes?: string | null;
  inventory_usage?: IncomingInventoryUsage[] | null;
};

type IncomingInventoryUsage = {
  item_id?: string | number | null;
  location_id?: string | number | null;
  quantity?: number | null;
  lot_number?: string | null;
  expiry_date?: string | null;
  notes?: string | null;
};

type IncomingPerioPayload = {
  appointment_id?: string | number | null;
  appointmentId?: string | number | null;
  tooth_code?: string | number | null;
  toothCode?: string | number | null;
  pocket_depth_mm?: number[] | null;
  pocketDepthMm?: number[] | null;
  bleeding_points?: boolean[] | null;
  bleedingPoints?: boolean[] | null;
  recession_mm?: number[] | null;
  recessionMm?: number[] | null;
  furcation_grade?: number | null;
  furcationGrade?: number | null;
};

const ALLOWED_SURFACES = new Set([
  "mesial",
  "distal",
  "buccal",
  "lingual",
  "occlusal",
  "incisal",
]);
const ALLOWED_FILLING_MATERIALS = new Set([
  "composite",
  "amalgam",
  "gold",
  "ceramic",
  "glass_ionomer",
]);
const RECORDABLE_APPOINTMENT_STATUSES = new Set(["in_progress", "completed"]);
const REUSABLE_BILL_STATUSES = new Set(["unpaid", "partial"]);
const CLINIC_TIME_ZONE = "Asia/Manila";

const normalizeFillingMaterial = (value: unknown) => {
  const normalized = String(value || "")
    .trim()
    .toLowerCase();
  if (!normalized) {
    return null;
  }

  return ALLOWED_FILLING_MATERIALS.has(normalized) ? normalized : null;
};

const normalizePositiveQuantity = (value: unknown) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }

  return parsed;
};

const normalizeToothCodeText = (value: unknown) => String(value ?? "").trim();

const parseToothCodeInt = (value: string) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) ? parsed : null;
};

const toCanonicalToothCode = (value: unknown) => {
  const normalized = normalizeToothCodeText(value);
  if (!normalized) return "";
  const numeric = parseToothCodeInt(normalized);
  return numeric !== null ? String(numeric) : normalized;
};

const toNumericToothCode = (value: unknown) => {
  const normalized = normalizeToothCodeText(value);
  if (!normalized) return null;
  return parseToothCodeInt(normalized);
};

const collectCompositeMaterialLinkQuantities = (
  incomingTreatments: IncomingTreatmentPayload[],
) => {
  const quantitiesByMaterial = new Map<string, number[]>();

  for (const treatment of incomingTreatments) {
    const treatmentName = String(
      treatment?.procedure || treatment?.treatment_name || "",
    )
      .trim()
      .toLowerCase();

    if (treatmentName !== "composite_filling") {
      continue;
    }

    const teeth = Array.isArray(treatment?.teeth) ? treatment.teeth : [];
    const toothMaterialPayload =
      treatment?.tooth_filling_materials ?? treatment?.toothFillingMaterials;
    const toothQuantityPayload =
      treatment?.tooth_filling_quantities ?? treatment?.toothFillingQuantities;
    const toothMaterialMap = new Map<string, string>();
    const toothQuantityMap = new Map<string, number>();

    if (toothMaterialPayload && typeof toothMaterialPayload === "object") {
      for (const [toothCode, materialValue] of Object.entries(
        toothMaterialPayload,
      )) {
        const normalizedTooth = toCanonicalToothCode(toothCode);
        const normalizedMaterial = normalizeFillingMaterial(materialValue);
        if (!normalizedTooth || !normalizedMaterial) continue;
        toothMaterialMap.set(normalizedTooth, normalizedMaterial);
      }
    }

    if (toothQuantityPayload && typeof toothQuantityPayload === "object") {
      for (const [toothCode, quantityValue] of Object.entries(
        toothQuantityPayload,
      )) {
        const normalizedTooth = toCanonicalToothCode(toothCode);
        const normalizedQuantity = normalizePositiveQuantity(quantityValue);
        if (!normalizedTooth || normalizedQuantity === null) continue;
        toothQuantityMap.set(normalizedTooth, normalizedQuantity);
      }
    }

    const defaultMaterial = normalizeFillingMaterial(treatment?.filling_material);

    for (const toothEntry of teeth) {
      const toothCode = toCanonicalToothCode(toothEntry?.tooth);
      if (!toothCode) continue;

      const material = toothMaterialMap.get(toothCode) ?? defaultMaterial;
      const quantity = toothQuantityMap.get(toothCode) ?? null;

      if (!material || quantity === null) {
        continue;
      }

      const normalizedSurfaces = [
        ...new Set(
          Array.isArray(toothEntry?.surfaces)
            ? toothEntry.surfaces
                .map((surface) => String(surface || "").trim().toLowerCase())
                .filter((surface) => ALLOWED_SURFACES.has(surface))
            : [],
        ),
      ];

      const linkCount = normalizedSurfaces.length > 0 ? normalizedSurfaces.length : 1;
      const existing = quantitiesByMaterial.get(material) ?? [];

      for (let linkIndex = 0; linkIndex < linkCount; linkIndex += 1) {
        existing.push(quantity);
      }

      quantitiesByMaterial.set(material, existing);
    }
  }

  return quantitiesByMaterial;
};

async function validateCompositeInventoryStock({
  supabase,
  incomingTreatments,
}: {
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
  incomingTreatments: IncomingTreatmentPayload[];
}) {
  const requiredByMaterial = collectCompositeMaterialLinkQuantities(incomingTreatments);

  if (requiredByMaterial.size === 0) {
    return { error: null };
  }

  const materials = Array.from(requiredByMaterial.keys());

  const { data: mappingRows, error: mappingError } = await supabase
    .from("inventory_items")
    .select(
      "item_id,filling_material,filling_quantity_per_unit,category:inventory_categories(category_name)",
    )
    .in("filling_material", materials)
    .eq("is_active", true);

  if (mappingError) {
    return { error: mappingError.message };
  }

  const typedMappings =
    (mappingRows as
      | {
          item_id: string;
          filling_material: string | null;
          filling_quantity_per_unit: number | null;
          category?:
            | { category_name?: string | null }
            | Array<{ category_name?: string | null }>
            | null;
        }[]
      | null) ?? [];

  const mappingByMaterial = new Map<
    string,
    {
      itemId: string;
      quantityPerUnit: number;
      categoryName: string;
    }
  >();

  for (const row of typedMappings) {
    const material = normalizeFillingMaterial(row.filling_material);
    if (!material || mappingByMaterial.has(material)) continue;

    const categoryRow = Array.isArray(row.category)
      ? row.category[0]
      : row.category;
    const categoryName = String(categoryRow?.category_name || "")
      .trim()
      .toLowerCase();

    mappingByMaterial.set(material, {
      itemId: String(row.item_id || "").trim(),
      quantityPerUnit:
        Number.isFinite(Number(row.filling_quantity_per_unit)) &&
        Number(row.filling_quantity_per_unit) > 0
          ? Number(row.filling_quantity_per_unit)
          : 1,
      categoryName,
    });
  }

  const mappedItemIds = Array.from(mappingByMaterial.values())
    .map((entry) => entry.itemId)
    .filter(Boolean);

  const stockByItemId = new Map<string, number>();

  if (mappedItemIds.length > 0) {
    const { data: stockRows, error: stockError } = await supabase
      .from("inventory_stock")
      .select("item_id,quantity_on_hand")
      .in("item_id", mappedItemIds);

    if (stockError) {
      return { error: stockError.message };
    }

    for (const row of
      (stockRows as { item_id: string; quantity_on_hand: number | null }[] | null) ??
      []) {
      const itemId = String(row.item_id || "").trim();
      if (!itemId) continue;
      stockByItemId.set(
        itemId,
        (stockByItemId.get(itemId) || 0) + (Number(row.quantity_on_hand) || 0),
      );
    }
  }

  for (const [material, requiredLinkQuantities] of requiredByMaterial.entries()) {
    const mapping = mappingByMaterial.get(material);

    if (!mapping || !mapping.itemId) {
      return {
        error: `No active inventory mapping found for filling material \"${material}\".`,
      };
    }

    if (mapping.categoryName !== "materials") {
      return {
        error: `Mapped inventory item for filling material \"${material}\" must belong to Materials category.`,
      };
    }

    const requiredUnits = requiredLinkQuantities.reduce(
      (sum, quantity) =>
        sum + Math.max(1, Math.ceil(Number(quantity) * mapping.quantityPerUnit)),
      0,
    );
    const availableUnits = Math.max(0, Number(stockByItemId.get(mapping.itemId) || 0));

    if (availableUnits < requiredUnits) {
      return {
        error: `Insufficient stock for filling material \"${material}\" (required: ${requiredUnits}, available: ${availableUnits}).`,
      };
    }
  }

  return { error: null };
}

const inferIsPrimaryTooth = (toothCode: number) => {
  const quadrant = Math.floor(toothCode / 10);
  return quadrant >= 5 && quadrant <= 8;
};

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

const getClinicDateTimeParts = (minuteOffset = 0) => {
  const base = new Date(Date.now() + minuteOffset * 60 * 1000);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CLINIC_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(base);

  const year = parts.find((part) => part.type === "year")?.value || "1970";
  const month = parts.find((part) => part.type === "month")?.value || "01";
  const day = parts.find((part) => part.type === "day")?.value || "01";
  const hour = parts.find((part) => part.type === "hour")?.value || "00";
  const minute = parts.find((part) => part.type === "minute")?.value || "00";
  const second = parts.find((part) => part.type === "second")?.value || "00";

  return {
    appointmentDate: `${year}-${month}-${day}`,
    appointmentTime: `${hour}:${minute}:${second}`,
  };
};

async function createWalkInAppointment({
  supabase,
  patientId,
  doctorId,
  bookedBy,
}: {
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
  patientId: string;
  doctorId: string;
  bookedBy: string;
}) {
  const buildPayload = (
    appointmentDate: string,
    appointmentTime: string,
    appointmentType: string,
  ) => ({
    patient_id: patientId,
    doctor_id: doctorId,
    booked_by: bookedBy,
    appointment_date: appointmentDate,
    appointment_time: appointmentTime,
    duration_minutes: 30,
    type: appointmentType,
    status: "completed",
    reason: "Walk-in treatment entry",
    receptionist_notes:
      "[WALK-IN] Auto-created from treatment record without appointment.",
  });

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const { appointmentDate, appointmentTime } =
      getClinicDateTimeParts(attempt);

    let { data, error } = await supabase
      .from("appointments")
      .insert(buildPayload(appointmentDate, appointmentTime, "walk_in"))
      .select("appointment_id")
      .single();

    // Some schemas constrain appointment type values; fallback safely.
    if (error?.code === "22P02") {
      const fallbackInsert = await supabase
        .from("appointments")
        .insert(buildPayload(appointmentDate, appointmentTime, "checkup"))
        .select("appointment_id")
        .single();

      data = fallbackInsert.data;
      error = fallbackInsert.error;
    }

    if (!error && data?.appointment_id) {
      return {
        appointmentId: String(data.appointment_id),
        error: null,
      };
    }

    if (error?.code !== "23505") {
      return {
        appointmentId: "",
        error: error?.message || "Failed to create walk-in appointment.",
      };
    }
  }

  return {
    appointmentId: "",
    error:
      "Unable to allocate a unique appointment slot for walk-in treatment. Please try again.",
  };
}

type InsertedTreatmentRow = {
  treatment_id: string;
  appointment_id: string | null;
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

type TreatmentUsageSummary = {
  treatment_id: string;
  item_count: number;
};

async function recordTreatmentInventoryUsage({
  supabase,
  userId,
  treatmentId,
  patientId,
  usageItems,
}: {
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
  userId: string;
  treatmentId: string;
  patientId: string;
  usageItems: IncomingInventoryUsage[];
}) {
  let processedCount = 0;

  for (const usageItem of usageItems) {
    const itemId = String(usageItem.item_id || "").trim();
    const locationId = String(usageItem.location_id || "").trim();
    const quantity = Number(usageItem.quantity);

    if (!itemId || !locationId) {
      return {
        error:
          "Each inventory usage item must include item_id and location_id.",
      };
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
      return {
        error:
          "Each inventory usage item must include a quantity greater than zero.",
      };
    }

    const { data: stockRow, error: stockError } = await supabase
      .from("inventory_stock")
      .select("stock_id, quantity_on_hand")
      .eq("item_id", itemId)
      .eq("location_id", locationId)
      .maybeSingle();

    if (stockError) {
      return { error: stockError.message };
    }

    if (!stockRow) {
      return {
        error: "No stock record found for the selected item and location.",
      };
    }

    const currentQuantity = Number(stockRow.quantity_on_hand) || 0;
    const quantityChange = -Math.abs(quantity);
    const newQuantity = currentQuantity + quantityChange;

    if (newQuantity < 0) {
      return { error: "Insufficient stock for inventory usage." };
    }

    const { data: transactionData, error: transactionError } = await supabase
      .from("inventory_transactions")
      .insert({
        item_id: itemId,
        location_id: locationId,
        transaction_type: "usage",
        quantity_change: quantityChange,
        quantity_before: currentQuantity,
        quantity_after: newQuantity,
        reference_type: "treatment",
        reference_id: treatmentId,
        patient_id: patientId,
        expiry_date: usageItem.expiry_date || null,
        lot_number: usageItem.lot_number || null,
        notes: usageItem.notes || null,
        created_by: userId,
      })
      .select("transaction_id")
      .single();

    if (transactionError) {
      return { error: transactionError.message };
    }

    let qtyToDeduct = Math.abs(quantityChange);

    const { data: existingBatches, error: existingBatchesError } =
      await supabase
        .from("inventory_stock_batches")
        .select("batch_id")
        .eq("item_id", itemId)
        .eq("location_id", locationId)
        .gt("quantity_remaining", 0)
        .limit(1);

    if (existingBatchesError) {
      return { error: existingBatchesError.message };
    }

    if (
      (!existingBatches || existingBatches.length === 0) &&
      currentQuantity > 0
    ) {
      const { error: legacyBatchError } = await supabase
        .from("inventory_stock_batches")
        .insert({
          item_id: itemId,
          location_id: locationId,
          lot_number: null,
          expiry_date: null,
          quantity_received: currentQuantity,
          quantity_remaining: currentQuantity,
          notes: "Auto-created legacy batch from treatment usage",
          created_by: userId,
        });

      if (legacyBatchError) {
        return { error: legacyBatchError.message };
      }
    }

    const { data: fefoBatches, error: fefoError } = await supabase
      .from("inventory_stock_batches")
      .select("batch_id, quantity_remaining")
      .eq("item_id", itemId)
      .eq("location_id", locationId)
      .gt("quantity_remaining", 0)
      .order("expiry_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true });

    if (fefoError) {
      return { error: fefoError.message };
    }

    const allocations: Array<{ batch_id: string; qty: number }> = [];

    for (const batch of fefoBatches || []) {
      if (qtyToDeduct <= 0) break;

      const canTake = Math.min(qtyToDeduct, batch.quantity_remaining || 0);
      if (canTake <= 0) continue;

      const { error: batchDeductError } = await supabase
        .from("inventory_stock_batches")
        .update({
          quantity_remaining: (batch.quantity_remaining || 0) - canTake,
          updated_at: new Date().toISOString(),
        })
        .eq("batch_id", batch.batch_id);

      if (batchDeductError) {
        return { error: batchDeductError.message };
      }

      allocations.push({ batch_id: batch.batch_id, qty: canTake });
      qtyToDeduct -= canTake;
    }

    if (qtyToDeduct > 0) {
      return {
        error: "Insufficient batch quantity to fulfill treatment usage.",
      };
    }

    if (transactionData?.transaction_id && allocations.length > 0) {
      const { error: allocInsertError } = await supabase
        .from("inventory_transaction_batch_allocations")
        .insert(
          allocations.map((allocation) => ({
            transaction_id: transactionData.transaction_id,
            batch_id: allocation.batch_id,
            quantity_allocated: allocation.qty,
          })),
        );

      if (allocInsertError) {
        return { error: allocInsertError.message };
      }
    }

    const { error: stockUpdateError } = await supabase
      .from("inventory_stock")
      .update({
        quantity_on_hand: newQuantity,
        updated_at: new Date().toISOString(),
        last_updated_by: userId,
      })
      .eq("stock_id", stockRow.stock_id);

    if (stockUpdateError) {
      return { error: stockUpdateError.message };
    }

    processedCount += 1;
  }

  return { processedCount };
}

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

    const { data: currentUser, error: currentUserError } = await supabase
      .from("users")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (currentUserError) {
      return NextResponse.json(
        { error: currentUserError.message },
        { status: 400 },
      );
    }

    if (String(currentUser?.role || "") !== "doctor") {
      return NextResponse.json(
        { error: "Only doctor accounts can record treatments." },
        { status: 403 },
      );
    }

    const { data: doctorProfile, error: doctorProfileError } = await supabase
      .from("doctors")
      .select("doctor_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (doctorProfileError) {
      return NextResponse.json(
        { error: doctorProfileError.message },
        { status: 400 },
      );
    }

    const authenticatedDoctorId = String(doctorProfile?.doctor_id || "").trim();

    if (!authenticatedDoctorId) {
      return NextResponse.json(
        { error: "Doctor profile not found for the current account." },
        { status: 403 },
      );
    }

    const body = await request.json();

    const patient_id = body.patient_id;
    const doctor_id = String(body.doctor_id || "").trim();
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
    const defaultInventoryLocationId = String(
      body.inventory_location_id || body.location_id || "",
    ).trim();
    const incomingPerioRecords: IncomingPerioPayload[] = Array.isArray(
      body.perio_records,
    )
      ? body.perio_records
      : [];

    if (!patient_id || !doctor_id || incomingTreatments.length === 0) {
      return NextResponse.json(
        {
          error:
            "Missing required fields: patient_id, doctor_id, and treatments",
        },
        { status: 400 },
      );
    }

    if (doctor_id !== authenticatedDoctorId) {
      return NextResponse.json(
        {
          error: "doctor_id does not match the authenticated doctor account.",
        },
        { status: 403 },
      );
    }

    let treatmentsToInsert = incomingTreatments.map((treatment) => {
      const teeth = Array.isArray(treatment.teeth) ? treatment.teeth : [];
      const toothCodes = teeth
        .map((entry: IncomingToothSelection) =>
          String(entry?.tooth || "").trim(),
        )
        .filter(Boolean);
      const flattenedSurfaces = teeth.flatMap(
        (entry: IncomingToothSelection) =>
          Array.isArray(entry?.surfaces)
            ? entry.surfaces
                .map((surface) => String(surface).trim().toLowerCase())
                .filter((surface) => ALLOWED_SURFACES.has(surface))
            : [],
      );
      const humanReadableTeeth =
        teeth.length > 0
          ? teeth
              .map((entry: IncomingToothSelection) => {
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
      const treatmentName = String(
        treatment.procedure || treatment.treatment_name || "",
      )
        .trim()
        .toLowerCase();

      const toothMaterialPayload =
        treatment.tooth_filling_materials ?? treatment.toothFillingMaterials;
      const toothQuantityPayload =
        treatment.tooth_filling_quantities ?? treatment.toothFillingQuantities;
      const toothMaterialMap = new Map<string, string>();
      const toothQuantityMap = new Map<string, number>();

      if (
        treatmentName === "composite_filling" &&
        toothMaterialPayload &&
        typeof toothMaterialPayload === "object"
      ) {
        for (const [toothCode, materialValue] of Object.entries(
          toothMaterialPayload,
        )) {
          const normalizedTooth = toCanonicalToothCode(toothCode);
          const normalizedMaterial = normalizeFillingMaterial(materialValue);
          if (!normalizedTooth || !normalizedMaterial) continue;
          toothMaterialMap.set(normalizedTooth, normalizedMaterial);
        }
      }

      if (
        treatmentName === "composite_filling" &&
        toothQuantityPayload &&
        typeof toothQuantityPayload === "object"
      ) {
        for (const [toothCode, quantityValue] of Object.entries(
          toothQuantityPayload,
        )) {
          const normalizedTooth = toCanonicalToothCode(toothCode);
          const normalizedQuantity = normalizePositiveQuantity(quantityValue);
          if (!normalizedTooth || normalizedQuantity === null) continue;
          toothQuantityMap.set(normalizedTooth, normalizedQuantity);
        }
      }

      const fillingMaterial =
        treatmentName === "composite_filling"
          ? toothCodes
              .map((toothCode) =>
                toothMaterialMap.get(toCanonicalToothCode(toothCode)),
              )
              .find((value): value is string => Boolean(value)) ||
            normalizeFillingMaterial(treatment.filling_material)
          : null;

      const finalNotes = String(treatment.notes || "").trim() || null;

      return {
        appointment_id: String(treatment.appointment_id || "").trim() || null,
        patient_id,
        doctor_id,
        treatment_name: treatmentName,
        filling_material: fillingMaterial,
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
        notes: finalNotes,
        performed_at: new Date().toISOString(),
      };
    });

    const hasMissingAppointmentId = treatmentsToInsert.some(
      (treatment) => !treatment.appointment_id,
    );

    if (hasMissingAppointmentId) {
      const { appointmentId, error: walkInAppointmentError } =
        await createWalkInAppointment({
          supabase,
          patientId: String(patient_id),
          doctorId: String(doctor_id),
          bookedBy: user.id,
        });

      if (walkInAppointmentError || !appointmentId) {
        return NextResponse.json(
          {
            error:
              walkInAppointmentError ||
              "Failed to create walk-in appointment for treatment.",
          },
          { status: 400 },
        );
      }

      treatmentsToInsert = treatmentsToInsert.map((treatment) => ({
        ...treatment,
        appointment_id: treatment.appointment_id || appointmentId,
      }));
    }

    const hasInvalidTreatment = treatmentsToInsert.some(
      (treatment) => !treatment.treatment_name,
    );

    const hasInvalidCompositeFillingMaterial = treatmentsToInsert.some(
      (treatment, index) => {
        if (treatment.treatment_name !== "composite_filling") {
          return false;
        }

        const sourceTreatment = incomingTreatments[index];
        const teeth = Array.isArray(sourceTreatment?.teeth)
          ? sourceTreatment.teeth
          : [];
        const normalizedToothCodes = teeth
          .map((entry) => toCanonicalToothCode(entry?.tooth))
          .filter(Boolean);
        const toothMaterialPayload =
          sourceTreatment?.tooth_filling_materials ??
          sourceTreatment?.toothFillingMaterials;

        if (
          normalizedToothCodes.length > 0 &&
          toothMaterialPayload &&
          typeof toothMaterialPayload === "object"
        ) {
          return normalizedToothCodes.some((toothCode) => {
            const material = normalizeFillingMaterial(
              (toothMaterialPayload as Record<string, unknown>)[toothCode],
            );
            return !material;
          });
        }

        return !treatment.filling_material;
      },
    );

    if (hasInvalidTreatment) {
      return NextResponse.json(
        {
          error: "Each treatment must include a procedure.",
        },
        { status: 400 },
      );
    }

    if (hasInvalidCompositeFillingMaterial) {
      return NextResponse.json(
        {
          error:
            "Composite filling procedures require a valid filling material.",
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

    let appointmentContextRows: AppointmentContextRow[] = [];

    if (appointmentIds.length > 0) {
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

      appointmentContextRows =
        (appointmentRows as AppointmentContextRow[] | null) ?? [];
    }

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

    const stockValidationResult = await validateCompositeInventoryStock({
      supabase,
      incomingTreatments,
    });

    if (stockValidationResult.error) {
      return NextResponse.json(
        { error: stockValidationResult.error },
        { status: 400 },
      );
    }

    if (doctorNoteText && appointmentIds.length > 0) {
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
    const compositeTreatmentIds = new Set(
      insertedTreatments
        .filter((treatment) => treatment.treatment_name === "composite_filling")
        .map((treatment) => treatment.treatment_id)
        .filter(Boolean),
    );

    const requestedToothCodes = [
      ...new Set(
        incomingTreatments
          .flatMap((treatment) =>
            Array.isArray(treatment?.teeth)
              ? treatment.teeth
                  .map((entry) =>
                    parseToothCodeInt(normalizeToothCodeText(entry?.tooth)),
                  )
                  .filter((value): value is number => value !== null)
              : [],
          )
          .filter((value) => Number.isInteger(value)),
      ),
    ];

    const toothRecordIdByCode = new Map<string, string>();

    if (requestedToothCodes.length > 0) {
      const { data: existingToothRows, error: existingToothRowsError } =
        await supabase
          .from("tooth_records")
          .select("tooth_record_id,tooth_code")
          .eq("patient_id", patient_id)
          .in("tooth_code", requestedToothCodes);

      if (existingToothRowsError) {
        return NextResponse.json(
          { error: existingToothRowsError.message },
          { status: 400 },
        );
      }

      for (const row of (existingToothRows as
        | { tooth_record_id: string; tooth_code: number | null }[]
        | null) ?? []) {
        const codeText = normalizeToothCodeText(row.tooth_code);
        if (!codeText || !row.tooth_record_id) continue;
        toothRecordIdByCode.set(codeText, row.tooth_record_id);
      }

      const missingToothCodes = requestedToothCodes.filter(
        (code) => !toothRecordIdByCode.has(String(code)),
      );

      if (missingToothCodes.length > 0) {
        let chartId = "";

        const { data: existingChart, error: existingChartError } =
          await supabase
            .from("oral_charts")
            .select("chart_id")
            .eq("patient_id", patient_id)
            .maybeSingle();

        if (existingChartError) {
          return NextResponse.json(
            { error: existingChartError.message },
            { status: 400 },
          );
        }

        chartId = String(existingChart?.chart_id || "").trim();

        if (!chartId) {
          const { data: createdChart, error: createdChartError } =
            await supabase
              .from("oral_charts")
              .upsert(
                {
                  patient_id,
                  numbering_sys: "fdi",
                },
                { onConflict: "patient_id" },
              )
              .select("chart_id")
              .single();

          if (createdChartError) {
            return NextResponse.json(
              { error: createdChartError.message },
              { status: 400 },
            );
          }

          chartId = String(createdChart?.chart_id || "").trim();
        }

        if (!chartId) {
          return NextResponse.json(
            { error: "Unable to resolve oral chart for tooth linking." },
            { status: 400 },
          );
        }

        const missingToothRows = missingToothCodes.map((toothCode) => ({
          chart_id: chartId,
          patient_id,
          tooth_code: toothCode,
          tooth_name: String(toothCode),
          is_primary: inferIsPrimaryTooth(toothCode),
          status: "healthy",
        }));

        const { data: insertedToothRows, error: insertedToothRowsError } =
          await supabase
            .from("tooth_records")
            .upsert(missingToothRows, { onConflict: "chart_id,tooth_code" })
            .select("tooth_record_id,tooth_code");

        if (insertedToothRowsError) {
          return NextResponse.json(
            { error: insertedToothRowsError.message },
            { status: 400 },
          );
        }

        for (const row of (insertedToothRows as
          | { tooth_record_id: string; tooth_code: number | null }[]
          | null) ?? []) {
          const codeText = normalizeToothCodeText(row.tooth_code);
          if (!codeText || !row.tooth_record_id) continue;
          toothRecordIdByCode.set(codeText, row.tooth_record_id);
        }
      }
    }

    const treatmentToothLinks: {
      treatment_id: string;
      tooth_record_id: string;
      surface: string | null;
      filling_material: string | null;
      filling_quantity: number | null;
    }[] = [];
    const compositeSurfaceConditionMap = new Map<
      string,
      {
        tooth_record_id: string;
        surface: string;
        condition: string;
        filling_material: string;
      }
    >();

    for (let index = 0; index < insertedTreatments.length; index += 1) {
      const insertedTreatment = insertedTreatments[index];
      const sourceTreatment = incomingTreatments[index];
      const normalizedTeeth = Array.isArray(sourceTreatment?.teeth)
        ? sourceTreatment.teeth
        : [];
      const toothMaterialPayload =
        sourceTreatment?.tooth_filling_materials ??
        sourceTreatment?.toothFillingMaterials;
      const toothQuantityPayload =
        sourceTreatment?.tooth_filling_quantities ??
        sourceTreatment?.toothFillingQuantities;
      const toothMaterialMap = new Map<string, string>();
      const toothQuantityMap = new Map<string, number>();

      if (toothMaterialPayload && typeof toothMaterialPayload === "object") {
        for (const [toothCode, materialValue] of Object.entries(
          toothMaterialPayload,
        )) {
          const normalizedTooth = toCanonicalToothCode(toothCode);
          const normalizedMaterial = normalizeFillingMaterial(materialValue);
          if (!normalizedTooth || !normalizedMaterial) continue;
          toothMaterialMap.set(normalizedTooth, normalizedMaterial);
        }
      }

      if (toothQuantityPayload && typeof toothQuantityPayload === "object") {
        for (const [toothCode, quantityValue] of Object.entries(
          toothQuantityPayload,
        )) {
          const normalizedTooth = toCanonicalToothCode(toothCode);
          const normalizedQuantity = normalizePositiveQuantity(quantityValue);
          if (!normalizedTooth || normalizedQuantity === null) continue;
          toothQuantityMap.set(normalizedTooth, normalizedQuantity);
        }
      }

      const defaultFillingMaterial = normalizeFillingMaterial(
        sourceTreatment?.filling_material,
      );

      for (const toothEntry of normalizedTeeth) {
        const toothCodeText = normalizeToothCodeText(toothEntry?.tooth);
        if (!toothCodeText) continue;

        const toothCodeNumeric = parseToothCodeInt(toothCodeText);
        if (toothCodeNumeric === null) continue;

        const toothRecordId = toothRecordIdByCode.get(String(toothCodeNumeric));
        if (!toothRecordId) continue;

        const toothCode = String(toothCodeNumeric);
        const fillingMaterial =
          insertedTreatment.treatment_name === "composite_filling"
            ? (toothMaterialMap.get(toothCode) ?? defaultFillingMaterial)
            : null;
        const fillingQuantity =
          insertedTreatment.treatment_name === "composite_filling"
            ? (toothQuantityMap.get(toothCode) ?? null)
            : null;

        const normalizedSurfaces = [
          ...new Set(
            Array.isArray(toothEntry?.surfaces)
              ? toothEntry.surfaces
                  .map((surface) =>
                    String(surface || "")
                      .trim()
                      .toLowerCase(),
                  )
                  .filter((surface) => ALLOWED_SURFACES.has(surface))
              : [],
          ),
        ];

        if (normalizedSurfaces.length === 0) {
          treatmentToothLinks.push({
            treatment_id: insertedTreatment.treatment_id,
            tooth_record_id: toothRecordId,
            surface: null,
            filling_material: fillingMaterial,
            filling_quantity: fillingQuantity,
          });
          continue;
        }

        for (const surface of normalizedSurfaces) {
          treatmentToothLinks.push({
            treatment_id: insertedTreatment.treatment_id,
            tooth_record_id: toothRecordId,
            surface,
            filling_material: fillingMaterial,
            filling_quantity: fillingQuantity,
          });

          if (
            insertedTreatment.treatment_name === "composite_filling" &&
            fillingMaterial
          ) {
            const key = `${toothRecordId}:${surface}`;
            compositeSurfaceConditionMap.set(key, {
              tooth_record_id: toothRecordId,
              surface,
              condition: "filling",
              filling_material: fillingMaterial,
            });
          }
        }
      }
    }

    if (treatmentToothLinks.length > 0) {
      const { error: treatmentLinksError } = await supabase
        .from("treatment_tooth_links")
        .insert(treatmentToothLinks);

      if (treatmentLinksError) {
        return NextResponse.json(
          {
            error:
              treatmentLinksError.message ||
              "Failed to link treatments to tooth records.",
          },
          { status: 400 },
        );
      }
    }

    if (compositeTreatmentIds.size > 0) {
      const compositeTreatmentIdList = Array.from(compositeTreatmentIds);
      const { data: linkRows, error: linkRowsError } = await supabase
        .from("treatment_tooth_links")
        .select("tooth_record_id,surface,filling_material")
        .in("treatment_id", compositeTreatmentIdList);

      if (linkRowsError) {
        return NextResponse.json(
          { error: linkRowsError.message },
          { status: 400 },
        );
      }

      (
        linkRows as
          | {
              tooth_record_id: string;
              surface: string | null;
              filling_material: string | null;
            }[]
          | null
      )?.forEach((link) => {
        const surface = String(link.surface || "").trim();
        const fillingMaterial = normalizeFillingMaterial(link.filling_material);
        const toothRecordId = String(link.tooth_record_id || "").trim();
        if (!toothRecordId || !surface || !fillingMaterial) return;
        const key = `${toothRecordId}:${surface}`;
        compositeSurfaceConditionMap.set(key, {
          tooth_record_id: toothRecordId,
          surface,
          condition: "filling",
          filling_material: fillingMaterial,
        });
      });
    }

    const compositeSurfaceConditions = Array.from(
      compositeSurfaceConditionMap.values(),
    );

    if (compositeSurfaceConditions.length > 0) {
      const { error: surfaceConditionError } = await supabase
        .from("tooth_surface_conditions")
        .upsert(compositeSurfaceConditions, {
          onConflict: "tooth_record_id,surface",
        });

      if (surfaceConditionError) {
        return NextResponse.json(
          {
            error:
              surfaceConditionError.message ||
              "Failed to update tooth surface conditions for composite filling.",
          },
          { status: 400 },
        );
      }

      const compositeToothRecordIds = [
        ...new Set(
          compositeSurfaceConditions
            .map((row) => String(row.tooth_record_id || "").trim())
            .filter(Boolean),
        ),
      ];

      if (compositeToothRecordIds.length > 0) {
        const { data: toothRows, error: toothLookupError } = await supabase
          .from("tooth_records")
          .select("tooth_record_id,status")
          .in("tooth_record_id", compositeToothRecordIds);

        if (toothLookupError) {
          return NextResponse.json(
            { error: toothLookupError.message },
            { status: 400 },
          );
        }

        const updatableIds =
          (
            toothRows as
              | { tooth_record_id: string; status: string | null }[]
              | null
              | undefined
          )
            ?.filter((row) => {
              const status = String(row.status || "").toLowerCase();
              return (
                status === "" ||
                status === "healthy" ||
                status === "decayed" ||
                status === "filled"
              );
            })
            .map((row) => String(row.tooth_record_id || "").trim())
            .filter(Boolean) ?? [];

        if (updatableIds.length > 0) {
          const { error: toothUpdateError } = await supabase
            .from("tooth_records")
            .update({ status: "filled" })
            .in("tooth_record_id", updatableIds);

          if (toothUpdateError) {
            return NextResponse.json(
              { error: toothUpdateError.message },
              { status: 400 },
            );
          }
        }
      }
    }

    for (let index = 0; index < insertedTreatments.length; index += 1) {
      const insertedTreatment = insertedTreatments[index];
      const sourceTreatment = incomingTreatments[index];
      const selectedTeethCount = Array.isArray(sourceTreatment?.teeth)
        ? sourceTreatment.teeth.filter((entry) =>
            String(entry?.tooth || "").trim(),
          ).length
        : 0;

      await writeAuditLog(supabase, {
        action: "treatment_created",
        entityType: "treatment",
        entityId: insertedTreatment.treatment_id,
        actorUserId: user.id,
        actorRole: String(currentUser?.role || "") || null,
        patientId:
          String(insertedTreatment.patient_id || patient_id || "") || null,
        appointmentId: insertedTreatment.appointment_id || null,
        severity: "info",
        summary: "Treatment record created",
        metadata: {
          procedure:
            insertedTreatment.treatment_name ||
            sourceTreatment?.procedure ||
            null,
          cost: Number(insertedTreatment.cost || 0),
          selectedTeethCount,
          source: "treatment_record_modal",
        },
      });
    }

    const usageSummaries: TreatmentUsageSummary[] = [];

    for (let index = 0; index < insertedTreatments.length; index += 1) {
      const insertedTreatment = insertedTreatments[index];
      const sourceTreatment = incomingTreatments[index];
      const rawUsageItems = Array.isArray(sourceTreatment?.inventory_usage)
        ? sourceTreatment.inventory_usage
        : [];

      if (rawUsageItems.length === 0) {
        continue;
      }

      const normalizedUsageItems = rawUsageItems.map((usageItem) => ({
        ...usageItem,
        location_id: usageItem.location_id || defaultInventoryLocationId,
      }));

      const usageResult = await recordTreatmentInventoryUsage({
        supabase,
        userId: user.id,
        treatmentId: insertedTreatment.treatment_id,
        patientId: insertedTreatment.patient_id,
        usageItems: normalizedUsageItems,
      });

      if ("error" in usageResult && usageResult.error) {
        return NextResponse.json({ error: usageResult.error }, { status: 400 });
      }

      usageSummaries.push({
        treatment_id: insertedTreatment.treatment_id,
        item_count: normalizedUsageItems.length,
      });
    }

    const normalizeNumericArray = (value: unknown): number[] =>
      Array.isArray(value)
        ? value
            .map((entry) => Number(entry))
            .filter((entry) => Number.isFinite(entry))
        : [];

    const normalizeBooleanArray = (value: unknown): boolean[] =>
      Array.isArray(value) ? value.map((entry) => Boolean(entry)) : [];

    const perioRequestedCount = incomingPerioRecords.length;
    let perioCreatedCount = 0;
    let autoCreatedToothRecords = 0;
    const perioSkippedTeeth: string[] = [];

    if (incomingPerioRecords.length > 0) {
      const normalizedToothCodes = [
        ...new Set(
          incomingPerioRecords
            .map((record) =>
              normalizeToothCodeText(record.tooth_code ?? record.toothCode),
            )
            .filter(Boolean),
        ),
      ];

      const numericToothCodes = normalizedToothCodes
        .map((code) => parseToothCodeInt(code))
        .filter((code): code is number => code !== null);

      let toothRows:
        | {
            tooth_record_id: string;
            tooth_code: string | number | null;
          }[]
        | null = null;

      if (numericToothCodes.length > 0) {
        const { data: numericRows, error: numericLookupError } = await supabase
          .from("tooth_records")
          .select("tooth_record_id,tooth_code")
          .eq("patient_id", patient_id)
          .in("tooth_code", numericToothCodes);

        if (numericLookupError) {
          return NextResponse.json(
            { error: numericLookupError.message },
            { status: 400 },
          );
        }

        toothRows =
          (numericRows as
            | {
                tooth_record_id: string;
                tooth_code: string | number | null;
              }[]
            | null) ?? null;
      }

      if (!toothRows || toothRows.length === 0) {
        const { data: textRows, error: textLookupError } = await supabase
          .from("tooth_records")
          .select("tooth_record_id,tooth_code")
          .eq("patient_id", patient_id)
          .in("tooth_code", normalizedToothCodes);

        if (textLookupError) {
          return NextResponse.json(
            { error: textLookupError.message },
            { status: 400 },
          );
        }

        toothRows =
          (textRows as
            | {
                tooth_record_id: string;
                tooth_code: string | number | null;
              }[]
            | null) ?? null;
      }

      const toothRecordMap = new Map<string, string>();
      (toothRows ?? []).forEach((row) => {
        const key = toCanonicalToothCode(row.tooth_code);
        const toothRecordId = String(row.tooth_record_id || "").trim();
        if (key && toothRecordId) {
          toothRecordMap.set(key, toothRecordId);
        }
      });

      const missingToothCodes = normalizedToothCodes.filter(
        (code) => !toothRecordMap.has(code),
      );

      if (missingToothCodes.length > 0) {
        const { data: chartRow, error: chartError } = await supabase
          .from("oral_charts")
          .upsert(
            {
              patient_id,
              numbering_sys: "fdi",
            },
            { onConflict: "patient_id" },
          )
          .select("chart_id")
          .single();

        if (chartError) {
          return NextResponse.json(
            { error: chartError.message },
            { status: 400 },
          );
        }

        const chartId = String(chartRow?.chart_id || "").trim();

        if (!chartId) {
          return NextResponse.json(
            { error: "Unable to resolve oral chart for perio records." },
            { status: 400 },
          );
        }

        const toothRowsToUpsert = missingToothCodes.map((toothCode) => {
          const numericToothCode = toNumericToothCode(toothCode);

          return {
            chart_id: chartId,
            patient_id,
            tooth_code: numericToothCode ?? toothCode,
            tooth_name: null,
            is_primary: false,
            status: "healthy",
            mobility_grade: null,
            notes: null,
            chart_code: null,
            chart_code_note: null,
            last_updated_by: doctor_id,
          };
        });

        const { data: upsertedToothRows, error: upsertToothError } =
          await supabase
            .from("tooth_records")
            .upsert(toothRowsToUpsert, { onConflict: "chart_id,tooth_code" })
            .select("tooth_record_id,tooth_code");

        if (upsertToothError) {
          return NextResponse.json(
            { error: upsertToothError.message },
            { status: 400 },
          );
        }

        const createdRows =
          (upsertedToothRows as
            | {
                tooth_record_id: string;
                tooth_code: string | number | null;
              }[]
            | null) ?? [];

        autoCreatedToothRecords += createdRows.length;

        createdRows.forEach((row) => {
          const key = toCanonicalToothCode(row.tooth_code);
          const toothRecordId = String(row.tooth_record_id || "").trim();
          if (key && toothRecordId) {
            toothRecordMap.set(key, toothRecordId);
          }
        });
      }

      const perioRowsToInsert = incomingPerioRecords
        .map((record) => {
          const toothCode = String(
            record.tooth_code ?? record.toothCode ?? "",
          ).trim();
          const toothRecordId = toothRecordMap.get(toothCode);

          if (!toothCode || !toothRecordId) {
            if (toothCode) {
              perioSkippedTeeth.push(toothCode);
            }
            return null;
          }

          const pocketDepthMm = normalizeNumericArray(
            record.pocket_depth_mm ?? record.pocketDepthMm,
          );
          const bleedingPoints = normalizeBooleanArray(
            record.bleeding_points ?? record.bleedingPoints,
          );
          const recessionMm = normalizeNumericArray(
            record.recession_mm ?? record.recessionMm,
          );
          const rawFurcation =
            record.furcation_grade ?? record.furcationGrade ?? null;
          const furcationGrade =
            typeof rawFurcation === "number" && Number.isFinite(rawFurcation)
              ? rawFurcation
              : null;

          if (
            pocketDepthMm.length === 0 &&
            bleedingPoints.length === 0 &&
            recessionMm.length === 0 &&
            furcationGrade === null
          ) {
            return null;
          }

          const appointmentId = String(
            record.appointment_id ?? record.appointmentId ?? "",
          ).trim();

          return {
            tooth_record_id: toothRecordId,
            appointment_id: appointmentId || null,
            recorded_by: doctor_id,
            pocket_depth_mm: pocketDepthMm,
            bleeding_points: bleedingPoints,
            recession_mm: recessionMm,
            furcation_grade: furcationGrade,
          };
        })
        .filter(Boolean);

      if (perioRowsToInsert.length > 0) {
        const { data: insertedPerioRows, error: perioInsertError } =
          await supabase
            .from("perio_records")
            .insert(perioRowsToInsert)
            .select("perio_id");

        if (perioInsertError) {
          return NextResponse.json(
            { error: perioInsertError.message },
            { status: 400 },
          );
        }

        perioCreatedCount = (
          (insertedPerioRows as { perio_id: string }[] | null) ?? []
        ).length;
      }
    }

    const reusableBillsByAppointment = new Map<string, BillRow>();

    if (appointmentIds.length > 0) {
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
    }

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
      appointmentIds,
      completedAppointmentIds: appointmentIdsToComplete,
      perioRecords: {
        requested: perioRequestedCount,
        created: perioCreatedCount,
        autoCreatedToothRecords,
        skippedTeeth: [...new Set(perioSkippedTeeth)],
      },
      inventoryUsage: {
        treatmentCount: usageSummaries.length,
        itemCount: usageSummaries.reduce((sum, row) => sum + row.item_count, 0),
      },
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
