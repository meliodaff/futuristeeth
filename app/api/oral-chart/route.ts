import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type UpdateOralChartPayload = {
  patientId?: string;
  chartId?: string | null;
  examDate?: string;
  periodontalStatus?: string;
  occlusionClassification?: string;
  overjetMm?: string;
  overbiteMm?: string;
  midlineDeviationMm?: string;
  hasCrossbite?: boolean;
  applianceOrthodontic?: boolean;
  applianceStayplate?: boolean;
  applianceOther?: string;
  tmdClenching?: boolean;
  tmdClicking?: boolean;
  tmdTrismus?: boolean;
  tmdMuscleSpasm?: boolean;
  intraoralNotes?: string;
  notes?: string;
};

const toNullableText = (value: unknown) => {
  const text = String(value ?? "").trim();
  return text === "" ? null : text;
};

const parseNullableNumber = (value: unknown) => {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const num = Number(text);
  return Number.isFinite(num) ? num : null;
};

const formatDbError = (
  operation: string,
  error: {
    message?: string;
    code?: string;
    details?: string;
    hint?: string;
  },
) => {
  const parts = [operation, error.message || "Database operation failed."];
  if (error.code) parts.push(`Code: ${error.code}`);
  if (error.details) parts.push(`Details: ${error.details}`);
  if (error.hint) parts.push(`Hint: ${error.hint}`);
  return parts.join(" ");
};

export async function POST(request: Request) {
  try {
    const body = (await request
      .json()
      .catch(() => ({}))) as UpdateOralChartPayload;
    const patientId = String(body.patientId || "").trim();
    const incomingChartId = String(body.chartId || "").trim();

    if (!patientId) {
      return NextResponse.json(
        { success: false, error: "patientId is required." },
        { status: 400 },
      );
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized." },
        { status: 401 },
      );
    }

    let chartId = incomingChartId;

    if (!chartId) {
      const { data: chartRow, error: chartError } = await supabase
        .from("oral_charts")
        .upsert(
          {
            patient_id: patientId,
            numbering_sys: "fdi",
          },
          { onConflict: "patient_id" },
        )
        .select("chart_id")
        .single();

      if (chartError) {
        return NextResponse.json(
          {
            success: false,
            error: formatDbError("oral_charts upsert failed.", chartError),
          },
          { status: 400 },
        );
      }

      chartId = String(chartRow.chart_id || "");
    }

    if (!chartId) {
      return NextResponse.json(
        { success: false, error: "Unable to resolve chart ID." },
        { status: 400 },
      );
    }

    const payload = {
      exam_date: toNullableText(body.examDate),
      periodontal_status: toNullableText(body.periodontalStatus),
      occlusion_classification: toNullableText(body.occlusionClassification),
      overjet_mm: parseNullableNumber(body.overjetMm),
      overbite_mm: parseNullableNumber(body.overbiteMm),
      midline_deviation_mm: parseNullableNumber(body.midlineDeviationMm),
      has_crossbite: Boolean(body.hasCrossbite),
      appliance_orthodontic: Boolean(body.applianceOrthodontic),
      appliance_stayplate: Boolean(body.applianceStayplate),
      appliance_other: toNullableText(body.applianceOther),
      tmd_clenching: Boolean(body.tmdClenching),
      tmd_clicking: Boolean(body.tmdClicking),
      tmd_trismus: Boolean(body.tmdTrismus),
      tmd_muscle_spasm: Boolean(body.tmdMuscleSpasm),
      intraoral_notes: toNullableText(body.intraoralNotes),
      notes: toNullableText(body.notes),
    };

    const { data, error } = await supabase
      .from("oral_charts")
      .update(payload)
      .eq("chart_id", chartId)
      .select("*");

    if (error) {
      return NextResponse.json(
        {
          success: false,
          error: formatDbError("oral_charts update failed.", error),
        },
        { status: 400 },
      );
    }

    if (!data || data.length === 0) {
      const { data: existingRows, error: fetchError } = await supabase
        .from("oral_charts")
        .select("chart_id")
        .eq("chart_id", chartId)
        .limit(2);

      if (fetchError) {
        return NextResponse.json(
          { success: false, error: fetchError.message },
          { status: 400 },
        );
      }

      if (!existingRows || existingRows.length === 0) {
        return NextResponse.json(
          { success: false, error: "Oral chart not found or access denied." },
          { status: 404 },
        );
      }

      return NextResponse.json(
        {
          success: false,
          error: "Oral chart update was blocked (check RLS or permissions).",
        },
        { status: 403 },
      );
    }

    if (data.length > 1) {
      return NextResponse.json(
        {
          success: false,
          error: "Multiple oral chart rows were updated unexpectedly.",
        },
        { status: 400 },
      );
    }

    const updatedRow = data[0];

    return NextResponse.json({
      success: true,
      data: {
        chartId: String(updatedRow.chart_id || ""),
        displayId: String(updatedRow.display_id || ""),
        numberingSystem: String(updatedRow.numbering_sys || "fdi"),
        notes: String(updatedRow.notes || ""),
        examDate: String(updatedRow.exam_date || ""),
        periodontalStatus: String(updatedRow.periodontal_status || ""),
        occlusionClassification: String(
          updatedRow.occlusion_classification || "",
        ),
        overjetMm:
          typeof updatedRow.overjet_mm === "number"
            ? updatedRow.overjet_mm
            : null,
        overbiteMm:
          typeof updatedRow.overbite_mm === "number"
            ? updatedRow.overbite_mm
            : null,
        midlineDeviationMm:
          typeof updatedRow.midline_deviation_mm === "number"
            ? updatedRow.midline_deviation_mm
            : null,
        hasCrossbite: Boolean(updatedRow.has_crossbite),
        applianceOrthodontic: Boolean(updatedRow.appliance_orthodontic),
        applianceStayplate: Boolean(updatedRow.appliance_stayplate),
        applianceOther: String(updatedRow.appliance_other || ""),
        tmdClenching: Boolean(updatedRow.tmd_clenching),
        tmdClicking: Boolean(updatedRow.tmd_clicking),
        tmdTrismus: Boolean(updatedRow.tmd_trismus),
        tmdMuscleSpasm: Boolean(updatedRow.tmd_muscle_spasm),
        intraoralNotes: String(updatedRow.intraoral_notes || ""),
        updatedAt: String(updatedRow.updated_at || updatedRow.created_at || ""),
      },
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "Unexpected error while saving oral chart." },
      { status: 500 },
    );
  }
}
