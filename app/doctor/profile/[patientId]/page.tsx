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

export default async function PatientProfileDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ patientId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { patientId } = await params;
  const { tab } = await searchParams;
  const activeTab = tab || "personal";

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

      {patient && (
        <ProfileTabs
          patientId={patientId}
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
        />
      )}
    </div>
  );
}
