import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import PatientDashboard from "./_components/PatientDashboard";

export default async function PatientHomePage() {
  const supabase = await createServerSupabaseClient();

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

  // 1. Try by Supabase Auth UUID
  const { data: p1 } = await supabase
    .from("patients")
    .select(
      "patient_id, first_name, last_name, email, phone, city, province, facebook_link, profile_photo_url, created_at",
    )
    .eq("user_id", user.id)
    .maybeSingle();
  if (p1) patient = p1;

  // 2. Try by the user_id stored in users table (may differ from auth UUID)
  if (!patient && userData.user_id !== user.id) {
    const { data: p2 } = await supabase
      .from("patients")
      .select(
        "patient_id, first_name, last_name, email, phone, city, province, facebook_link, profile_photo_url, created_at",
      )
      .eq("user_id", userData.user_id)
      .maybeSingle();
    if (p2) patient = p2;
  }

  // 3. Try by email — works for all account types
  if (!patient && user.email) {
    const { data: p3 } = await supabase
      .from("patients")
      .select(
        "patient_id, first_name, last_name, email, phone, city, province, facebook_link, profile_photo_url, created_at",
      )
      .eq("email", user.email)
      .maybeSingle();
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
