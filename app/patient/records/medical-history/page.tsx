import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import MedicalHistoryForm from "../_components/MedicalHistoryForm";
import MobileNavButton from "../_components/MobileNavButton";
import MobilePageShell from "../_components/MobilePageShell";

export default async function PatientMedicalHistoryDetailPage() {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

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
    <MobilePageShell
      id="medical-history-page-shell"
      className="relative min-h-screen overflow-x-hidden bg-[linear-gradient(160deg,#fffdf3_0%,#f8fbfb_35%,#edf5f5_100%)] p-4 font-['Sora',_'Nunito_Sans',_sans-serif] sm:p-6 lg:p-8"
    >
      <div className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-[#ffcd08]/25 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 top-24 h-56 w-56 rounded-full bg-[#045458]/20 blur-3xl" />

      <div className="relative mx-auto max-w-5xl space-y-6 sm:space-y-8">
        <div>
          <div>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#045458]/70">
              Patient Records
            </p>
            <h1 className="text-2xl font-black tracking-tight text-slate-800 sm:text-3xl">
              Medical History
            </h1>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm md:text-base">
              Update your information here anytime.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <MobileNavButton
            href="/patient/records"
            targetId="medical-history-page-shell"
            direction="back"
            className="inline-flex rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-700 ring-1 ring-[#c8dbdd] transition hover:bg-slate-50"
          >
            Back to Records
          </MobileNavButton>
          <MobileNavButton
            href="/patient/appointment"
            targetId="medical-history-page-shell"
            className="inline-flex rounded-xl bg-gradient-to-r from-[#045458] to-[#0a6b70] px-4 py-2.5 text-xs font-bold text-white transition hover:shadow-md"
          >
            Open Appointments
          </MobileNavButton>
        </div>

        <Suspense
          fallback={
            <div className="space-y-4 sm:space-y-5 md:space-y-6">
              <div className="h-40 animate-pulse rounded-2xl bg-white/80" />
              <div className="h-40 animate-pulse rounded-2xl bg-white/80" />
            </div>
          }
        >
          <MedicalHistoryForm patientId={patientId} />
        </Suspense>
      </div>
    </MobilePageShell>
  );
}
