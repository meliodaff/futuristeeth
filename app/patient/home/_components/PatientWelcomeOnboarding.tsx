"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { saveMedicalHistory } from "@/app/actions/medical-history";
import { submitPatientConsentResponsesAction } from "@/app/patient/profile/actions";

type ConsentFormInput = {
  consent_form_id: string;
  title: string;
};

type PatientWelcomeOnboardingProps = {
  patient: {
    first_name: string;
    last_name: string;
  };
  patientId: string;
  requiredConsentForms: ConsentFormInput[];
};

type Page = 1 | 2 | 3 | "done";
type CompletionType = "skip" | "submit";
type YesNo = "yes" | "no";
type WomenHealthStatus = "na" | "pregnant" | "breastfeeding" | "no";

type MedicalFormState = {
  current_medications: string;
  blood_type: string;
  blood_pressure: string;
  has_diabetes: boolean;
  has_hypertension: boolean;
  has_heart_disease: boolean;
  has_asthma: boolean;
  has_epilepsy: boolean;
  has_bleeding_disorder: boolean;
  has_allergies: YesNo;
  allergies_detail: string;
  women_health_status: WomenHealthStatus;
  additional_notes: string;
};

const CLINIC_NAME = "FuturisTeeth Dental Clinic";
const EMPTY_ERROR = "";

const BLOOD_TYPE_OPTIONS = [
  "unknown",
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
];

const STEP_META: Array<{ step: 1 | 2 | 3; label: string }> = [
  { step: 1, label: "Welcome" },
  { step: 2, label: "Consent" },
  { step: 3, label: "Medical History" },
];

