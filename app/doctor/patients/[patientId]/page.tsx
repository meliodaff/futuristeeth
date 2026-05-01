import Link from "next/link";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import ProfileTabs from "./_components/ProfileTabs";
import { FaArrowLeft } from "react-icons/fa";

type PatientRecord = {
  patient_id?: string;
  id?: string;
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
  patient_name?: string | null;
  birth_date?: string | null;
  date_of_birth?: string | null;
  gender?: string | null;
  phone?: string | null;
  contact_number?: string | null;
  email?: string | null;
  emergency_contact_name?: string | null;
  emergency_name?: string | null;
  emergency_contact_phone?: string | null;
  emergency_contact_number?: string | null;
  emergency_number?: string | null;
  created_at?: string | null;
  registered_by?: string | null;
  registered_by_id?: string | null;
  created_by?: string | null;
  receptionist_id?: string | null;
};

type ReceptionistRecord = {
  receptionist_id?: string;
  id?: string;
  user_id?: string;
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
  full_name?: string | null;
  receptionist_name?: string | null;
};

type DoctorRecord = {
  doctor_id?: string;
  id?: string;
  user_id?: string;
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
  full_name?: string | null;
  doctor_name?: string | null;
};

type MedicalHistoryRecord = {
  patient_id?: string | null;
  blood_type?: string | null;
  allergies?: string | string[] | null;
  allergy_notes?: string | null;
  current_medications?: string | null;
  past_illnesses?: string | null;
  previous_surgeries?: string | null;
  other_conditions?: string | null;
  smoking_status?: string | null;
  alcohol_use?: string | null;
  general_notes?: string | null;
  is_pregnant?: boolean | null;
  has_diabetes?: boolean | null;
  has_hypertension?: boolean | null;
  has_heart_disease?: boolean | null;
  has_bleeding_disorder?: boolean | null;
  updated_at?: string | null;
  created_at?: string | null;
};

type MedicalHistoryLoadResult = {
  data: MedicalHistoryRecord | null;
  errorMessage: string | null;
};

type AppointmentRecord = {
  appointment_id?: string | null;
  display_id?: string | null;
  patient_id?: string | null;
  appointment_date?: string | null;
  appointment_time?: string | null;
  type?: string | null;
  appointment_type?: string | null;
  status?: string | null;
  reason?: string | null;
  receptionist_notes?: string | null;
  duration_minutes?: number | null;
};

type AppointmentLoadResult = {
  data: AppointmentRecord[];
  errorMessage: string | null;
};

type PrescriptionRecord = {
  prescription_id?: string | null;
  display_id?: string | null;
  id?: string | null;
  patient_id?: string | null;
  appointment_id?: string | null;
  medication_name?: string | null;
  drug_name?: string | null;
  medicine?: string | null;
  dosage?: string | null;
  dose?: string | null;
  frequency?: string | null;
  duration?: string | null;
  quantity?: number | string | null;
  instructions?: string | null;
  notes?: string | null;
  status?: string | null;
  prescribed_at?: string | null;
  created_at?: string | null;
};

type PrescriptionLoadResult = {
  data: PrescriptionRecord[];
  errorMessage: string | null;
};

type BillingRecord = {
  display_id?: string | null;
  bill_id?: string | null;
  id?: string | null;
  appointment_id?: string | null;
  total_amount?: number | null;
  amount_paid?: number | null;
  payment_status?: string | null;
  issued_at?: string | null;
  due_date?: string | null;
};

type BillingLoadResult = {
  data: BillingRecord[];
  errorMessage: string | null;
};

type TreatmentRecord = {
  treatment_id?: string | null;
  id?: string | null;
  display_id?: string | null;
  appointment_id?: string | null;
  appointment_display_id?: string | null;
  treatment_name?: string | null;
  treatment_date?: string | null;
  performed_at?: string | null;
  created_at?: string | null;
  tooth_codes?: string[] | string | null;
  teeth_treated?: string[] | string | null;
  tooth_code?: string | null;
  procedure_name?: string | null;
  procedure?: string | null;
  treatment_type?: string | null;
  type?: string | null;
  doctor_id?: string | null;
  doctor_name?: string | null;
  doctor_first_name?: string | null;
  doctor_last_name?: string | null;
  cost?: number | null;
  amount?: number | null;
  fee?: number | null;
  price?: number | null;
  notes?: string | null;
  treatment_notes?: string | null;
  description?: string | null;
  doctor_note_text?: string | null;
};

type TreatmentLoadResult = {
  data: TreatmentRecord[];
  errorMessage: string | null;
};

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
  chart_id?: string | null;
  tooth_code?: number | null;
  tooth_name?: string | null;
  is_primary?: boolean | null;
  status?: string | null;
  mobility_grade?: number | null;
  notes?: string | null;
  chart_code?: string | null;
  chart_code_note?: string | null;
};

