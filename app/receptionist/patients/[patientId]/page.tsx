import Link from "next/link";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { FaArrowLeft } from "react-icons/fa";
import ProfileTabs from "./_components/ProfileTabs";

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
  )
    age -= 1;
  return age < 0 ? "-" : `${age}`;
};

const displayGender = (value?: string | null) => {
  if (!value) return "-";
  return value
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
};

const normalizeMedicalValue = (value: unknown): string => {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value))
    return value
      .map((i) => String(i).trim())
      .filter(Boolean)
      .join(", ");
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return "";
    }
  }
  return String(value);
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
  return supabase
    .from("patients")
    .select("*")
    .eq("id", patientId)
    .maybeSingle();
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
) {
  if (!patient) return { data: null, errorMessage: null };
  const patientKeys = [patient.patient_id, patient.id].filter(Boolean);
  if (patientKeys.length === 0)
    return { data: null, errorMessage: "Missing patient identifier." };

  let lastErrorMessage: string | null = null;
  for (const key of patientKeys as string[]) {
    const { data, error } = await supabase
      .from("medical_history")
      .select("*")
      .eq("patient_id", key)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data) return { data: data as MedicalHistoryRecord, errorMessage: null };
    if (error) lastErrorMessage = error.message;
  }
  return { data: null, errorMessage: lastErrorMessage };
}

export default async function ReceptionistPatientProfilePage({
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
  const contactNumber = patient?.contact_number || patient?.phone || "-";
  const emergencyContactName =
    patient?.emergency_contact_name || patient?.emergency_name || "-";
  const emergencyContactNumber =
    patient?.emergency_contact_number || patient?.emergency_number || "-";

  const [
    registeredBy,
    { data: medicalHistory, errorMessage: medicalHistoryError },
  ] = await Promise.all([
    patient ? loadReceptionistName(supabase, patient) : Promise.resolve("-"),
    loadMedicalHistory(supabase, patient),
  ]);

  const initialTab = tab || "personal";

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <Link
          href="/receptionist/patients"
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

      {patient && (
        <ProfileTabs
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
        />
      )}
    </div>
  );
}
