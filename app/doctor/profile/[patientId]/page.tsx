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

type MedicalHistoryRecord = {
  patient_id?: string | null;
  blood_type?: string | null;
  allergies?: string | null;
  allergy_notes?: string | null;
  medications?: string | null;
  current_medications?: string | null;
  conditions?: string | null;
  medical_conditions?: string | null;
  smoking_status?: string | null;
  alcohol_use?: string | null;
  notes?: string | null;
  remarks?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
};

type MedicalHistoryLoadResult = {
  data: MedicalHistoryRecord | null;
  errorMessage: string | null;
};

type AppointmentRecord = {
  appointment_id?: string | null;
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
  id?: string | null;
  patient_id?: string | null;
  appointment_id?: string | null;
  medication_name?: string | null;
  drug_name?: string | null;
  medicine?: string | null;
  dosage?: string | null;
  dose?: string | null;
  frequency?: string | null;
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
  appointment_id?: string | null;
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
  cost?: number | null;
  amount?: number | null;
  fee?: number | null;
  price?: number | null;
  notes?: string | null;
  treatment_notes?: string | null;
  description?: string | null;
};

type TreatmentLoadResult = {
  data: TreatmentRecord[];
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
  if (entity.patient_name) return entity.patient_name;
  if (entity.full_name) return entity.full_name;
  if (entity.receptionist_name) return entity.receptionist_name;

  const combined = [entity.first_name, entity.middle_name, entity.last_name]
    .filter(Boolean)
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
  if (!registeredById) return "-";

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
      return formatName(result.data as ReceptionistRecord);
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
    "appointment_id,patient_id,appointment_date,appointment_time,type,status,reason,receptionist_notes,duration_minutes",
    "appointment_id,patient_id,appointment_date,appointment_time,appointment_type,status,reason,receptionist_notes,duration_minutes",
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

  return {
    data: (data as TreatmentRecord[] | null) ?? [],
    errorMessage: null,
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
  const { data: patientData, error } = await loadPatient(supabase, patientId);

  const patient = (patientData as PatientRecord | null) ?? null;
  const patientName = patient ? formatName(patient) : "Unknown Patient";

  const birthDate = patient?.birth_date || patient?.date_of_birth || null;
  const age = computeAge(birthDate);

  const emergencyContactName =
    patient?.emergency_contact_name || patient?.emergency_name || "-";

  const emergencyContactNumber =
    patient?.emergency_contact_number || patient?.emergency_number || "-";

  const contactNumber = patient?.contact_number || patient?.phone || "-";
  const registeredBy = patient
    ? await loadReceptionistName(supabase, patient)
    : "-";
  const { data: medicalHistory, errorMessage: medicalHistoryError } =
    await loadMedicalHistory(supabase, patient);
  const { data: appointmentRows, errorMessage: appointmentsError } =
    await loadAppointments(supabase, patient);
  const { data: prescriptionRows, errorMessage: prescriptionsError } =
    await loadPrescriptions(supabase, patient);
  const { data: billingRows, errorMessage: billingError } = await loadBilling(
    supabase,
    patient,
  );
  const { data: treatmentRows, errorMessage: treatmentsError } =
    await loadTreatments(supabase, patient);

  const appointments = appointmentRows.map((row) => ({
    appointmentId: String(row.appointment_id || ""),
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
        treatmentId: String(row.treatment_id || row.id || ""),
        treatmentDate,
        appointmentId: String(row.appointment_id || ""),
        teethTreated: teethTreated || "-",
        procedure:
          normalizeMedicalValue(row.procedure_name) ||
          normalizeMedicalValue(row.procedure) ||
          normalizeMedicalValue(row.treatment_type) ||
          normalizeMedicalValue(row.type) ||
          "-",
        doctor:
          normalizeMedicalValue(row.doctor_name) ||
          normalizeMedicalValue(row.doctor_id) ||
          "-",
        cost: typeof costValue === "number" ? costValue : 0,
        notes:
          normalizeMedicalValue(row.treatment_notes) ||
          normalizeMedicalValue(row.notes) ||
          normalizeMedicalValue(row.description) ||
          "-",
      };
    })
    .sort(
      (a, b) =>
        new Date(b.treatmentDate).getTime() -
        new Date(a.treatmentDate).getTime(),
    );

  const initialTab = tab || "personal";

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <Link
          href="/doctor/profile"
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

      {patient && (
        <ProfileTabs
          patientId={patientId}
          medicalPatientId={patient.patient_id || patient.id || patientId}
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
            normalizeMedicalValue(medicalHistory?.allergies) ||
            normalizeMedicalValue(medicalHistory?.allergy_notes)
          }
          medications={
            normalizeMedicalValue(medicalHistory?.medications) ||
            normalizeMedicalValue(medicalHistory?.current_medications)
          }
          medicalConditions={
            normalizeMedicalValue(medicalHistory?.conditions) ||
            normalizeMedicalValue(medicalHistory?.medical_conditions)
          }
          smokingStatus={normalizeMedicalValue(medicalHistory?.smoking_status)}
          alcoholUse={normalizeMedicalValue(medicalHistory?.alcohol_use)}
          medicalNotes={
            normalizeMedicalValue(medicalHistory?.notes) ||
            normalizeMedicalValue(medicalHistory?.remarks)
          }
          medicalHistoryUpdatedAt={formatDate(
            medicalHistory?.updated_at || medicalHistory?.created_at,
          )}
          appointments={appointments}
          prescriptions={prescriptions}
          billing={billing}
          treatments={treatments}
        />
      )}
    </div>
  );
}