type ToothSurfaceConditionRecord = {
  tooth_record_id?: string | null;
  surface?: string | null;
  condition?: string | null;
  filling_material?: string | null;
};

type ToothProcedureRecord = {
  tooth_record_id?: string | null;
  surface?: string | null;
  filling_material?: string | null;
  filling_quantity?: number | null;
  treatment_id?: string | null;
  treatment_name?: string | null;
  performed_at?: string | null;
};

type OralChartFindingRecord = {
  tooth_code?: number | null;
  surface?: string | null;
  code?: string | null;
  note?: string | null;
};

type OralChartLoadResult = {
  chart: OralChartRecord | null;
  teeth: ToothRecord[];
  surfaceConditions: ToothSurfaceConditionRecord[];
  procedures: ToothProcedureRecord[];
  findings: OralChartFindingRecord[];
  errorMessage: string | null;
};

const formatName = (entity: {
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
  patient_name?: string | null;
  full_name?: string | null;
  receptionist_name?: string | null;
}) => {
  const toTitleCase = (value?: string | null) =>
    String(value || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(" ");

  const patientName = toTitleCase(entity.patient_name);
  if (patientName) return patientName;

  const fullName = toTitleCase(entity.full_name);
  if (fullName) return fullName;

  const receptionistName = toTitleCase(entity.receptionist_name);
  if (receptionistName) return receptionistName;

  const combined = [entity.first_name, entity.middle_name, entity.last_name]
    .filter(Boolean)
    .map((part) => toTitleCase(part))
    .join(" ")
    .trim();

  return combined || "-";
};

const formatDate = (value?: string | null) => {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "2-digit",
    year: "numeric",
  });
};

const computeAge = (value?: string | null) => {
  if (!value) return "-";

  const birthDate = new Date(value);
  if (Number.isNaN(birthDate.getTime())) return "-";

  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();

  if (
    monthDiff < 0 ||
    (monthDiff === 0 && today.getDate() < birthDate.getDate())
  ) {
    age -= 1;
  }

  return age < 0 ? "-" : `${age}`;
};

