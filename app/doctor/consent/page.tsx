import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import ConsentAdminClient from "./_components/ConsentAdminClient";

export default async function DoctorConsentPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser?.id) {
    redirect("/login");
  }

  const { data: currentUser } = await supabase
    .from("users")
    .select("role, is_admin_doctor")
    .eq("user_id", authUser.id)
    .maybeSingle();

  const isAdminDoctor =
    currentUser?.role === "doctor" && currentUser?.is_admin_doctor === true;

  if (!isAdminDoctor) {
    redirect("/doctor/home");
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900">
          Consent Management
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-1">
          Admin-doctor only controls for consent forms and versions.
        </p>
      </div>
      <ConsentAdminClient authUserId={authUser.id} />
    </div>
  );
}
