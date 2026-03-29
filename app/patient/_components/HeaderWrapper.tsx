import { getCurrentUser } from "@/app/actions/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import Header from "./Header";

export default async function HeaderWrapper() {
  const user = await getCurrentUser();

  let patientName = "Patient";
  let dateFormatted = "";
  let profileImage = "";

  if (user) {
    const supabase = await createServerSupabaseClient();
    const { data: patient } = await supabase
      .from("patients")
      .select("first_name, last_name, profile_photo_url")
      .eq("user_id", user.id)
      .single();

    if (patient) {
      patientName = `${patient.first_name} ${patient.last_name}`;
      profileImage = patient.profile_photo_url || "";
    }
  }

  // Format today's date
  const now = new Date();
  dateFormatted = now.toLocaleDateString("en-PH", {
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