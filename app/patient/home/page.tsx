import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import PatientDashboard from "./_components/PatientDashboard";
import PatientWelcomeOnboarding from "./_components/PatientWelcomeOnboarding";

export default async function PatientHomePage() {
  const supabase = await createServerSupabaseClient();
  const patientSelectColumns =
    "patient_id, first_name, last_name, date_of_birth, gender, occupation, religion, email, phone, address, city, province, emergency_contact_name, emergency_contact_number:emergency_contact_phone, emergency_contact_rel, facebook_link, profile_photo_url, created_at";

  // Get current auth session
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Get role from users table — try by auth UUID first, then by email
  let userData = null;

  const { data: byId } = await supabase
    .from("users")
    .select("role, user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (byId) {
    userData = byId;
  } else if (user.email) {
    const { data: byEmail } = await supabase
      .from("users")
      .select("role, user_id")
      .eq("email", user.email)
      .maybeSingle();
    userData = byEmail;
  }

  if (!userData || userData.role !== "patient") redirect("/login");

  // Fetch patient record — try all possible ways to find it
  let patient = null;
  let patientLookupError: string | null = null;

  const fetchLatestPatientBy = async (field: "user_id" | "email", value: string) => {
    const { data, error } = await supabase
      .from("patients")
      .select(patientSelectColumns)
      .eq(field, value)
      .order("created_at", { ascending: false })
      .limit(1);

    if (error) {
      patientLookupError = error.message;
      return null;
    }

    if (!Array.isArray(data) || data.length === 0) {
      return null;
    }

    return data[0];
  };

  // 1. Try by Supabase Auth UUID
  const p1 = await fetchLatestPatientBy("user_id", user.id);
  if (p1) patient = p1;

  // 2. Try by the user_id stored in users table (may differ from auth UUID)
  if (!patient && userData.user_id !== user.id) {
    const p2 = await fetchLatestPatientBy("user_id", userData.user_id);
    if (p2) patient = p2;
  }

  // 3. Try by email — works for all account types
  if (!patient && user.email) {
    const p3 = await fetchLatestPatientBy("email", user.email);
    if (p3) patient = p3;
  }

  // If still not found, show a friendly error instead of redirecting to login
  if (!patient) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <div className="w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center mb-4">
          <span className="text-3xl">⚠️</span>
        </div>
        <h2 className="text-lg font-bold text-gray-800 mb-2">
          Patient record not found
        </h2>
        <p className="text-sm text-gray-500 max-w-sm">
          Your account exists but no patient record is linked to it. Please
          contact support or re-register.
        </p>
        {patientLookupError ? (
          <p className="mt-2 max-w-sm rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
            We could not load your patient profile right now: {patientLookupError}
          </p>
        ) : null}
        <p className="text-xs text-gray-400 mt-2">Logged in as: {user.email}</p>
        <a
          href="/logout"
          className="mt-6 px-4 py-2 bg-emerald-600 text-white text-sm font-semibold rounded-xl hover:bg-emerald-700 transition-colors"
        >
          Logout
        </a>
      </div>
    );
  }

  const { data: requiredConsentFormsData } = await supabase
    .from("consent_forms")
    .select("consent_form_id, title")
    .eq("is_active", true)
    .eq("is_required", true);

  const requiredConsentForms = (requiredConsentFormsData || []).map((form) => ({
    consent_form_id: String(form.consent_form_id),
    title: String(form.title || "Required consent"),
  }));

  const requiredConsentFormIds = requiredConsentForms.map(
    (form) => form.consent_form_id,
  );

  const latestVersionByForm = new Map<string, string>();

  if (requiredConsentFormIds.length > 0) {
    const { data: activeVersionsData } = await supabase
      .from("consent_form_versions")
      .select("consent_form_id, consent_form_version_id, effective_at")
      .eq("is_active", true)
      .in("consent_form_id", requiredConsentFormIds)
      .order("effective_at", { ascending: false });

    for (const version of activeVersionsData || []) {
      if (!latestVersionByForm.has(version.consent_form_id)) {
        latestVersionByForm.set(
          version.consent_form_id,
          version.consent_form_version_id,
        );
      }
    }
  }

  const requiredVersionIds = Array.from(latestVersionByForm.values());
  const acceptedVersionIds = new Set<string>();

  if (requiredVersionIds.length > 0) {
    const { data: acceptedResponsesData } = await supabase
      .from("patient_consent_responses")
      .select("consent_form_version_id")
      .eq("patient_id", patient.patient_id)
      .eq("decision", "accepted")
      .in("consent_form_version_id", requiredVersionIds);

    for (const response of acceptedResponsesData || []) {
      acceptedVersionIds.add(response.consent_form_version_id);
    }
  }

  const hasAcceptedAllRequiredConsents =
    requiredConsentFormIds.length === 0 ||
    requiredConsentFormIds.every((formId) => {
      const versionId = latestVersionByForm.get(formId);
      return Boolean(versionId && acceptedVersionIds.has(versionId));
    });

  const shouldShowOnboarding = !hasAcceptedAllRequiredConsents;

  if (shouldShowOnboarding) {
    return (
      <PatientWelcomeOnboarding
        patientId={patient.patient_id}
        patient={{
          first_name: patient.first_name ?? "Patient",
          last_name: patient.last_name ?? "",
          occupation: patient.occupation ?? "",
          religion: patient.religion ?? "",
          emergency_contact_name: patient.emergency_contact_name ?? "",
          emergency_contact_number: patient.emergency_contact_number ?? "",
          emergency_contact_rel: patient.emergency_contact_rel ?? "",
        }}
        requiredConsentForms={requiredConsentForms}
      />
    );
  }

  return (
    <PatientDashboard
      patient={{
        patient_id: patient.patient_id,
        first_name: patient.first_name ?? "Patient",
        last_name: patient.last_name ?? "",
        email: patient.email ?? user.email ?? "",
        phone: patient.phone ?? "",
        city: patient.city ?? "",
        province: patient.province ?? "",
        facebook_link: patient.facebook_link ?? "",
        profile_photo_url: patient.profile_photo_url ?? null,
        created_at: patient.created_at,
      }}
    />
  );
}
