import PatientsPageClient from "@/app/_components/patients/PatientsPageClient";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function ReceptionistPatientsPage() {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <PatientsPageClient
      cacheKey={`receptionist-patients|${user?.id || "anonymous"}`}
      profileBasePath="/receptionist/patients"
      title="Patients"
      description="Select a patient to view their profile"
    />
  );
}
