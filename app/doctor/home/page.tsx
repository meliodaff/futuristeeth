import { createServerSupabaseClient } from "@/lib/supabase/server";
import HomeClient from "./_components/HomeClient";

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<{ scope?: string }>;
}) {
  const resolvedSearchParams = (await searchParams) ?? {};
  const scope = (resolvedSearchParams.scope === "all" ? "all" : "mine") as
    | "mine"
    | "all";

  const supabase = await createServerSupabaseClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  let doctorId = "";
  let role: string | null = null;

  if (authUser?.id) {
    const [{ data: userData }, { data: doctorData }] = await Promise.all([
      supabase
        .from("users")
        .select("role")
        .eq("user_id", authUser.id)
        .maybeSingle(),
      supabase
        .from("doctors")
        .select("doctor_id")
        .eq("user_id", authUser.id)
        .maybeSingle(),
    ]);

    role = userData?.role ?? null;
    doctorId = doctorData?.doctor_id ?? "";
  }

  const canViewAllDoctors = role === "doctor" || role === "receptionist";

  const clinicToday = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  return (
    <HomeClient
      initialScope={scope}
      authUserId={authUser?.id || ""}
      canViewAllDoctors={canViewAllDoctors}
      doctorId={doctorId}
      role={role}
      clinicToday={clinicToday}
    />
  );
}
