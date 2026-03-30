import { createServerSupabaseClient } from "@/lib/supabase/server";
import Header from "./Header";

export default async function HeaderWrapper() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();

  let patientName = "Patient";
  let profileImage = "";

  if (user) {
    // Try by auth UUID first, then by email
    let patient = null;

    const { data: p1 } = await supabase
      .from("patients")
      .select("first_name, last_name, profile_photo_url")
      .eq("user_id", user.id)
      .maybeSingle();

    if (p1) {
      patient = p1;
    } else if (user.email) {
      const { data: p2 } = await supabase
        .from("patients")
        .select("first_name, last_name, profile_photo_url")
        .eq("email", user.email)
        .maybeSingle();
      patient = p2;
    }

    if (patient) {
      patientName = [patient.first_name, patient.last_name]
        .filter(Boolean)
        .join(" ") || "Patient";
      profileImage = patient.profile_photo_url || "";
    }
  }

  const dateFormatted = new Date().toLocaleDateString("en-PH", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <Header
      patientName={patientName}
      dateFormatted={dateFormatted}
      profileImage={profileImage}
    />
  );
}