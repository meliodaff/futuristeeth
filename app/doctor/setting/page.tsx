import { createServerSupabaseClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import DoctorSettingsClient from "./_components/DoctorSettingsClient";

type UserRow = {
  role: "doctor" | "receptionist" | "patient";
  email: string;
  display_id: string | null;
  is_admin_doctor: boolean;
};

type DoctorRow = {
  display_id: string | null;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  specialization: string | null;
  license_number: string | null;
  schedule_start: string | null;
  schedule_end: string | null;
  available_days: string[] | null;
  profile_photo_url?: string | null;
  profile_image?: string | null;
};

export default async function SettingsPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser?.id) {
    redirect("/login");
  }

  const { data: userData } = await supabase
    .from("users")
    .select("role, email, display_id, is_admin_doctor")
    .eq("user_id", authUser.id)
    .maybeSingle();

  const currentUser = userData as UserRow | null;

  if (!currentUser || currentUser.role !== "doctor") {
    redirect("/doctor/home");
  }

  const { data: doctorData } = await supabase
    .from("doctors")
    .select("*")
    .eq("user_id", authUser.id)
    .maybeSingle();

  const doctorProfile = doctorData as DoctorRow | null;

  const scheduleStart = doctorProfile?.schedule_start
    ? doctorProfile.schedule_start.slice(0, 5)
    : "-";
  const scheduleEnd = doctorProfile?.schedule_end
    ? doctorProfile.schedule_end.slice(0, 5)
    : "-";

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

      <DoctorSettingsClient
        initialProfile={{
          email: currentUser.email,
          role: currentUser.role,
          userDisplayId:
            currentUser.display_id ||
            `USR-${authUser.id.slice(0, 8).toUpperCase()}`,
          staffDisplayId:
            doctorProfile?.display_id ||
            `DOC-${authUser.id.slice(0, 8).toUpperCase()}`,
          firstName: doctorProfile?.first_name || "",
          lastName: doctorProfile?.last_name || "",
          phone: doctorProfile?.phone || "",
          specialization: doctorProfile?.specialization || "-",
          licenseNumber: doctorProfile?.license_number || "-",
          scheduleLabel: `${scheduleStart} - ${scheduleEnd}`,
          availableDays: doctorProfile?.available_days || [],
          profilePhotoUrl:
            doctorProfile?.profile_photo_url || doctorProfile?.profile_image || null,
        }}
        isAdminDoctor={currentUser.is_admin_doctor === true}
      />
    </div>
  );
}