const displayGender = (value?: string | null) => {
  if (!value) return "-";
  return value
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

const getRegisteredById = (patient: PatientRecord) =>
  patient.registered_by ||
  patient.registered_by_id ||
  patient.created_by ||
  patient.receptionist_id ||
  null;

async function loadPatient(supabase: any, patientId: string) {
  const byPatientId = await supabase
    .from("patients")
    .select("*")
    .eq("patient_id", patientId)
    .maybeSingle();

  if (byPatientId.data) return byPatientId;

  const byId = await supabase
    .from("patients")
    .select("*")
    .eq("id", patientId)
    .maybeSingle();

  return byId;
}

async function loadReceptionistName(supabase: any, patient: PatientRecord) {
  const registeredById = getRegisteredById(patient);
  if (!registeredById) return "Self-registered";

  const attempts = [
    supabase
      .from("receptionists")
      .select("*")
      .eq("receptionist_id", registeredById)
      .maybeSingle(),
    supabase
      .from("receptionists")
      .select("*")
      .eq("id", registeredById)
      .maybeSingle(),
    supabase
      .from("receptionists")
      .select("*")
      .eq("user_id", registeredById)
      .maybeSingle(),
  ];

  for (const attempt of attempts) {
    const result = await attempt;
    if (result.data) {
      return `${formatName(result.data as ReceptionistRecord)} (Receptionist)`;
    }
  }

  const doctorAttempts = [
    supabase
      .from("doctors")
      .select("*")
      .eq("doctor_id", registeredById)
      .maybeSingle(),
    supabase.from("doctors").select("*").eq("id", registeredById).maybeSingle(),
    supabase
      .from("doctors")
      .select("*")
      .eq("user_id", registeredById)
      .maybeSingle(),
  ];

  for (const attempt of doctorAttempts) {
    const result = await attempt;
    if (result.data) {
      return `${formatName(result.data as DoctorRecord)} (Doctor)`;
    }
  }

  return registeredById;
}

async function loadMedicalHistory(
  supabase: any,
  patient: PatientRecord | null,
): Promise<MedicalHistoryLoadResult> {
  if (!patient) return { data: null, errorMessage: null };

  const patientKeys = [patient.patient_id, patient.id].filter(Boolean);
  if (patientKeys.length === 0) {
    return { data: null, errorMessage: "Missing patient identifier." };
  }

  let lastErrorMessage: string | null = null;

  for (const key of patientKeys as string[]) {
    const { data, error } = await supabase
      .from("medical_history")
      .select("*")
      .eq("patient_id", key)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (data) {
      return { data: data as MedicalHistoryRecord, errorMessage: null };
    }

    if (error) {
      lastErrorMessage = error.message;
    }
  }

  return { data: null, errorMessage: lastErrorMessage };
}

async function loadAppointments(
  supabase: any,
  patient: PatientRecord | null,
): Promise<AppointmentLoadResult> {
  if (!patient) return { data: [], errorMessage: null };

  const patientKeys = [patient.patient_id, patient.id].filter(Boolean);
  if (patientKeys.length === 0) {
    return { data: [], errorMessage: "Missing patient identifier." };
  }

  const allRows: AppointmentRecord[] = [];
  let lastErrorMessage: string | null = null;
  const appointmentSelectVariants = [
    "appointment_id,display_id,patient_id,appointment_date,appointment_time,type,status,reason,receptionist_notes,duration_minutes",
    "appointment_id,display_id,patient_id,appointment_date,appointment_time,appointment_type,status,reason,receptionist_notes,duration_minutes",
  ];

  for (const key of patientKeys as string[]) {
    let data: AppointmentRecord[] | null = null;
    let errorMessage: string | null = null;

    for (const selectClause of appointmentSelectVariants) {
      const { data: variantData, error } = await supabase
        .from("appointments")
        .select(selectClause)
        .eq("patient_id", key)
        .order("appointment_date", { ascending: false })
        .order("appointment_time", { ascending: false });

      if (!error) {
        data = (variantData as AppointmentRecord[]) || [];
        errorMessage = null;
        break;
      }

      errorMessage = error.message;
    }

    if (errorMessage) {
      lastErrorMessage = errorMessage;
      continue;
    }

    if (data && data.length > 0) {
      allRows.push(...data);
    }
  }

  const dedupedRows = allRows.filter((row, index, arr) => {
    const rowId = row.appointment_id;
    if (!rowId) return true;
    return arr.findIndex((item) => item.appointment_id === rowId) === index;
  });

  return {
    data: dedupedRows,
    errorMessage: dedupedRows.length > 0 ? null : lastErrorMessage,
  };
}

async function loadPrescriptions(
  supabase: any,
  patient: PatientRecord | null,
): Promise<PrescriptionLoadResult> {
  if (!patient) return { data: [], errorMessage: null };

  const patientKeys = [patient.patient_id, patient.id].filter(
    Boolean,
  ) as string[];
  if (patientKeys.length === 0) {
    return { data: [], errorMessage: "Missing patient identifier." };
  }

  const allRows: PrescriptionRecord[] = [];
  let lastErrorMessage: string | null = null;

  for (const key of patientKeys) {
    const { data, error } = await supabase
      .from("prescriptions")
      .select("*")
      .eq("patient_id", key)
      .order("prescribed_at", { ascending: false });

    if (error) {
      lastErrorMessage = error.message;
      continue;
    }

    if (data && data.length > 0) {
      allRows.push(...(data as PrescriptionRecord[]));
    }
  }

  // Fallback path: some schemas store appointment_id but not patient_id on prescriptions.
  if (allRows.length === 0) {
    const appointmentIds = (await loadAppointments(supabase, patient)).data
      .map((appointment) => appointment.appointment_id)
      .filter(Boolean) as string[];

    if (appointmentIds.length > 0) {
      const { data, error } = await supabase
        .from("prescriptions")
        .select("*")
        .in("appointment_id", appointmentIds)
        .order("prescribed_at", { ascending: false });

      if (error) {
        lastErrorMessage = error.message;
      } else if (data && data.length > 0) {
        allRows.push(...(data as PrescriptionRecord[]));
      }
    }
  }

  const dedupedRows = allRows.filter((row, index, arr) => {
    const rowId = row.prescription_id || row.id;
    if (!rowId) return true;
    return (
      arr.findIndex((item) => (item.prescription_id || item.id) === rowId) ===
      index
    );
  });

  return {
    data: dedupedRows,
    errorMessage: dedupedRows.length > 0 ? null : lastErrorMessage,
  };
}

async function loadBilling(
  supabase: any,
  patient: PatientRecord | null,
): Promise<BillingLoadResult> {
  if (!patient) return { data: [], errorMessage: null };

  const appointmentsResult = await loadAppointments(supabase, patient);
  const appointmentIds = appointmentsResult.data
    .map((appointment) => appointment.appointment_id)
    .filter(Boolean) as string[];

  if (appointmentIds.length === 0) {
    return {
      data: [],
      errorMessage: appointmentsResult.errorMessage,
    };
  }

  const { data, error } = await supabase
    .from("bills")
    .select("*")
    .in("appointment_id", appointmentIds)
    .order("issued_at", { ascending: false });

  if (error) {
    return { data: [], errorMessage: error.message };
  }

  return {
    data: (data as BillingRecord[] | null) ?? [],
    errorMessage: null,
  };
}

async function loadTreatments(
  supabase: any,
  patient: PatientRecord | null,
): Promise<TreatmentLoadResult> {
  if (!patient) return { data: [], errorMessage: null };

  const appointmentsResult = await loadAppointments(supabase, patient);
  const appointmentIds = appointmentsResult.data
    .map((appointment) => appointment.appointment_id)
    .filter(Boolean) as string[];

  if (appointmentIds.length === 0) {
    return {
      data: [],
      errorMessage: appointmentsResult.errorMessage,
    };
  }

  const { data, error } = await supabase
    .from("treatments")
    .select("*")
    .in("appointment_id", appointmentIds);

  if (error) {
    return { data: [], errorMessage: error.message };
  }

  const treatmentRows = (data as TreatmentRecord[] | null) ?? [];

  // Fetch appointment display_ids and doctor names in parallel
  const [aptDisplayResult, doctorResult] = await Promise.all([
    supabase
      .from("appointments")
      .select("appointment_id,display_id,type")
      .in("appointment_id", appointmentIds),
    supabase.from("doctors").select("doctor_id,first_name,last_name"),
  ]);

  const aptDisplayMap = new Map<
    string,
    { displayId: string; appointmentType: string }
  >();
  (aptDisplayResult.data || []).forEach((row: any) => {
    if (row.appointment_id) {
      aptDisplayMap.set(String(row.appointment_id), {
        displayId: String(row.display_id || ""),
        appointmentType: String(row.type || "").toLowerCase(),
      });
    }
  });

  const doctorNameMap = new Map<string, { first: string; last: string }>();
  (doctorResult.data || []).forEach((row: any) => {
    if (row.doctor_id) {
      doctorNameMap.set(String(row.doctor_id), {
        first: String(row.first_name || ""),
        last: String(row.last_name || ""),
      });
    }
  });

  const { data: doctorNotesData, error: doctorNotesError } = await supabase
    .from("doctor_notes")
    .select("appointment_id,note_text")
    .in("appointment_id", appointmentIds);

  if (doctorNotesError) {
    return { data: treatmentRows, errorMessage: doctorNotesError.message };
  }

  const doctorNoteByAppointment = new Map<string, string>();
  (doctorNotesData || []).forEach((row: any) => {
    const appointmentId = String(row.appointment_id || "").trim();
    const noteText = String(row.note_text || "").trim();

    if (!appointmentId || !noteText) return;
    if (!doctorNoteByAppointment.has(appointmentId)) {
      doctorNoteByAppointment.set(appointmentId, noteText);
    }
  });

  const enrichedTreatments = treatmentRows.map((row) => {
    const appointmentId = String(row.appointment_id || "").trim();
    const doctorId = String(row.doctor_id || "").trim();
    const doctorNames = doctorId ? doctorNameMap.get(doctorId) : undefined;
    return {
      ...row,
      appointment_display_id: appointmentId
        ? (aptDisplayMap.get(appointmentId)?.displayId ?? null)
        : null,
      appointment_type: appointmentId
        ? (aptDisplayMap.get(appointmentId)?.appointmentType ?? null)
        : null,
      doctor_first_name: doctorNames?.first ?? null,
      doctor_last_name: doctorNames?.last ?? null,
      doctor_note_text: appointmentId
        ? (doctorNoteByAppointment.get(appointmentId) ?? null)
        : null,
    };
  });

  return {
    data: enrichedTreatments,
    errorMessage: null,
  };
}

async function loadOralChartData(
  supabase: any,
  patient: PatientRecord | null,
): Promise<OralChartLoadResult> {
  if (!patient) {
    return {
      chart: null,
      teeth: [],
      surfaceConditions: [],
      procedures: [],
      findings: [],
      errorMessage: null,
    };
  }

  const patientKeys = [patient.patient_id, patient.id].filter(
    Boolean,
  ) as string[];

  if (patientKeys.length === 0) {
    return {
      chart: null,
      teeth: [],
      surfaceConditions: [],
      procedures: [],
      findings: [],
      errorMessage: "Missing patient identifier.",
    };
  }

  let chart: OralChartRecord | null = null;
  let lastErrorMessage: string | null = null;

  for (const key of patientKeys) {
    const { data, error } = await supabase
      .from("oral_charts")
      .select("*")
      .eq("patient_id", key)
      .maybeSingle();

    if (data) {
      chart = data as OralChartRecord;
      break;
    }

    if (error) {
      lastErrorMessage = error.message;
    }
  }

  if (!chart?.chart_id) {
    return {
      chart: null,
      teeth: [],
      surfaceConditions: [],
      procedures: [],
      findings: [],
      errorMessage: lastErrorMessage,
    };
  }

  const { data: teethData, error: teethError } = await supabase
    .from("tooth_records")
    .select(
      "tooth_record_id,chart_id,tooth_code,tooth_name,is_primary,status,mobility_grade,notes,chart_code,chart_code_note",
    )
    .eq("chart_id", chart.chart_id)
    .order("tooth_code", { ascending: true });

  if (teethError) {
    return {
      chart,
      teeth: [],
      surfaceConditions: [],
      procedures: [],
      findings: [],
      errorMessage: teethError.message,
    };
  }

  const teeth = (teethData as ToothRecord[] | null) ?? [];
  const toothRecordIds = teeth
    .map((item) => item.tooth_record_id)
    .filter(Boolean) as string[];

  let surfaceConditions: ToothSurfaceConditionRecord[] = [];
  let procedures: ToothProcedureRecord[] = [];
  if (toothRecordIds.length > 0) {
    const { data: surfaceData, error: surfaceError } = await supabase
      .from("tooth_surface_conditions")
      .select("tooth_record_id,surface,condition,filling_material")
      .in("tooth_record_id", toothRecordIds);

    if (surfaceError) {
      return {
        chart,
        teeth,
        surfaceConditions: [],
        procedures: [],
        findings: [],
        errorMessage: surfaceError.message,
      };
    }

    surfaceConditions =
      (surfaceData as ToothSurfaceConditionRecord[] | null) ?? [];

    const { data: linkRows, error: linkError } = await supabase
      .from("treatment_tooth_links")
      .select(
        "tooth_record_id,surface,filling_material,filling_quantity,treatment_id",
      )
      .in("tooth_record_id", toothRecordIds);

    if (linkError) {
      return {
        chart,
        teeth,
        surfaceConditions,
        procedures: [],
        findings: [],
        errorMessage: linkError.message,
      };
    }

    const treatmentIds = Array.from(
      new Set(
        ((linkRows as { treatment_id?: string | null }[] | null) ?? [])
          .map((row) => String(row?.treatment_id || "").trim())
          .filter(Boolean),
      ),
    );

    const treatmentNameById = new Map<string, string>();
    const treatmentDateById = new Map<string, string>();
    if (treatmentIds.length > 0) {
      const { data: treatmentRows, error: treatmentError } = await supabase
        .from("treatments")
        .select("treatment_id,treatment_name,performed_at")
        .in("treatment_id", treatmentIds);

      if (treatmentError) {
        return {
          chart,
          teeth,
          surfaceConditions,
          procedures: [],
          findings: [],
          errorMessage: treatmentError.message,
        };
      }

      (
        treatmentRows as
          | {
              treatment_id?: string | null;
              treatment_name?: string | null;
              performed_at?: string | null;
            }[]
          | null
      )?.forEach((row) => {
        const id = String(row?.treatment_id || "").trim();
        if (!id) return;
        treatmentNameById.set(id, String(row?.treatment_name || "").trim());
        if (row?.performed_at) {
          treatmentDateById.set(id, row.performed_at);
        }
      });
    }

    procedures = (
      (linkRows as
        | {
            tooth_record_id?: string | null;
            surface?: string | null;
            filling_material?: string | null;
            filling_quantity?: number | null;
            treatment_id?: string | null;
          }[]
        | null) ?? []
    )
      .map((row) => {
        const treatmentId = String(row?.treatment_id || "").trim();
        return {
          tooth_record_id: row?.tooth_record_id ?? null,
          surface: row?.surface ?? null,
          filling_material: row?.filling_material ?? null,
          filling_quantity:
            typeof row?.filling_quantity === "number"
              ? row.filling_quantity
              : null,
          treatment_id: treatmentId || null,
          treatment_name: treatmentId
            ? treatmentNameById.get(treatmentId) || null
            : null,
          performed_at: treatmentId
            ? treatmentDateById.get(treatmentId) || null
            : null,
        };
      })
      .filter((row) => row.tooth_record_id && row.treatment_name);
  }

  const { data: findingsData, error: findingsError } = await supabase
    .from("oral_chart_findings")
    .select("tooth_code,surface,code,note")
    .eq("chart_id", chart.chart_id)
    .order("tooth_code", { ascending: true });

  const findings = findingsError
    ? []
    : ((findingsData as OralChartFindingRecord[] | null) ?? []);

  return {
    chart,
    teeth,
    surfaceConditions,
    procedures,
    findings,
    errorMessage: findingsError
      ? "Oral chart findings table is not available yet."
      : null,
  };
}

const prettifyEnumLabel = (value: string) => {
  if (!value) return "-";
  return value
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

const normalizeMedicalValue = (value: unknown): string => {
  if (value === null || value === undefined) return "";

  if (Array.isArray(value)) {
    return value
      .map((item) => String(item).trim())
      .filter(Boolean)
      .join(", ");
  }

  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return "";
    }
  }

  return String(value);
};

