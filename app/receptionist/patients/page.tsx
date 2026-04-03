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
      theme={{
        pageClassName: "space-y-4 sm:space-y-6 p-6",
        titleClassName: "text-2xl sm:text-3xl font-bold text-emerald-900",
        descriptionClassName: "text-sm text-gray-500 mt-1",
        containerClassName:
          "bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden",
        tableClassName: "w-full min-w-[640px]",
        headClassName: "bg-gray-50 border-b border-gray-200",
        headCellClassName:
          "px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide",
        rowClassName:
          "border-b border-gray-100 last:border-b-0 hover:bg-gray-50 transition-colors",
        cellClassName: "text-gray-600",
        nameCellClassName: "text-gray-900 font-medium",
        linkClassName: "block px-4 py-3",
        nameLinkClassName:
          "block px-4 py-3 text-teal-700 hover:text-teal-900 font-semibold",
        emptyClassName: "px-4 py-8 text-center text-sm text-gray-500",
        errorClassName:
          "bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700",
      }}
    />
  );
}
