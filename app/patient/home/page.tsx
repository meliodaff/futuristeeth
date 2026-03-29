import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/actions/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import PatientDashboard from "./_components/PatientDashboard";

export default async function PatientHomePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "patient") redirect("/login");

  const supabase = await createServerSupabaseClient();
  const { data: patient } = await supabase
    .from("patients")
    .select("patient_id, first_name, last_name, email, phone, city, province, facebook_link, profile_photo_url, created_at")
    .eq("user_id", user.id)
    .single();

  if (!patient) redirect("/login");

  return <PatientDashboard patient={patient} />;
}