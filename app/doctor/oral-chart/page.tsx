import OralChartTab from "@/app/doctor/_components/OralChartTab";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type OralChartRecord = {
  chart_id?: string | null;
  patient_id?: string | null;
  numbering_sys?: string | null;
  notes?: string | null;
  exam_date?: string | null;
  periodontal_status?: string | null;
  occlusion_classification?: string | null;
  overjet_mm?: number | null;
  overbite_mm?: number | null;
  midline_deviation_mm?: number | null;
  has_crossbite?: boolean | null;
  appliance_orthodontic?: boolean | null;
  appliance_stayplate?: boolean | null;
  appliance_other?: string | null;
  tmd_clenching?: boolean | null;
  tmd_clicking?: boolean | null;
  tmd_trismus?: boolean | null;
  tmd_muscle_spasm?: boolean | null;
  intraoral_notes?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

type ToothRecord = {
  tooth_record_id?: string | null;
  tooth_code?: number | null;
  tooth_name?: string | null;
  is_primary?: boolean | null;
  status?: string | null;
  mobility_grade?: number | null;
  notes?: string | null;
  chart_code?: string | null;
  chart_code_note?: string | null;
};

type SurfaceRecord = {
  tooth_record_id?: string | null;
  surface?: string | null;
  condition?: string | null;
  filling_material?: string | null;
};

type FindingRecord = {
  tooth_code?: number | null;
  surface?: string | null;
  code?: string | null;
  note?: string | null;
};

type PatientRecord = {
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
  patient_name?: string | null;
};

const normalize = (value: unknown) => {
  if (value === null || value === undefined) return "";
  return String(value);
};

const formatName = (patient: PatientRecord | null) => {
  if (!patient) return "-";
  if (patient.patient_name) return patient.patient_name;

  const combined = [patient.first_name, patient.middle_name, patient.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();

  return combined || "-";
};

export default async function OralChartPage() {
  const supabase = await createServerSupabaseClient();

  const { data: chartData, error: chartError } = await supabase
    .from("oral_charts")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const chart = (chartData as OralChartRecord | null) ?? null;

  if (chartError) {
    return (
      <div className="space-y-4 sm:space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900">
            Oral Chart
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-1">
            Manage patient oral examination records
          </p>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
          Failed to load oral charts: {chartError.message}
        </div>
      </div>
    );
  }

  if (!chart?.chart_id) {
    return (
      <div className="space-y-4 sm:space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900">
            Oral Chart
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-1">
            Manage patient oral examination records
          </p>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-800">
          No oral chart data found yet.
        </div>
      </div>
    );
  }

  const [{ data: patientData }, { data: teethData, error: teethError }] =
    await Promise.all([
      supabase
        .from("patients")
        .select("first_name,middle_name,last_name,patient_name")
        .eq("patient_id", chart.patient_id)
        .maybeSingle(),
      supabase
        .from("tooth_records")
        .select(
          "tooth_record_id,tooth_code,tooth_name,is_primary,status,mobility_grade,notes,chart_code,chart_code_note",
        )
        .eq("chart_id", chart.chart_id)
        .order("tooth_code", { ascending: true }),
    ]);

  if (teethError) {
    return (
      <div className="space-y-4 sm:space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900">
            Oral Chart
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-1">
            Manage patient oral examination records
          </p>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-800">
          Tooth records could not be loaded: {teethError.message}
        </div>
      </div>
    );
  }

  const teeth = (teethData as ToothRecord[] | null) ?? [];
  const toothRecordIds = teeth
    .map((item) => item.tooth_record_id)
    .filter(Boolean) as string[];

  let surfaceConditions: SurfaceRecord[] = [];
  if (toothRecordIds.length > 0) {
    const { data: surfaceData } = await supabase
      .from("tooth_surface_conditions")
      .select("tooth_record_id,surface,condition,filling_material")
      .in("tooth_record_id", toothRecordIds);

    surfaceConditions = (surfaceData as SurfaceRecord[] | null) ?? [];
  }

  const { data: findingsData } = await supabase
    .from("oral_chart_findings")
    .select("tooth_code,surface,code,note")
    .eq("chart_id", chart.chart_id)
    .order("tooth_code", { ascending: true });

  const findings = (findingsData as FindingRecord[] | null) ?? [];

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900">
          Oral Chart
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-1">
          Showing latest chart for{" "}
          {formatName((patientData as PatientRecord | null) ?? null)}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
        <OralChartTab
          patientId={String(chart.patient_id || "")}
          oralChart={{
            chartId: String(chart.chart_id || ""),
            numberingSystem: normalize(chart.numbering_sys) || "fdi",
            notes: normalize(chart.notes),
            examDate: chart.exam_date || "",
            periodontalStatus: normalize(chart.periodontal_status),
            occlusionClassification: normalize(chart.occlusion_classification),
            overjetMm:
              typeof chart.overjet_mm === "number" ? chart.overjet_mm : null,
            overbiteMm:
              typeof chart.overbite_mm === "number" ? chart.overbite_mm : null,
            midlineDeviationMm:
              typeof chart.midline_deviation_mm === "number"
                ? chart.midline_deviation_mm
                : null,
            hasCrossbite: Boolean(chart.has_crossbite),
            applianceOrthodontic: Boolean(chart.appliance_orthodontic),
            applianceStayplate: Boolean(chart.appliance_stayplate),
            applianceOther: normalize(chart.appliance_other),
            tmdClenching: Boolean(chart.tmd_clenching),
            tmdClicking: Boolean(chart.tmd_clicking),
            tmdTrismus: Boolean(chart.tmd_trismus),
            tmdMuscleSpasm: Boolean(chart.tmd_muscle_spasm),
            intraoralNotes: normalize(chart.intraoral_notes),
            updatedAt: chart.updated_at || chart.created_at || "",
          }}
          oralTeeth={teeth.map((item) => ({
            toothRecordId: String(item.tooth_record_id || ""),
            toothCode:
              typeof item.tooth_code === "number" ? item.tooth_code : null,
            toothName: normalize(item.tooth_name),
            isPrimary: Boolean(item.is_primary),
            status: normalize(item.status),
            mobilityGrade:
              typeof item.mobility_grade === "number"
                ? item.mobility_grade
                : null,
            notes: normalize(item.notes),
            chartCode: normalize(item.chart_code),
            chartCodeNote: normalize(item.chart_code_note),
          }))}
          oralSurfaceConditions={surfaceConditions.map((item) => ({
            toothRecordId: String(item.tooth_record_id || ""),
            surface: normalize(item.surface),
            condition: normalize(item.condition),
            fillingMaterial: normalize(item.filling_material),
          }))}
          oralFindings={findings.map((item) => ({
            toothCode:
              typeof item.tooth_code === "number" ? item.tooth_code : null,
            surface: normalize(item.surface),
            code: normalize(item.code),
            note: normalize(item.note),
          }))}
        />
      </div>
    </div>
  );
}
