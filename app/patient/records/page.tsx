import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import MedicalHistoryForm from "./_components/MedicalHistoryForm";

export default async function DentalRecordsPage() {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Get patient_id from patients table
  const { data: patientData } = await supabase
    .from("patients")
    .select("patient_id")
    .eq("user_id", user.id)
    .single();

  if (!patientData) {
    redirect("/login");
  }

  const patientId = patientData.patient_id;

  return (
    <div className="space-y-4 sm:space-y-5 md:space-y-6 p-3 sm:p-4 md:p-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Medical History</h1>
        <p className="text-xs sm:text-sm md:text-base text-gray-600 mt-1 sm:mt-2">
          Keep your medical information up to date. This helps us provide better dental care tailored to your health needs.
        </p>
      </div>

      <Suspense fallback={
        <div className="space-y-4 sm:space-y-5 md:space-y-6">
          <div className="h-40 bg-gray-100 rounded-lg animate-pulse" />
          <div className="h-40 bg-gray-100 rounded-lg animate-pulse" />
        </div>
      }>
        <MedicalHistoryForm patientId={patientId} />
      </Suspense>
    </div>
  );
}
