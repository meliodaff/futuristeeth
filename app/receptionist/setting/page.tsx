import { createServerSupabaseClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import ReceptionistSettingsClient from "./_components/ReceptionistSettingsClient";

type UserRow = {
  role: "doctor" | "receptionist" | "patient";
  email: string;
  display_id: string | null;
};

type ReceptionistRow = {
  display_id: string | null;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  hire_date: string | null;
  profile_photo_url?: string | null;
  profile_image?: string | null;
};

export default async function ReceptionistSettingsPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser?.id) {
    redirect("/login");
  }

  const { data: userData } = await supabase
    .from("users")
    .select("role, email, display_id")
    .eq("user_id", authUser.id)
    .maybeSingle();

  const currentUser = userData as UserRow | null;

  if (!currentUser || currentUser.role !== "receptionist") {
    redirect("/receptionist/home");
  }

  const { data: receptionistData } = await supabase
    .from("receptionists")
    .select("*")
    .eq("user_id", authUser.id)
    .maybeSingle();

  const receptionistProfile = receptionistData as ReceptionistRow | null;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900">
          Settings
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-1">
          Manage your profile, security, and account preferences.
        </p>
      </div>

      <ReceptionistSettingsClient
        initialProfile={{
          email: currentUser.email,
          role: currentUser.role,
          userDisplayId:
            currentUser.display_id ||
            `USR-${authUser.id.slice(0, 8).toUpperCase()}`,
          staffDisplayId:
            receptionistProfile?.display_id ||
            `REC-${authUser.id.slice(0, 8).toUpperCase()}`,
          firstName: receptionistProfile?.first_name || "",
          lastName: receptionistProfile?.last_name || "",
          phone: receptionistProfile?.phone || "",
          hireDate: receptionistProfile?.hire_date || null,
          profilePhotoUrl:
            receptionistProfile?.profile_photo_url ||
            receptionistProfile?.profile_image ||
            null,
        }}
      />
    </div>
  );
}
