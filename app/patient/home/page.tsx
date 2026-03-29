import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import PatientDashboard from "./_components/PatientDashboard";

export default async function PatientHomePage() {
  const supabase = await createServerSupabaseClient();

  // Get current auth session
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Get role from users table
  const { data: userData } = await supabase
    .from("users")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!userData || userData.role !== "patient") redirect("/login");

  // Fetch patient — try user_id first, then email fallback
  let { data: patient } = await supabase
    .from("patients")
    .select("patient_id, first_name, last_name, email, phone, city, province, facebook_link, profile_photo_url, created_at")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!patient) {
    const { data: byEmail } = await supabase
      .from("patients")
      .select("patient_id, first_name, last_name, email, phone, city, province, facebook_link, profile_photo_url, created_at")
      .eq("email", user.email!)
      .maybeSingle();
    patient = byEmail;
  }

  if (!patient) redirect("/login");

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