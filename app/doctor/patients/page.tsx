import PatientsPageClient from "@/app/_components/patients/PatientsPageClient";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function ProfilePage({
  searchParams,
}: {
  searchParams?: Promise<{ search?: string }>;
}) {
  const resolvedSearchParams = (await searchParams) ?? {};
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <PatientsPageClient
      cacheKey={`doctor-patients|${user?.id || "anonymous"}`}
      profileBasePath="/doctor/patients"
      title="Patient Profiles"
      description="Select a patient to view profile tabs"
      initialSearchText={resolvedSearchParams.search || ""}
    />
  );
}
