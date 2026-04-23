import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type SurfaceInput = {
  surface?: string;
  condition?: string;
  fillingMaterial?: string;
};

type FindingInput = {
  code?: string;
  surface?: string;
  note?: string;
};

const toNullableText = (value: unknown) => {
  const text = String(value || "").trim();
  return text === "" ? null : text;
};

const ALLOWED_FILLING_MATERIALS = new Set([
  "none",
  "composite",
  "amalgam",
  "gold",
  "ceramic",
  "glass_ionomer",
]);

const normalizeFillingMaterial = (value: unknown) => {
  const normalized = String(value || "none").trim().toLowerCase();
  if (ALLOWED_FILLING_MATERIALS.has(normalized)) {
    return normalized;
  }

  return "none";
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
    const body = (await request.json().catch(() => ({}))) as {
      patientId?: string;
      chartId?: string | null;
      toothCode?: number;
      toothName?: string;
      isPrimary?: boolean;
      status?: string;
      mobilityGrade?: number | null;
      notes?: string;
      chartCode?: string;
      chartCodeNote?: string;
      surfaces?: SurfaceInput[];
      findings?: FindingInput[];
    };

    const patientId = String(body.patientId || "").trim();
    const incomingChartId = String(body.chartId || "").trim();
    const toothCode = Number(body.toothCode);

    if (!patientId || !Number.isInteger(toothCode)) {
      return NextResponse.json(
        { error: "Missing required tooth payload fields." },
        { status: 400 },
      );
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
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
          { error: formatDbError("oral_charts upsert failed.", chartError) },
          { status: 400 },
        );
      }

      chartId = String(chartRow.chart_id || "");
    }

    if (!chartId) {
      return NextResponse.json(
        { error: "Unable to resolve chart ID for tooth save." },
        { status: 400 },
      );
    }

    const { data: toothRow, error: toothError } = await supabase
      .from("tooth_records")
      .upsert(
        {
          chart_id: chartId,
          patient_id: patientId,
          tooth_code: toothCode,
          tooth_name: toNullableText(body.toothName),
          is_primary: Boolean(body.isPrimary),
          status: String(body.status || "healthy"),
          mobility_grade:
            typeof body.mobilityGrade === "number" ? body.mobilityGrade : null,
          notes: toNullableText(body.notes),
          chart_code: toNullableText(body.chartCode),
          chart_code_note: toNullableText(body.chartCodeNote),
        },
        { onConflict: "chart_id,tooth_code" },
      )
      .select(
        "tooth_record_id,tooth_code,tooth_name,is_primary,status,mobility_grade,notes,chart_code,chart_code_note",
      )
      .single();

    if (toothError) {
      return NextResponse.json(
        { error: formatDbError("tooth_records upsert failed.", toothError) },
        { status: 400 },
      );
    }

    const toothRecordId = String(toothRow.tooth_record_id || "");

    const { error: deleteSurfaceError } = await supabase
      .from("tooth_surface_conditions")
      .delete()
      .eq("tooth_record_id", toothRecordId);

    if (deleteSurfaceError) {
      return NextResponse.json(
        {
          error: formatDbError(
            "tooth_surface_conditions delete failed.",
            deleteSurfaceError,
          ),
        },
        { status: 400 },
      );
    }

    const surfaces = Array.isArray(body.surfaces) ? body.surfaces : [];
    const normalizedSurfaces = surfaces
      .filter((row) => row?.surface && row?.condition)
      .map((row) => ({
        tooth_record_id: toothRecordId,
        surface: String(row.surface),
        condition: String(row.condition),
        filling_material: normalizeFillingMaterial(row.fillingMaterial),
      }));

    if (normalizedSurfaces.length > 0) {
      const { error: insertSurfaceError } = await supabase
        .from("tooth_surface_conditions")
        .insert(normalizedSurfaces);

      if (insertSurfaceError) {
        return NextResponse.json(
          {
            error: formatDbError(
              "tooth_surface_conditions insert failed.",
              insertSurfaceError,
            ),
          },
          { status: 400 },
        );
      }
    }

    const { error: deleteFindingError } = await supabase
      .from("oral_chart_findings")
      .delete()
      .eq("chart_id", chartId)
      .eq("tooth_code", toothCode);

    if (deleteFindingError) {
      return NextResponse.json(
        {
          error: formatDbError(
            "oral_chart_findings delete failed.",
            deleteFindingError,
          ),
        },
        { status: 400 },
      );
    }

    const findings = Array.isArray(body.findings) ? body.findings : [];
    const normalizedFindings = findings
      .filter((row) => row?.code)
      .map((row) => ({
        chart_id: chartId,
        tooth_code: toothCode,
        surface: toNullableText(row.surface),
        code: String(row.code),
        note: toNullableText(row.note),
      }));

    if (normalizedFindings.length > 0) {
      const { error: insertFindingError } = await supabase
        .from("oral_chart_findings")
        .insert(normalizedFindings);

      if (insertFindingError) {
        return NextResponse.json(
          {
            error: formatDbError(
              "oral_chart_findings insert failed.",
              insertFindingError,
            ),
          },
          { status: 400 },
        );
      }
    }

    return NextResponse.json({
      data: {
        chartId,
        tooth: {
          toothRecordId,
          toothCode,
          toothName: String(toothRow.tooth_name || ""),
          isPrimary: Boolean(toothRow.is_primary),
          status: String(toothRow.status || ""),
          mobilityGrade:
            typeof toothRow.mobility_grade === "number"
              ? toothRow.mobility_grade
              : null,
          notes: String(toothRow.notes || ""),
          chartCode: String(toothRow.chart_code || ""),
          chartCodeNote: String(toothRow.chart_code_note || ""),
        },
        surfaces: normalizedSurfaces.map((row) => ({
          toothRecordId: String(row.tooth_record_id),
          surface: String(row.surface),
          condition: String(row.condition),
          fillingMaterial: String(row.filling_material),
        })),
        findings: normalizedFindings.map((row) => ({
          toothCode: Number(row.tooth_code),
          surface: String(row.surface || ""),
          code: String(row.code),
          note: String(row.note || ""),
        })),
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unexpected error while saving tooth record." },
      { status: 500 },
    );
  }
}
