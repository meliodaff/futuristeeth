import PatientsPageClient from "@/app/_components/patients/PatientsPageClient";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function ProfilePage() {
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
      theme={{
        pageClassName: "space-y-4 sm:space-y-6",
        titleClassName:
          "text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900",
        descriptionClassName: "text-sm sm:text-base text-slate-600 mt-1",
        containerClassName:
          "bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden",
        tableClassName: "w-full min-w-180",
        headClassName: "bg-slate-50 border-b border-slate-200",
        headCellClassName:
          "px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide",
        rowClassName:
          "border-b border-slate-100 last:border-b-0 hover:bg-slate-50",
        cellClassName: "text-slate-700",
        nameCellClassName: "text-slate-900 font-medium",
        linkClassName: "block px-4 py-3 text-slate-700",
        nameLinkClassName: "block px-4 py-3 text-slate-900",
        emptyClassName: "px-4 py-8 text-center text-sm text-slate-600",
        errorClassName:
          "bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700",
      }}
    />
  );
}