export default async function PatientProfileDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ patientId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { patientId } = await params;
  const { tab } = await searchParams;

  const supabase = await createServerSupabaseClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  let currentDoctorId = "";
  if (authUser?.id) {
    const { data: doctorProfile } = await supabase
      .from("doctors")
      .select("doctor_id")
      .eq("user_id", authUser.id)
      .maybeSingle();

    currentDoctorId = String(doctorProfile?.doctor_id || "").trim();
  }

  const { data: patientData, error } = await loadPatient(supabase, patientId);

  const patient = (patientData as PatientRecord | null) ?? null;
  const patientName = patient ? formatName(patient) : "Unknown Patient";

  const birthDate = patient?.birth_date || patient?.date_of_birth || null;
  const age = computeAge(birthDate);

  const emergencyContactName =
    patient?.emergency_contact_name || patient?.emergency_name || "-";

  const emergencyContactNumber =
    patient?.emergency_contact_phone ||
    patient?.emergency_contact_number ||
    patient?.emergency_number ||
    "-";

  const contactNumber = patient?.contact_number || patient?.phone || "-";

  const [
    registeredBy,
    { data: medicalHistory, errorMessage: medicalHistoryError },
    { data: appointmentRows, errorMessage: appointmentsError },
    { data: prescriptionRows, errorMessage: prescriptionsError },
    { data: billingRows, errorMessage: billingError },
    { data: treatmentRows, errorMessage: treatmentsError },
    {
      chart: oralChart,
      teeth: oralTeeth,
      surfaceConditions: oralSurfaceConditions,
      procedures: oralProcedures,
      findings: oralFindings,
      errorMessage: oralChartError,
    },
  ] = await Promise.all([
    patient ? loadReceptionistName(supabase, patient) : Promise.resolve("-"),
    loadMedicalHistory(supabase, patient),
    loadAppointments(supabase, patient),
    loadPrescriptions(supabase, patient),
    loadBilling(supabase, patient),
    loadTreatments(supabase, patient),
    loadOralChartData(supabase, patient),
  ]);

  const appointments = appointmentRows.map((row) => ({
    appointmentId: String(row.appointment_id || ""),
    appointmentDisplayId: String(row.display_id || ""),
    appointmentDate: row.appointment_date || "",
    appointmentTime: row.appointment_time || "",
    appointmentType: row.type || row.appointment_type || "-",
    status: prettifyEnumLabel(row.status || ""),
    reason: normalizeMedicalValue(row.reason),
    receptionistNotes: normalizeMedicalValue(row.receptionist_notes),
    durationMinutes:
      typeof row.duration_minutes === "number" ? row.duration_minutes : null,
  }));

  const prescriptions = prescriptionRows.map((row) => ({
    prescriptionId: String(row.prescription_id || row.id || ""),
    prescriptionDisplayId: normalizeMedicalValue(row.display_id) || "-",
    medication:
      normalizeMedicalValue(row.medication_name) ||
      normalizeMedicalValue(row.drug_name) ||
      normalizeMedicalValue(row.medicine) ||
      "-",
    dosage:
      normalizeMedicalValue(row.dosage) ||
      normalizeMedicalValue(row.dose) ||
      "-",
    frequency: normalizeMedicalValue(row.frequency) || "-",
    duration: normalizeMedicalValue(row.duration) || "-",
    quantity:
      row.quantity === null || row.quantity === undefined
        ? "-"
        : String(row.quantity),
    instructions: normalizeMedicalValue(row.instructions) || "-",
    notes: normalizeMedicalValue(row.notes) || "-",
    status: prettifyEnumLabel(normalizeMedicalValue(row.status)),
    prescribedDate: row.prescribed_at || row.created_at || "",
  }));

  const billing = billingRows.map((row) => {
    const totalAmount =
      typeof row.total_amount === "number" ? row.total_amount : 0;
    const amountPaid =
      typeof row.amount_paid === "number" ? row.amount_paid : 0;

    return {
      displayId: row.display_id ? String(row.display_id) : "",
      billId: String(row.bill_id || row.id || ""),
      appointmentId: String(row.appointment_id || ""),
      totalAmount,
      amountPaid,
      balance: Math.max(totalAmount - amountPaid, 0),
      paymentStatus: prettifyEnumLabel(
        normalizeMedicalValue(row.payment_status),
      ),
      issuedDate: row.issued_at || "",
      dueDate: row.due_date || "",
    };
  });

  const treatments = treatmentRows
    .map((row) => {
      const costCandidates = [row.cost, row.amount, row.fee, row.price];
      const costValue = costCandidates.find(
        (value) => typeof value === "number",
      );

      const teethRaw =
        row.tooth_codes || row.teeth_treated || row.tooth_code || "";

      const teethTreated = Array.isArray(teethRaw)
        ? teethRaw.join(", ")
        : normalizeMedicalValue(teethRaw);

      const treatmentDate =
        row.treatment_date || row.performed_at || row.created_at || "";

      return {
        displayId: String(row.display_id || ""),
        treatmentId: String(row.treatment_id || row.id || ""),
        treatmentDate,
        appointmentId: String(
          row.appointment_display_id || row.appointment_id || "",
        ),
        teethTreated: teethTreated || "-",
        procedure:
          prettifyEnumLabel(normalizeMedicalValue(row.treatment_name)) ||
          normalizeMedicalValue(row.procedure_name) ||
          normalizeMedicalValue(row.procedure) ||
          normalizeMedicalValue(row.treatment_type) ||
          normalizeMedicalValue(row.type) ||
          "-",
        doctor: (() => {
          const first = normalizeMedicalValue(row.doctor_first_name);
          const last = normalizeMedicalValue(row.doctor_last_name);
          if (first || last) return `${first} ${last}`.trim();
          return (
            normalizeMedicalValue(row.doctor_name) ||
            normalizeMedicalValue(row.doctor_id) ||
            "-"
          );
        })(),
        cost: typeof costValue === "number" ? costValue : 0,
        notes:
          normalizeMedicalValue(row.treatment_notes) ||
          normalizeMedicalValue(row.notes) ||
          normalizeMedicalValue(row.description) ||
          "",
        clinicalNote: normalizeMedicalValue(row.doctor_note_text) || "",
      };
    })
    .sort(
      (a, b) =>
        new Date(b.treatmentDate).getTime() -
        new Date(a.treatmentDate).getTime(),
    );

  const oralChartPayload = oralChart
    ? {
        chartId: String(oralChart.chart_id || ""),
        numberingSystem: oralChart.numbering_sys || "fdi",
        notes: normalizeMedicalValue(oralChart.notes),
        examDate: oralChart.exam_date || "",
        periodontalStatus: normalizeMedicalValue(oralChart.periodontal_status),
        occlusionClassification: normalizeMedicalValue(
          oralChart.occlusion_classification,
        ),
        overjetMm:
          typeof oralChart.overjet_mm === "number"
            ? oralChart.overjet_mm
            : null,
        overbiteMm:
          typeof oralChart.overbite_mm === "number"
            ? oralChart.overbite_mm
            : null,
        midlineDeviationMm:
          typeof oralChart.midline_deviation_mm === "number"
            ? oralChart.midline_deviation_mm
            : null,
        hasCrossbite: Boolean(oralChart.has_crossbite),
        applianceOrthodontic: Boolean(oralChart.appliance_orthodontic),
        applianceStayplate: Boolean(oralChart.appliance_stayplate),
        applianceOther: normalizeMedicalValue(oralChart.appliance_other),
        tmdClenching: Boolean(oralChart.tmd_clenching),
        tmdClicking: Boolean(oralChart.tmd_clicking),
        tmdTrismus: Boolean(oralChart.tmd_trismus),
        tmdMuscleSpasm: Boolean(oralChart.tmd_muscle_spasm),
        intraoralNotes: normalizeMedicalValue(oralChart.intraoral_notes),
        updatedAt: oralChart.updated_at || oralChart.created_at || "",
      }
    : null;

  const initialTab = tab || "personal";

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <Link
          href="/doctor/patients"
          className="inline-flex items-center gap-2 text-sm text-slate-700 hover:text-slate-900"
        >
          <FaArrowLeft className="text-xs" aria-hidden="true" />
          Back to Patient List
        </Link>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900 mt-2">
          {patientName}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-1">
          Patient profile details
        </p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
          Failed to load patient profile: {error.message}
        </div>
      )}

      {!patient && !error && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-800">
          Patient record not found.
        </div>
      )}

      {patient && medicalHistoryError && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-800">
          Medical history could not be loaded: {medicalHistoryError}
        </div>
      )}

      {patient && appointmentsError && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-800">
          Appointments could not be loaded: {appointmentsError}
        </div>
      )}

      {patient && prescriptionsError && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-800">
          Prescriptions could not be loaded: {prescriptionsError}
        </div>
      )}

      {patient && billingError && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-800">
          Billing could not be loaded: {billingError}
        </div>
      )}

      {patient && treatmentsError && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-800">
          Treatments could not be loaded: {treatmentsError}
        </div>
      )}

      {patient && oralChartError && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-800">
          Oral chart details could not be fully loaded: {oralChartError}
        </div>
      )}

      {patient && (
        <ProfileTabs
          patientId={patientId}
          medicalPatientId={patient.patient_id || patient.id || patientId}
          currentDoctorId={currentDoctorId}
          initialTab={initialTab}
          patientName={patientName}
          birthDate={formatDate(birthDate)}
          age={age}
          gender={displayGender(patient?.gender)}
          contactNumber={contactNumber}
          email={patient?.email || "-"}
          emergencyContactName={emergencyContactName}
          emergencyContactNumber={emergencyContactNumber}
          registeredDate={formatDate(patient?.created_at)}
          registeredBy={registeredBy}
          bloodType={normalizeMedicalValue(medicalHistory?.blood_type)}
          allergies={
            normalizeMedicalValue(medicalHistory?.allergy_notes) ||
            normalizeMedicalValue(medicalHistory?.allergies)
          }
          medications={normalizeMedicalValue(
            medicalHistory?.current_medications,
          )}
          medicalConditions={normalizeMedicalValue(
            medicalHistory?.other_conditions,
          )}
          smokingStatus={normalizeMedicalValue(medicalHistory?.smoking_status)}
          alcoholUse={normalizeMedicalValue(medicalHistory?.alcohol_use)}
          medicalNotes={normalizeMedicalValue(medicalHistory?.general_notes)}
          pastIllnesses={normalizeMedicalValue(medicalHistory?.past_illnesses)}
          previousSurgeries={normalizeMedicalValue(
            medicalHistory?.previous_surgeries,
          )}
          isPregnant={Boolean(medicalHistory?.is_pregnant)}
          hasDiabetes={Boolean(medicalHistory?.has_diabetes)}
          hasHypertension={Boolean(medicalHistory?.has_hypertension)}
          hasHeartDisease={Boolean(medicalHistory?.has_heart_disease)}
          hasBleedingDisorder={Boolean(medicalHistory?.has_bleeding_disorder)}
          medicalHistoryUpdatedAt={formatDate(
            medicalHistory?.updated_at || medicalHistory?.created_at,
          )}
          appointments={appointments}
          prescriptions={prescriptions}
          billing={billing}
          treatments={treatments}
          oralChart={oralChartPayload}
          oralTeeth={oralTeeth.map((item) => ({
            toothRecordId: String(item.tooth_record_id || ""),
            toothCode:
              typeof item.tooth_code === "number" ? item.tooth_code : null,
            toothName: normalizeMedicalValue(item.tooth_name),
            isPrimary: Boolean(item.is_primary),
            status: normalizeMedicalValue(item.status),
            mobilityGrade:
              typeof item.mobility_grade === "number"
                ? item.mobility_grade
                : null,
            notes: normalizeMedicalValue(item.notes),
            chartCode: normalizeMedicalValue(item.chart_code),
            chartCodeNote: normalizeMedicalValue(item.chart_code_note),
          }))}
          oralSurfaceConditions={oralSurfaceConditions.map((item) => ({
            toothRecordId: String(item.tooth_record_id || ""),
            surface: normalizeMedicalValue(item.surface),
            condition: normalizeMedicalValue(item.condition),
            fillingMaterial: normalizeMedicalValue(item.filling_material),
          }))}
          oralProcedures={oralProcedures.map((item) => ({
            toothRecordId: String(item.tooth_record_id || ""),
            surface: normalizeMedicalValue(item.surface),
            fillingMaterial: normalizeMedicalValue(item.filling_material),
            fillingQuantity:
              typeof item.filling_quantity === "number"
                ? item.filling_quantity
                : null,
            treatmentId: normalizeMedicalValue(item.treatment_id),
            treatmentName: normalizeMedicalValue(item.treatment_name),
            performedAt: normalizeMedicalValue(item.performed_at),
          }))}
          oralFindings={oralFindings.map((item) => ({
            toothCode:
              typeof item.tooth_code === "number" ? item.tooth_code : null,
            surface: normalizeMedicalValue(item.surface),
            code: normalizeMedicalValue(item.code),
            note: normalizeMedicalValue(item.note),
          }))}
        />
      )}
    </div>
  );
}
