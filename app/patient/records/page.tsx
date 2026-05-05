import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  HiOutlineClipboardDocumentList,
  HiOutlineHeart,
  HiOutlineReceiptPercent,
} from "react-icons/hi2";
import { IoDocumentTextOutline } from "react-icons/io5";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import MedicalHistoryForm from "./_components/MedicalHistoryForm";
import MobileNavButton from "./_components/MobileNavButton";
import DelayedRecordsReveal from "./_components/DelayedRecordsReveal";
import MobilePageShell from "./_components/MobilePageShell";

function isMedicalHistoryFilled(history: any) {
  if (!history) return false;

  const hasNarrative = [
    history.allergy_notes,
    history.current_medications,
    history.past_illnesses,
    history.previous_surgeries,
    history.other_conditions,
    history.general_notes,
  ].some((value) => typeof value === "string" && value.trim().length > 0);

  const hasAllergies =
    Array.isArray(history.allergies) && history.allergies.length > 0;
  const hasConditionFlags = Boolean(
    history.is_pregnant ||
    history.has_diabetes ||
    history.has_hypertension ||
    history.has_heart_disease ||
    history.has_bleeding_disorder,
  );

  const hasLifestyleData =
    history.blood_type !== "unknown" ||
    history.smoking_status !== "non_smoker" ||
    history.alcohol_use !== "none";

  return hasNarrative || hasAllergies || hasConditionFlags || hasLifestyleData;
}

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

  const { data: medicalHistory } = await supabase
    .from("medical_history")
    .select(
      "blood_type, allergies, allergy_notes, current_medications, past_illnesses, previous_surgeries, smoking_status, alcohol_use, is_pregnant, has_diabetes, has_hypertension, has_heart_disease, has_bleeding_disorder, other_conditions, general_notes, updated_at",
    )
    .eq("patient_id", patientId)
    .maybeSingle();

  const hasCompletedMedicalHistory = isMedicalHistoryFilled(medicalHistory);

  return (
    <div className="overflow-x-hidden">
      <MobilePageShell
        id="records-page-shell"
        className="relative min-h-screen overflow-x-hidden bg-[linear-gradient(160deg,#fffdf3_0%,#f8fbfb_35%,#edf5f5_100%)] p-4 font-['Sora',_'Nunito_Sans',_sans-serif] sm:p-6 lg:p-8"
      >
        <div className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-[#ffcd08]/25 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 top-24 h-56 w-56 rounded-full bg-[#045458]/20 blur-3xl" />

        <div className="relative mx-auto max-w-5xl space-y-6 sm:space-y-8">
          {/* Page Header */}
          <div>
            {/* <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#045458]/70">
              Patient Records
            </p> */}
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl text-[#045458]/70">
              Patient Records
            </h1>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm md:text-base">
              Keep your medical information updated for safer, more personalized
              dental care.
            </p>
          </div>

          {hasCompletedMedicalHistory ? (
            <DelayedRecordsReveal delayMs={5000}>
              <div className="space-y-5">
                <div className="rounded-3xl border border-[#c8dbdd]/70 bg-white/85 p-5 shadow-[0_18px_40px_-35px_rgba(4,84,88,0.45)] backdrop-blur sm:p-6">
                  <h2 className="text-lg font-black text-slate-800 sm:text-xl">
                    Your records are up to date
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                    Access your health records from this page. You can update
                    your medical history anytime.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4">
                  <div className="relative rounded-3xl border border-[#c8dbdd]/70 bg-white p-5 shadow-[0_12px_35px_-28px_rgba(4,84,88,0.5)]">
                    <span className="absolute right-4 top-4 rounded-xl bg-[#045458]/10 p-2 text-[#045458]">
                      <HiOutlineClipboardDocumentList
                        className="h-5 w-5"
                        aria-hidden="true"
                      />
                    </span>
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#045458]/70">
                      Record
                    </p>
                    <h3 className="mt-1 text-base font-black text-slate-800">
                      Treatment Records
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                      View your completed visits and treatment-related history.
                    </p>
                    <MobileNavButton
                      href="/patient/records/treatment-records"
                      targetId="records-page-shell"
                      className="mt-4 inline-flex rounded-xl bg-gradient-to-r from-[#045458] to-[#0a6b70] bg-slate-100 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-200"
                    >
                      Open Treatment Records
                    </MobileNavButton>
                  </div>

                  <div className="relative rounded-3xl border border-[#c8dbdd]/70 bg-white p-5 shadow-[0_12px_35px_-28px_rgba(4,84,88,0.5)]">
                    <span className="absolute right-4 top-4 rounded-xl bg-[#045458]/10 p-2 text-[#045458]">
                      <IoDocumentTextOutline
                        className="h-5 w-5"
                        aria-hidden="true"
                      />
                    </span>
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#045458]/70">
                      Record
                    </p>
                    <h3 className="mt-1 text-base font-black text-slate-800">
                      Prescriptions
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                      View your prescribed medications, dosage plans, and care
                      instructions.
                    </p>
                    <MobileNavButton
                      href="/patient/records/prescriptions"
                      targetId="records-page-shell"
                      className="mt-4 inline-flex rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-200"
                    >
                      Open Prescriptions
                    </MobileNavButton>
                  </div>

                  <div className="relative rounded-3xl border border-[#c8dbdd]/70 bg-white p-5 shadow-[0_12px_35px_-28px_rgba(4,84,88,0.5)]">
                    <span className="absolute right-4 top-4 rounded-xl bg-[#045458]/10 p-2 text-[#045458]">
                      <HiOutlineHeart className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#045458]/70">
                      Record
                    </p>
                    <h3 className="mt-1 text-base font-black text-slate-800">
                      Medical History
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                      Review and edit your allergies, conditions, and important
                      health notes.
                    </p>
                    {medicalHistory?.updated_at && (
                      <p className="mt-2 text-[11px] text-slate-500">
                        Last updated:{" "}
                        {new Date(medicalHistory.updated_at).toLocaleString()}
                      </p>
                    )}
                    <MobileNavButton
                      href="/patient/records/medical-history"
                      targetId="records-page-shell"
                      className="mt-4 inline-flex rounded-xl bg-gradient-to-r from-[#045458] to-[#0a6b70] px-4 py-2.5 text-xs font-bold text-white transition hover:shadow-md"
                    >
                      Open Medical History
                    </MobileNavButton>
                  </div>

                  <div className="relative rounded-3xl border border-[#c8dbdd]/70 bg-white p-5 shadow-[0_12px_35px_-28px_rgba(4,84,88,0.5)]">
                    <span className="absolute right-4 top-4 rounded-xl bg-[#045458]/10 p-2 text-[#045458]">
                      <HiOutlineReceiptPercent
                        className="h-5 w-5"
                        aria-hidden="true"
                      />
                    </span>
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#045458]/70">
                      Record
                    </p>
                    <h3 className="mt-1 text-base font-black text-slate-800">
                      Acknowledgement Receipts
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                      Review your acknowledged receipts, payment status, and
                      latest payment details.
                    </p>
                    <MobileNavButton
                      href="/patient/records/invoices"
                      targetId="records-page-shell"
                      className="mt-4 inline-flex rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-200"
                    >
                      Open Receipts
                    </MobileNavButton>
                  </div>
                </div>
              </div>
            </DelayedRecordsReveal>
          ) : (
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
          )}
        </div>
      </MobilePageShell>
    </div>
  );
}