export default function PatientWelcomeOnboarding({
  patient,
  patientId,
  requiredConsentForms,
}: PatientWelcomeOnboardingProps) {
  const router = useRouter();

  const [page, setPage] = useState<Page>(1);
  const [isSubmittingConsent, setIsSubmittingConsent] = useState(false);
  const [isSubmittingMedical, setIsSubmittingMedical] = useState(false);
  const [completionType, setCompletionType] = useState<CompletionType>("submit");
  const [error, setError] = useState(EMPTY_ERROR);

  const [consentChecks, setConsentChecks] = useState({
    privacy: false,
    treatment: false,
    dataUse: false,
  });

  const [medicalForm, setMedicalForm] = useState<MedicalFormState>({
    current_medications: "",
    blood_type: "unknown",
    blood_pressure: "",
    has_diabetes: false,
    has_hypertension: false,
    has_heart_disease: false,
    has_asthma: false,
    has_epilepsy: false,
    has_bleeding_disorder: false,
    has_allergies: "no",
    allergies_detail: "",
    women_health_status: "na",
    additional_notes: "",
  });

  const fullName = [patient.first_name, patient.last_name]
    .filter(Boolean)
    .join(" ")
    .trim() || "Patient";

  const allConsentChecked =
    consentChecks.privacy && consentChecks.treatment && consentChecks.dataUse;

  const currentStep = page === "done" ? 3 : page;

  const stepHint = useMemo(() => {
    const remaining = Math.max(0, 3 - currentStep);
    if (remaining === 0) return "Final step";
    if (remaining === 1) return "1 page remaining";
    return `${remaining} pages remaining`;
  }, [currentStep]);

  const updateConsent = (key: keyof typeof consentChecks, value: boolean) => {
    setConsentChecks((prev) => ({ ...prev, [key]: value }));
    if (error) setError(EMPTY_ERROR);
  };

  const updateMedical = <K extends keyof MedicalFormState>(
    key: K,
    value: MedicalFormState[K],
  ) => {
    setMedicalForm((prev) => ({ ...prev, [key]: value }));
    if (error) setError(EMPTY_ERROR);
  };

  const goToConfirmation = (mode: CompletionType) => {
    setCompletionType(mode);
    setPage("done");
    setError(EMPTY_ERROR);
  };

  const handleConsentContinue = async () => {
    if (isSubmittingConsent) return;

    if (!allConsentChecked) {
      setError("Please acknowledge all consent and privacy sections to continue.");
      return;
    }

    setIsSubmittingConsent(true);
    setError(EMPTY_ERROR);

    if (requiredConsentForms.length > 0) {
      const result = await submitPatientConsentResponsesAction({
        responses: requiredConsentForms.map((form) => ({
          consent_form_id: form.consent_form_id,
          decision: "accepted",
        })),
      });

      if (!result.ok) {
        setIsSubmittingConsent(false);
        setError(result.error || "Unable to save your consent right now.");
        return;
      }
    }

    setIsSubmittingConsent(false);
    setPage(3);
  };

  const handleSkipMedicalHistory = () => {
    if (isSubmittingMedical) return;
    goToConfirmation("skip");
  };

  const handleSubmitMedicalHistory = async () => {
    if (isSubmittingMedical) return;

    setIsSubmittingMedical(true);
    setError(EMPTY_ERROR);

    const allergyEntries =
      medicalForm.has_allergies === "yes"
        ? medicalForm.allergies_detail
            .split(/[\n,]/)
            .map((entry) => entry.trim())
            .filter(Boolean)
        : [];

    const conditionNotes: string[] = [];
    if (medicalForm.has_asthma) conditionNotes.push("Asthma");
    if (medicalForm.has_epilepsy) conditionNotes.push("Epilepsy");

    const generalNotesParts: string[] = [];
    if (medicalForm.blood_pressure.trim()) {
      generalNotesParts.push(
        `Most recent blood pressure: ${medicalForm.blood_pressure.trim()}`,
      );
    }

    if (medicalForm.women_health_status === "breastfeeding") {
      generalNotesParts.push("Patient reports currently breastfeeding.");
    } else if (medicalForm.women_health_status === "pregnant") {
      generalNotesParts.push("Patient reports currently pregnant.");
    } else if (medicalForm.women_health_status === "no") {
      generalNotesParts.push("Patient reports not pregnant or breastfeeding.");
    }

    if (medicalForm.additional_notes.trim()) {
      generalNotesParts.push(medicalForm.additional_notes.trim());
    }

    const result = await saveMedicalHistory({
      patient_id: patientId,
      blood_type: medicalForm.blood_type,
      smoking_status: "non_smoker",
      alcohol_use: "none",
      allergies: allergyEntries,
      allergy_notes: null,
      current_medications: medicalForm.current_medications.trim() || null,
      past_illnesses: null,
      previous_surgeries: null,
      is_pregnant: medicalForm.women_health_status === "pregnant",
      has_diabetes: medicalForm.has_diabetes,
      has_hypertension: medicalForm.has_hypertension,
      has_heart_disease: medicalForm.has_heart_disease,
      has_bleeding_disorder: medicalForm.has_bleeding_disorder,
      other_conditions: conditionNotes.length > 0 ? conditionNotes.join(", ") : null,
      general_notes:
        generalNotesParts.length > 0 ? generalNotesParts.join("\n") : null,
    });

    setIsSubmittingMedical(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    goToConfirmation("submit");
  };

  const finishOnboarding = () => {
    router.refresh();
  };

  const isMedicalBusy = isSubmittingMedical || isSubmittingConsent;

  return (
    <div className="fixed inset-0 z-[100] overflow-hidden bg-[linear-gradient(160deg,#fffdf3_0%,#f8fbfb_35%,#edf5f5_100%)] font-['Poppins',_'Sora',_sans-serif]">
      <div className="mx-auto h-full w-full max-w-[560px]">
        <div className="flex h-full min-h-screen flex-col bg-[#fbfcff] px-4 pb-3 pt-4 sm:px-6">
          <div className="text-center">
            <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 shadow-sm">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#045458] text-xs font-bold text-white">
                FT
              </span>
              <p className="text-sm font-semibold text-[#1d1f27]">FuturisTeeth.</p>
            </div>
          </div>

          {page !== "done" ? (
            <div className="mt-4 flex items-center justify-between px-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500">
                Step {currentStep} of 3
              </p>
              <p className="text-[11px] text-slate-400">{stepHint}</p>
            </div>
          ) : null}

          {error ? (
            <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          ) : null}

          <div className="mt-4 min-h-0 flex-1 overflow-y-auto pr-0.5">
            <div className="mx-auto w-full max-w-[420px]">
            {page === 1 ? (
              <section className="flex min-h-full flex-col justify-center">
                <div className="relative overflow-hidden rounded-[1.6rem] bg-white p-4 shadow-[0_18px_30px_-24px_rgba(37,49,74,0.5)]">
                  <div className="pointer-events-none absolute -top-10 left-1/2 h-24 w-24 -translate-x-1/2 rounded-full border border-[#c8dbdd] border-dashed" />
                  <div className="pointer-events-none absolute left-5 top-24 h-3 w-3 rounded-full bg-[#045458]" />
                  <div className="pointer-events-none absolute right-7 top-20 h-2 w-2 rounded-full bg-[#ffcd08]" />

                  <div className="mx-auto mt-2 flex max-w-[220px] items-center justify-center gap-2">
                    <div className="h-12 w-10 rotate-[-10deg] rounded-xl bg-gradient-to-br from-[#c6ccd5] to-[#808995]" />
                    <div className="h-20 w-16 rounded-2xl border-2 border-[#045458] bg-gradient-to-br from-[#8eb6b8] to-[#0a6b70]" />
                    <div className="h-12 w-10 rotate-[10deg] rounded-xl bg-gradient-to-br from-[#9fb7c2] to-[#667785]" />
                  </div>

                  <div className="mt-4 rounded-2xl border border-[#c8dbdd] bg-[#f8fbfb] p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#045458]">
                      Welcome
                    </p>
                    <p className="mt-1 text-sm font-medium text-slate-700">{CLINIC_NAME}</p>
                  </div>
                </div>

                <div className="mt-6 text-center">
                  <h1 className="text-[2rem] font-extrabold leading-tight text-[#1b1d25]">
                    Your Dental Care,
                    <br />
                    Thoughtfully Guided
                  </h1>
                  <p className="mx-auto mt-3 max-w-[270px] text-[13px] leading-relaxed text-slate-500">
                    Hi {patient.first_name || "there"}, we are happy you are here.
                    This short patient setup helps us provide safe, gentle, and personalized care from your first visit.
                  </p>
                </div>
              </section>
            ) : null}

            {page === 2 ? (
              <section className="flex min-h-full flex-col justify-center space-y-3 pb-1">
                <div className="rounded-2xl bg-white p-4 shadow-[0_14px_24px_-22px_rgba(28,39,58,0.55)]">
                  <h2 className="text-xl font-bold leading-tight text-[#1b1d25]">
                    Consent and
                    <br />
                    Privacy
                  </h2>
                    <p className="mt-2 text-[13px] leading-relaxed text-slate-500">
                    Your details are handled responsibly and securely. Please review
                    and acknowledge the items below to continue.
                  </p>
                </div>

                <label className="block rounded-2xl border border-slate-200 bg-white p-3.5">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1 h-5 w-5 accent-[#045458]"
                      checked={consentChecks.privacy}
                      onChange={(event) => updateConsent("privacy", event.target.checked)}
                    />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Privacy Policy</p>
                      <p className="mt-1 text-[12px] text-slate-500">
                        I understand how my information is collected, protected, and stored.
                      </p>
                    </div>
                  </div>
                </label>

                <label className="block rounded-2xl border border-slate-200 bg-white p-3.5">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1 h-5 w-5 accent-[#045458]"
                      checked={consentChecks.treatment}
                      onChange={(event) => updateConsent("treatment", event.target.checked)}
                    />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Informed Consent</p>
                      <p className="mt-1 text-[12px] text-slate-500">
                        I agree to dental examination and recommended treatment discussion.
                      </p>
                    </div>
                  </div>
                </label>

                <label className="block rounded-2xl border border-slate-200 bg-white p-3.5">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1 h-5 w-5 accent-[#045458]"
                      checked={consentChecks.dataUse}
                      onChange={(event) => updateConsent("dataUse", event.target.checked)}
                    />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Data Use Agreement</p>
                      <p className="mt-1 text-[12px] text-slate-500">
                        I allow reminders, follow-ups, and record maintenance communications.
                      </p>
                    </div>
                  </div>
                </label>
              </section>
            ) : null}

            {page === 3 ? (
              <section className="space-y-3 pb-1">
                <div className="rounded-2xl border border-[#c8dbdd] bg-[#ecf7f7] p-3.5">
                  <p className="text-[12px] leading-relaxed text-[#045458]">
                    Medical history is optional. You may complete this now or at the clinic.
                  </p>
                  <button
                    type="button"
                    onClick={handleSkipMedicalHistory}
                    disabled={isMedicalBusy}
                    className="mt-2.5 w-full rounded-xl border border-[#c8dbdd] bg-white px-3 py-2.5 text-sm font-semibold text-[#045458] disabled:opacity-60"
                  >
                    Skip for now
                  </button>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                    1. General Health
                  </h3>
                  <div className="mt-2.5 space-y-2.5">
                    <label className="text-xs font-medium text-slate-600">
                      Current medications
                      <textarea
                        rows={2}
                        value={medicalForm.current_medications}
                        onChange={(event) =>
                          updateMedical("current_medications", event.target.value)
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-[#fbfbfc] px-3 py-2 text-sm outline-none focus:border-[#8eb6b8]"
                        placeholder="List any medications"
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="text-xs font-medium text-slate-600">
                        Blood type
                        <select
                          value={medicalForm.blood_type}
                          onChange={(event) => updateMedical("blood_type", event.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-[#fbfbfc] px-3 py-2 text-sm outline-none focus:border-[#8eb6b8]"
                        >
                          {BLOOD_TYPE_OPTIONS.map((option) => (
                            <option key={option} value={option}>
                              {option === "unknown" ? "Unknown" : option}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="text-xs font-medium text-slate-600">
                        Blood pressure
                        <input
                          type="text"
                          value={medicalForm.blood_pressure}
                          onChange={(event) =>
                            updateMedical("blood_pressure", event.target.value)
                          }
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-[#fbfbfc] px-3 py-2 text-sm outline-none focus:border-[#8eb6b8]"
                          placeholder="120/80"
                        />
                      </label>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                    2. Existing Conditions
                  </h3>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {[
                      ["Diabetes", "has_diabetes"],
                      ["Hypertension", "has_hypertension"],
                      ["Heart disease", "has_heart_disease"],
                      ["Asthma", "has_asthma"],
                      ["Epilepsy", "has_epilepsy"],
                      ["Bleeding disorder", "has_bleeding_disorder"],
                    ].map(([label, key]) => (
                      <label
                        key={key}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 bg-[#fcfcfd] px-2.5 py-2 text-[12px] text-slate-700"
                      >
                        <input
                          type="checkbox"
                          checked={medicalForm[key as keyof MedicalFormState] as boolean}
                          onChange={(event) =>
                            updateMedical(
                              key as keyof MedicalFormState,
                              event.target.checked as MedicalFormState[keyof MedicalFormState],
                            )
                          }
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                    3. Allergies
                  </h3>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => updateMedical("has_allergies", "yes")}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        medicalForm.has_allergies === "yes"
                          ? "border-[#045458] bg-[#ecf7f7] text-[#045458]"
                          : "border-slate-300 bg-white text-slate-600"
                      }`}
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      onClick={() => updateMedical("has_allergies", "no")}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        medicalForm.has_allergies === "no"
                          ? "border-[#045458] bg-[#ecf7f7] text-[#045458]"
                          : "border-slate-300 bg-white text-slate-600"
                      }`}
                    >
                      No
                    </button>
                  </div>

                  {medicalForm.has_allergies === "yes" ? (
                    <label className="mt-2.5 block text-xs font-medium text-slate-600">
                      Allergens and reactions
                      <textarea
                        rows={2}
                        value={medicalForm.allergies_detail}
                        onChange={(event) =>
                          updateMedical("allergies_detail", event.target.value)
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-[#fbfbfc] px-3 py-2 text-sm outline-none focus:border-[#8eb6b8]"
                        placeholder="Penicillin - rash"
                      />
                    </label>
                  ) : null}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                    4. For Women
                  </h3>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {[
                      ["Pregnant", "pregnant"],
                      ["Breastfeeding", "breastfeeding"],
                      ["No", "no"],
                      ["N/A", "na"],
                    ].map(([label, value]) => (
                      <label
                        key={value}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 bg-[#fcfcfd] px-2.5 py-2 text-[12px] text-slate-700"
                      >
                        <input
                          type="radio"
                          name="women-health"
                          value={value}
                          checked={medicalForm.women_health_status === value}
                          onChange={() =>
                            updateMedical("women_health_status", value as WomenHealthStatus)
                          }
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                    5. Additional Notes
                  </h3>
                  <textarea
                    rows={3}
                    value={medicalForm.additional_notes}
                    onChange={(event) =>
                      updateMedical("additional_notes", event.target.value)
                    }
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-[#fbfbfc] px-3 py-2 text-sm outline-none focus:border-[#8eb6b8]"
                    placeholder="Anything else we should know?"
                  />
                </div>
              </section>
            ) : null}

            {page === "done" ? (
              <section className="rounded-2xl border border-[#c8dbdd] bg-white p-5 text-center">
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#045458]">
                  Registration Complete
                </p>
                <h2 className="mt-2 text-2xl font-bold leading-tight text-[#1b1d25]">
                  Thanks, {patient.first_name || "Patient"}!
                </h2>
                <p className="mt-2 text-[13px] leading-relaxed text-slate-500">
                  {completionType === "skip"
                    ? "You are all set. You may complete your medical history in person during your visit."
                    : "Your onboarding details are submitted. We are ready to welcome you at the clinic."}
                </p>
              </section>
            ) : null}
            </div>
          </div>

          <div className="mt-3 border-t border-[#c8dbdd]/70 bg-[#fbfcff] pt-3">
            {page !== "done" ? (
              <div className="mb-3 flex items-center justify-center gap-2">
                {STEP_META.map((item) => (
                  <span
                    key={item.step}
                    className={`h-2.5 rounded-full transition-all ${
                      currentStep === item.step
                        ? "w-5 bg-[#045458]"
                        : "w-2.5 bg-slate-300"
                    }`}
                  />
                ))}
              </div>
            ) : null}

            {page === 1 ? (
              <button
                type="button"
                onClick={() => setPage(2)}
                className="w-full rounded-full bg-gradient-to-r from-[#045458] to-[#0a6b70] px-5 py-3 text-sm font-semibold text-white shadow-[0_14px_28px_-18px_rgba(4,84,88,0.9)]"
              >
                Get Started
              </button>
            ) : null}

            {page === 2 ? (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleConsentContinue}
                  disabled={!allConsentChecked || isSubmittingConsent}
                  className="w-full rounded-full bg-gradient-to-r from-[#045458] to-[#0a6b70] px-5 py-3 text-sm font-semibold text-white shadow-[0_14px_28px_-18px_rgba(4,84,88,0.9)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmittingConsent ? "Saving..." : "I agree and continue"}
                </button>
                <button
                  type="button"
                  onClick={() => setPage(1)}
                  disabled={isSubmittingConsent}
                  className="w-full rounded-full border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-600 disabled:opacity-60"
                >
                  Back
                </button>
              </div>
            ) : null}

            {page === 3 ? (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleSubmitMedicalHistory}
                  disabled={isMedicalBusy}
                  className="w-full rounded-full bg-gradient-to-r from-[#045458] to-[#0a6b70] px-5 py-3 text-sm font-semibold text-white shadow-[0_14px_28px_-18px_rgba(4,84,88,0.9)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmittingMedical ? "Submitting..." : "Submit and finish"}
                </button>
                <button
                  type="button"
                  onClick={() => setPage(2)}
                  disabled={isMedicalBusy}
                  className="w-full rounded-full border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-600 disabled:opacity-60"
                >
                  Back
                </button>
              </div>
            ) : null}

            {page === "done" ? (
              <button
                type="button"
                onClick={finishOnboarding}
                className="w-full rounded-full bg-gradient-to-r from-[#045458] to-[#0a6b70] px-5 py-3 text-sm font-semibold text-white shadow-[0_14px_28px_-18px_rgba(4,84,88,0.9)]"
              >
                Go to Dashboard
              </button>
            ) : null}

          </div>
        </div>
      </div>
    </div>
  );
}
