"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { saveMedicalHistory } from "@/app/actions/medical-history";
import {
  submitPatientConsentResponsesAction,
  updatePatientProfileSectionAction,
} from "@/app/patient/profile/actions";

type ConsentFormInput = {
  consent_form_id: string;
  title: string;
};

type PatientWelcomeOnboardingProps = {
  patient: {
    first_name: string;
    last_name: string;
    occupation?: string | null;
    religion?: string | null;
    emergency_contact_name?: string | null;
    emergency_contact_number?: string | null;
    emergency_contact_rel?: string | null;
  };
  patientId: string;
  requiredConsentForms: ConsentFormInput[];
};

type Page = 1 | 2 | 3 | 4 | "done";

type CompletionType = "skip" | "submit";

type MedicalFormState = {
  allergies_input: string;
  allergy_notes: string;
  current_medications: string;
  past_illnesses: string;
  previous_surgeries: string;
  other_conditions: string;
  general_notes: string;
  blood_type: string;
  smoking_status: string;
  alcohol_use: string;
  is_pregnant: boolean;
  has_diabetes: boolean;
  has_hypertension: boolean;
  has_heart_disease: boolean;
  has_bleeding_disorder: boolean;
  has_allergies: boolean;
};

const CLINIC_NAME = "FuturisTeeth Dental Clinic";
const EMPTY_ERROR = "";

const BLOOD_TYPE_OPTIONS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
  "unknown",
];

const SMOKING_STATUS_OPTIONS = [
  "non_smoker",
  "former_smoker",
  "occasional",
  "regular",
  "heavy",
];

const ALCOHOL_USE_OPTIONS = ["none", "occasional", "moderate", "heavy"];

const prettifyEnumLabel = (value: string) =>
  value
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const STEP_META: Array<{ step: 1 | 2 | 3 | 4; label: string }> = [
  { step: 1, label: "Welcome" },
  { step: 2, label: "Consent" },
  { step: 3, label: "Basic Details" },
  { step: 4, label: "Medical History" },
];

const CONDITION_OPTIONS = [
  ["Pregnant", "is_pregnant"],
  ["Diabetes", "has_diabetes"],
  ["Hypertension", "has_hypertension"],
  ["Heart disease", "has_heart_disease"],
  ["Bleeding disorder", "has_bleeding_disorder"],
  ["Allergies", "has_allergies"],
] as const;

export default function PatientWelcomeOnboarding({
  patient,
  patientId,
  requiredConsentForms,
}: PatientWelcomeOnboardingProps) {
  const router = useRouter();

  const [page, setPage] = useState<Page>(1);
  const [isSubmittingBasics, setIsSubmittingBasics] = useState(false);
  const [isSubmittingConsent, setIsSubmittingConsent] = useState(false);
  const [isSubmittingMedical, setIsSubmittingMedical] = useState(false);
  const [completionType, setCompletionType] =
    useState<CompletionType>("submit");
  const [error, setError] = useState(EMPTY_ERROR);
  const [showBasicInfoErrors, setShowBasicInfoErrors] = useState(false);

  const [consentChecks, setConsentChecks] = useState({
    privacy: false,
    treatment: false,
    dataUse: false,
  });

  const [medicalForm, setMedicalForm] = useState<MedicalFormState>({
    allergies_input: "",
    allergy_notes: "",
    current_medications: "",
    past_illnesses: "",
    previous_surgeries: "",
    other_conditions: "",
    general_notes: "",
    blood_type: "",
    smoking_status: "",
    alcohol_use: "",
    is_pregnant: false,
    has_diabetes: false,
    has_hypertension: false,
    has_heart_disease: false,
    has_bleeding_disorder: false,
    has_allergies: false,
  });

  const [basicInfoForm, setBasicInfoForm] = useState({
    occupation: patient.occupation ?? "",
    religion: patient.religion ?? "",
    emergency_contact_name: patient.emergency_contact_name ?? "",
    emergency_contact_number: patient.emergency_contact_number ?? "",
    emergency_contact_rel: patient.emergency_contact_rel ?? "",
  });

  const basicInfoInitialRef = useRef({
    occupation: patient.occupation ?? "",
    religion: patient.religion ?? "",
    emergency_contact_name: patient.emergency_contact_name ?? "",
    emergency_contact_number: patient.emergency_contact_number ?? "",
    emergency_contact_rel: patient.emergency_contact_rel ?? "",
  });

  const fullName =
    [patient.first_name, patient.last_name].filter(Boolean).join(" ").trim() ||
    "Patient";

  const allConsentChecked =
    consentChecks.privacy && consentChecks.treatment && consentChecks.dataUse;

  const currentStep = page === "done" ? 4 : page;

  const stepHint = useMemo(() => {
    const remaining = Math.max(0, 4 - currentStep);
    if (remaining === 0) return "Final step";
    if (remaining === 1) return "1 page remaining";
    return `${remaining} pages remaining`;
  }, [currentStep]);

  const isMedicalRequiredComplete = useMemo(
    () =>
      medicalForm.blood_type.trim().length > 0 &&
      medicalForm.smoking_status.trim().length > 0 &&
      medicalForm.alcohol_use.trim().length > 0,
    [
      medicalForm.blood_type,
      medicalForm.smoking_status,
      medicalForm.alcohol_use,
    ],
  );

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

  const persistBasicInfo = async () => {
    const nextOccupation = basicInfoForm.occupation.trim();
    const nextReligion = basicInfoForm.religion.trim();
    const nextEmergencyName = basicInfoForm.emergency_contact_name.trim();
    const nextEmergencyNumber = basicInfoForm.emergency_contact_number.trim();
    const nextEmergencyRel = basicInfoForm.emergency_contact_rel.trim();
    const initial = basicInfoInitialRef.current;

    if (!nextOccupation || !nextReligion) {
      setShowBasicInfoErrors(true);
      setError("Please enter your occupation and religion to continue.");
      return false;
    }

    setShowBasicInfoErrors(false);

    const updates: Record<string, string | null> = {};

    if (nextOccupation !== initial.occupation.trim()) {
      updates.occupation = nextOccupation || null;
    }

    if (nextReligion !== initial.religion.trim()) {
      updates.religion = nextReligion || null;
    }

    if (nextEmergencyName !== initial.emergency_contact_name.trim()) {
      updates.emergency_contact_name = nextEmergencyName || null;
    }

    if (nextEmergencyNumber !== initial.emergency_contact_number.trim()) {
      updates.emergency_contact_number = nextEmergencyNumber || null;
    }

    if (nextEmergencyRel !== initial.emergency_contact_rel.trim()) {
      updates.emergency_contact_rel = nextEmergencyRel || null;
    }

    if (Object.keys(updates).length === 0) {
      return true;
    }

    const result = await updatePatientProfileSectionAction({ fields: updates });

    if (!result.ok) {
      setError(result.error || "Unable to save your basic info right now.");
      return false;
    }

    basicInfoInitialRef.current = {
      occupation: nextOccupation,
      religion: nextReligion,
      emergency_contact_name: nextEmergencyName,
      emergency_contact_number: nextEmergencyNumber,
      emergency_contact_rel: nextEmergencyRel,
    };

    return true;
  };

  const handleConsentContinue = async () => {
    if (isSubmittingConsent) return;

    if (!allConsentChecked) {
      setError(
        "Please acknowledge all consent and privacy sections to continue.",
      );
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

  const handleBasicInfoContinue = async () => {
    if (isSubmittingBasics) return;

    setIsSubmittingBasics(true);
    setError(EMPTY_ERROR);

    const ok = await persistBasicInfo();
    if (!ok) {
      setIsSubmittingBasics(false);
      return;
    }

    setIsSubmittingBasics(false);
    setPage(4);
  };

  const handleSkipMedicalHistory = async () => {
    if (isSubmittingMedical) return;

    setIsSubmittingMedical(true);
    setError(EMPTY_ERROR);

    const basicInfoOk = await persistBasicInfo();
    if (!basicInfoOk) {
      setIsSubmittingMedical(false);
      return;
    }

    setIsSubmittingMedical(false);
    goToConfirmation("skip");
  };

  const handleSubmitMedicalHistory = async () => {
    if (isSubmittingMedical) return;

    setIsSubmittingMedical(true);
    setError(EMPTY_ERROR);

    const basicInfoOk = await persistBasicInfo();
    if (!basicInfoOk) {
      setIsSubmittingMedical(false);
      return;
    }

    if (!isMedicalRequiredComplete) {
      setError(
        "Please complete Blood type, Smoking status, and Alcohol use before submitting.",
      );
      setIsSubmittingMedical(false);
      return;
    }

    const allergyEntries = medicalForm.allergies_input
      .split(/[\n,]/)
      .map((entry) => entry.trim())
      .filter(Boolean);

    const result = await saveMedicalHistory({
      patient_id: patientId,
      blood_type: medicalForm.blood_type,
      smoking_status: medicalForm.smoking_status,
      alcohol_use: medicalForm.alcohol_use,
      allergies: allergyEntries,
      allergy_notes: medicalForm.allergy_notes.trim() || null,
      current_medications: medicalForm.current_medications.trim() || null,
      past_illnesses: medicalForm.past_illnesses.trim() || null,
      previous_surgeries: medicalForm.previous_surgeries.trim() || null,
      is_pregnant: medicalForm.is_pregnant,
      has_diabetes: medicalForm.has_diabetes,
      has_hypertension: medicalForm.has_hypertension,
      has_heart_disease: medicalForm.has_heart_disease,
      has_bleeding_disorder: medicalForm.has_bleeding_disorder,
      has_allergies: medicalForm.has_allergies,
      other_conditions: medicalForm.other_conditions.trim() || null,
      general_notes: medicalForm.general_notes.trim() || null,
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
  const progressPercent = (currentStep / 4) * 100;

  const stepPanelHeading =
    page === 1
      ? "Set up your care profile"
      : page === 2
        ? "Review required consents"
        : page === 3
          ? "Share basic details"
          : page === 4
            ? "Share medical context"
            : "All set";

  const inputClassName =
    "mt-1 w-full rounded-xl border border-[#d4e0d8] bg-white px-3 py-2 text-sm text-[#1e3026] outline-none transition focus:border-[#1f5f46] focus:ring-2 focus:ring-[#bfe1cf]";

  const requiredInputClassName = (missing: boolean) =>
    `${inputClassName} ${
      missing
        ? "border-rose-400 focus:border-rose-500 focus:ring-rose-200"
        : ""
    }`;

  const shouldShowBasicInfoErrors = page === 3 && showBasicInfoErrors;

  return (
    <div className="fixed inset-0 z-[100] overflow-hidden bg-[#edf2eb] font-[var(--font-geist-sans)]">
      <div className="pointer-events-none absolute -left-20 top-[-10rem] h-72 w-72 rounded-full bg-[#83b993]/40 blur-[80px]" />
      <div className="pointer-events-none absolute right-[-4rem] top-[20%] h-80 w-80 rounded-full bg-[#f6d9a3]/45 blur-[100px]" />
      <div className="pointer-events-none absolute bottom-[-8rem] left-[35%] h-72 w-72 rounded-full bg-[#8ac5cb]/30 blur-[95px]" />

      <div className="relative mx-auto flex h-full w-full max-w-6xl p-3 sm:p-6">
        <aside className="relative hidden w-[320px] shrink-0 overflow-hidden rounded-[2rem] border border-[#bfd3c4] bg-[#1f5f46] p-6 text-[#f4f7ed] shadow-[0_24px_70px_-44px_rgba(10,25,19,0.85)] lg:flex lg:flex-col">
          <div className="absolute -right-20 -top-20 h-56 w-56 rounded-full border border-white/20" />
          <div className="absolute bottom-[-4rem] left-[-3rem] h-44 w-44 rounded-full border border-white/20" />

          <div className="relative z-10">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#cfe2d6]">
              FuturisTeeth
            </p>
            <h2 className="mt-3 text-3xl font-bold leading-tight">
              Welcome, {patient.first_name || "Patient"}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#d8e9de]">
              We are preparing your patient profile so every appointment is
              safer, smoother, and more personalized.
            </p>
          </div>

          <div className="relative z-10 mt-8 space-y-3">
            {STEP_META.map((item) => (
              <div
                key={item.step}
                className={`rounded-xl border px-3 py-2 transition ${
                  currentStep === item.step
                    ? "border-[#f6d9a3] bg-white/15"
                    : "border-white/20 bg-white/5"
                }`}
              >
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#cfe2d6]">
                  Step {item.step}
                </p>
                <p className="mt-0.5 text-sm font-semibold">{item.label}</p>
              </div>
            ))}
          </div>

          <div className="relative z-10 mt-auto rounded-2xl bg-white/10 p-4">
            <p className="text-xs uppercase tracking-[0.1em] text-[#cfe2d6]">
              Assigned patient
            </p>
            <p className="mt-1 text-lg font-semibold">{fullName}</p>
            <p className="mt-2 text-xs leading-relaxed text-[#d8e9de]">
              {CLINIC_NAME}
            </p>
          </div>
        </aside>

        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[2rem] border border-[#d1dfd4] bg-[#f9fcf7]/95 shadow-[0_24px_70px_-44px_rgba(16,30,23,0.7)] backdrop-blur-sm">
          <div className="border-b border-[#d6e1d8] px-4 pb-4 pt-5 sm:px-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#4d6a59]">
                  {page === "done"
                    ? "Registration complete"
                    : `Step ${currentStep} of 4`}
                </p>
                <h1 className="mt-1 text-xl font-bold leading-tight text-[#1b2c23] sm:text-2xl">
                  {stepPanelHeading}
                </h1>
              </div>
              {page !== "done" ? (
                <div className="rounded-xl border border-[#d1ddd4] bg-white px-3 py-2 text-right">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#4d6a59]">
                    Progress
                  </p>
                  <p className="text-xs text-[#6d8577]">{stepHint}</p>
                </div>
              ) : null}
            </div>

            {page !== "done" ? (
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#dfebe0]">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-[#1f5f46] to-[#2f8b63]"
                  initial={false}
                  animate={{ width: `${progressPercent}%` }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                />
              </div>
            ) : null}

            {error ? (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            ) : null}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
            <AnimatePresence mode="wait">
              {page === 1 ? (
                <motion.section
                  key="step-1"
                  initial={{ opacity: 0, y: 18, filter: "blur(4px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -10, filter: "blur(2px)" }}
                  transition={{ duration: 0.28, ease: "easeOut" }}
                  className="mx-auto max-w-xl"
                >
                  <div className="relative overflow-hidden rounded-[1.6rem] border border-[#d5e2d7] bg-[linear-gradient(170deg,#ffffff_0%,#f7fcf8_50%,#f3f8ff_100%)] p-5 shadow-[0_24px_40px_-34px_rgba(23,41,31,0.5)]">
                    <div className="pointer-events-none absolute -left-10 top-8 h-32 w-32 rounded-full bg-[#d8f0dc]/70 blur-2xl" />
                    <div className="pointer-events-none absolute -right-8 bottom-8 h-36 w-36 rounded-full bg-[#ffe8bf]/70 blur-2xl" />

                    <div className="relative flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4d6a59]">
                          Welcome to {CLINIC_NAME}
                        </p>
                        <h2 className="mt-1 text-2xl font-bold leading-tight text-[#1f3128] sm:text-[1.75rem]">
                          Hi {patient.first_name || "there"},
                          <br />
                          great to have you here
                        </h2>
                      </div>
                      <span className="rounded-full border border-[#d7e4da] bg-white px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5d7868]">
                        Friendly setup
                      </span>
                    </div>

                    <div className="relative mt-5 grid grid-cols-[112px_1fr] items-center gap-4 rounded-2xl border border-[#d5e2d7] bg-white/85 p-3.5">
                      <div className="relative mx-auto h-24 w-24 overflow-hidden rounded-2xl bg-[#eff8f1]">
                        <Image
                          src="/onboard-doctor.png"
                          alt="Friendly dentist welcoming patient"
                          fill
                          className="object-cover"
                          sizes="80px"
                          priority
                        />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-[#2e473a]">
                          This takes about 2 minutes
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[#60786a]">
                          A quick profile setup helps us prepare safer, smoother
                          care for your first appointment.
                        </p>
                      </div>
                    </div>

                    <div className="relative mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <div className="rounded-xl border border-[#d7e4da] bg-white px-3 py-2">
                        <p className="text-[11px] font-semibold text-[#345443]">
                          Secure records
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6b8477]">
                          Protected patient data
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#d7e4da] bg-white px-3 py-2">
                        <p className="text-[11px] font-semibold text-[#345443]">
                          Personalized care
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6b8477]">
                          Tailored treatment prep
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#d7e4da] bg-white px-3 py-2">
                        <p className="text-[11px] font-semibold text-[#345443]">
                          No pressure
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6b8477]">
                          You can skip medical details
                        </p>
                      </div>
                    </div>
                  </div>
                </motion.section>
              ) : null}

              {page === 2 ? (
                <motion.section
                  key="step-2"
                  initial={{ opacity: 0, y: 18, filter: "blur(4px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -10, filter: "blur(2px)" }}
                  transition={{ duration: 0.28, ease: "easeOut" }}
                  className="mx-auto max-w-xl space-y-3"
                >
                  <div className="rounded-2xl border border-[#d2e0d6] bg-white p-4 shadow-[0_24px_40px_-34px_rgba(23,41,31,0.5)]">
                    <h2 className="text-xl font-bold leading-tight text-[#1b2c23]">
                      Consent and Privacy
                    </h2>
                    <p className="mt-2 text-[13px] leading-relaxed text-[#50665a]">
                      Review and confirm these required acknowledgements before
                      continuing.
                    </p>
                    {requiredConsentForms.length > 0 ? (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {requiredConsentForms.map((form) => (
                          <span
                            key={form.consent_form_id}
                            className="rounded-full border border-[#d2e0d6] bg-[#f5faf6] px-2.5 py-1 text-[11px] font-medium text-[#42584d]"
                          >
                            {form.title}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <label className="block rounded-2xl border border-[#d2e0d6] bg-white p-3.5">
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        className="mt-1 h-5 w-5 accent-[#1f5f46]"
                        checked={consentChecks.privacy}
                        onChange={(event) =>
                          updateConsent("privacy", event.target.checked)
                        }
                      />
                      <div>
                        <p className="text-sm font-semibold text-[#1b2c23]">
                          Privacy Policy
                        </p>
                        <p className="mt-1 text-[12px] text-[#5c7265]">
                          I understand how my information is collected,
                          protected, and stored.
                        </p>
                      </div>
                    </div>
                  </label>

                  <label className="block rounded-2xl border border-[#d2e0d6] bg-white p-3.5">
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        className="mt-1 h-5 w-5 accent-[#1f5f46]"
                        checked={consentChecks.treatment}
                        onChange={(event) =>
                          updateConsent("treatment", event.target.checked)
                        }
                      />
                      <div>
                        <p className="text-sm font-semibold text-[#1b2c23]">
                          Informed Consent
                        </p>
                        <p className="mt-1 text-[12px] text-[#5c7265]">
                          I agree to dental examination and recommended
                          treatment discussion.
                        </p>
                      </div>
                    </div>
                  </label>

                  <label className="block rounded-2xl border border-[#d2e0d6] bg-white p-3.5">
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        className="mt-1 h-5 w-5 accent-[#1f5f46]"
                        checked={consentChecks.dataUse}
                        onChange={(event) =>
                          updateConsent("dataUse", event.target.checked)
                        }
                      />
                      <div>
                        <p className="text-sm font-semibold text-[#1b2c23]">
                          Data Use Agreement
                        </p>
                        <p className="mt-1 text-[12px] text-[#5c7265]">
                          I allow reminders, follow-ups, and record maintenance
                          communications.
                        </p>
                      </div>
                    </div>
                  </label>
                </motion.section>
              ) : null}

              {page === 3 ? (
                <motion.section
                  key="step-3"
                  initial={{ opacity: 0, y: 18, filter: "blur(4px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -10, filter: "blur(2px)" }}
                  transition={{ duration: 0.28, ease: "easeOut" }}
                  className="mx-auto max-w-xl space-y-3"
                >
                  <div className="rounded-2xl border border-[#d2e0d6] bg-white p-3.5">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#4d6a59]">
                      Basic details
                    </h3>
                    <p className="mt-1 text-[11px] text-[#6c8375]">
                      Required fields: Occupation, Religion
                    </p>
                    <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <label className="text-xs font-medium text-[#51685b]">
                        Occupation <span className="text-[#af4b42]">*</span>
                        <input
                          value={basicInfoForm.occupation}
                          onChange={(event) =>
                            setBasicInfoForm((prev) => ({
                              ...prev,
                              occupation: event.target.value,
                            }))
                          }
                          className={requiredInputClassName(
                            shouldShowBasicInfoErrors &&
                              !basicInfoForm.occupation.trim(),
                          )}
                          placeholder="Teacher, Nurse, Engineer"
                        />
                      </label>
                      <label className="text-xs font-medium text-[#51685b]">
                        Religion <span className="text-[#af4b42]">*</span>
                        <input
                          value={basicInfoForm.religion}
                          onChange={(event) =>
                            setBasicInfoForm((prev) => ({
                              ...prev,
                              religion: event.target.value,
                            }))
                          }
                          className={requiredInputClassName(
                            shouldShowBasicInfoErrors &&
                              !basicInfoForm.religion.trim(),
                          )}
                          placeholder="Required"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#d2e0d6] bg-white p-3.5">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#4d6a59]">
                      Emergency contact
                    </h3>
                    <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <label className="text-xs font-medium text-[#51685b]">
                        Contact name
                        <input
                          value={basicInfoForm.emergency_contact_name}
                          onChange={(event) =>
                            setBasicInfoForm((prev) => ({
                              ...prev,
                              emergency_contact_name: event.target.value,
                            }))
                          }
                          className={inputClassName}
                          placeholder="Full name"
                        />
                      </label>
                      <label className="text-xs font-medium text-[#51685b]">
                        Relationship
                        <input
                          value={basicInfoForm.emergency_contact_rel}
                          onChange={(event) =>
                            setBasicInfoForm((prev) => ({
                              ...prev,
                              emergency_contact_rel: event.target.value,
                            }))
                          }
                          className={inputClassName}
                          placeholder="Parent, Spouse, Sibling"
                        />
                      </label>
                      <label className="text-xs font-medium text-[#51685b] sm:col-span-2">
                        Contact phone
                        <input
                          value={basicInfoForm.emergency_contact_number}
                          onChange={(event) => {
                            const digitsOnly = event.target.value
                              .replace(/\D/g, "")
                              .slice(0, 11);
                            setBasicInfoForm((prev) => ({
                              ...prev,
                              emergency_contact_number: digitsOnly,
                            }));
                          }}
                          inputMode="numeric"
                          maxLength={11}
                          className={inputClassName}
                          placeholder="11-digit mobile number"
                        />
                      </label>
                    </div>
                  </div>
                </motion.section>
              ) : null}

              {page === 4 ? (
                <motion.section
                  key="step-4"
                  initial={{ opacity: 0, y: 18, filter: "blur(4px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -10, filter: "blur(2px)" }}
                  transition={{ duration: 0.28, ease: "easeOut" }}
                  className="mx-auto max-w-xl space-y-3 pb-1"
                >
                  <div className="rounded-2xl border border-[#cde1d4] bg-gradient-to-r from-[#f2fbf4] to-[#fdf7ec] p-3.5">
                    <p className="text-[12px] leading-relaxed text-[#355748]">
                      Medical history is optional. You can complete it now or
                      provide details at the clinic.
                    </p>
                    <button
                      type="button"
                      onClick={handleSkipMedicalHistory}
                      disabled={isMedicalBusy}
                      className="mt-2.5 w-full rounded-xl border border-[#c8dbcf] bg-white px-3 py-2.5 text-sm font-semibold text-[#1f5f46] transition hover:bg-[#f6fbf8] disabled:opacity-60"
                    >
                      Skip for now
                    </button>
                  </div>

                  <div className="rounded-2xl border border-[#d2e0d6] bg-white p-3.5">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#4d6a59]">
                      1. Medical Profile
                    </h3>
                    <p className="mt-1 text-[11px] text-[#6c8375]">
                      Required fields: Blood type, Smoking status, Alcohol use
                    </p>
                    <div className="mt-2.5 space-y-2.5">
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        <label className="text-xs font-medium text-[#51685b] sm:col-span-1">
                          Blood type <span className="text-[#af4b42]">*</span>
                          <select
                            value={medicalForm.blood_type}
                            onChange={(event) =>
                              updateMedical("blood_type", event.target.value)
                            }
                            className={inputClassName}
                          >
                            <option value="">Select blood type</option>
                            {BLOOD_TYPE_OPTIONS.map((option) => (
                              <option key={option} value={option}>
                                {option === "unknown" ? "Unknown" : option}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="text-xs font-medium text-[#51685b] sm:col-span-1">
                          Smoking status{" "}
                          <span className="text-[#af4b42]">*</span>
                          <select
                            value={medicalForm.smoking_status}
                            onChange={(event) =>
                              updateMedical(
                                "smoking_status",
                                event.target.value,
                              )
                            }
                            className={inputClassName}
                          >
                            <option value="">Select smoking status</option>
                            {SMOKING_STATUS_OPTIONS.map((option) => (
                              <option key={option} value={option}>
                                {prettifyEnumLabel(option)}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="text-xs font-medium text-[#51685b] sm:col-span-1">
                          Alcohol use <span className="text-[#af4b42]">*</span>
                          <select
                            value={medicalForm.alcohol_use}
                            onChange={(event) =>
                              updateMedical("alcohol_use", event.target.value)
                            }
                            className={inputClassName}
                          >
                            <option value="">Select alcohol use</option>
                            {ALCOHOL_USE_OPTIONS.map((option) => (
                              <option key={option} value={option}>
                                {prettifyEnumLabel(option)}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      <label className="text-xs font-medium text-[#51685b]">
                        Current medications
                        <textarea
                          rows={2}
                          value={medicalForm.current_medications}
                          onChange={(event) =>
                            updateMedical(
                              "current_medications",
                              event.target.value,
                            )
                          }
                          className={inputClassName}
                          placeholder="List any medications"
                        />
                      </label>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <label className="text-xs font-medium text-[#51685b]">
                          Past illnesses
                          <textarea
                            rows={2}
                            value={medicalForm.past_illnesses}
                            onChange={(event) =>
                              updateMedical("past_illnesses", event.target.value)
                            }
                            className={inputClassName}
                            placeholder="Asthma, thyroid issues, etc."
                          />
                        </label>

                        <label className="text-xs font-medium text-[#51685b]">
                          Previous surgeries
                          <textarea
                            rows={2}
                            value={medicalForm.previous_surgeries}
                            onChange={(event) =>
                              updateMedical(
                                "previous_surgeries",
                                event.target.value,
                              )
                            }
                            className={inputClassName}
                            placeholder="Appendectomy, dental surgery, etc."
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#d2e0d6] bg-white p-3.5">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#4d6a59]">
                      2. Existing Conditions
                    </h3>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {CONDITION_OPTIONS.map(([label, key]) => (
                        <label
                          key={key}
                          className="flex items-center gap-2 rounded-lg border border-[#d6e3d9] bg-[#fbfdfb] px-2.5 py-2 text-[12px] text-[#3f5548]"
                        >
                          <input
                            type="checkbox"
                            checked={medicalForm[key]}
                            onChange={(event) =>
                              updateMedical(key, event.target.checked)
                            }
                          />
                          {label}
                        </label>
                      ))}
                    </div>

                    <label className="mt-2.5 block text-xs font-medium text-[#51685b]">
                      Other conditions
                      <textarea
                        rows={2}
                        value={medicalForm.other_conditions}
                        onChange={(event) =>
                          updateMedical("other_conditions", event.target.value)
                        }
                        className={inputClassName}
                        placeholder="Any condition not listed above"
                      />
                    </label>
                  </div>

                  <div className="rounded-2xl border border-[#d2e0d6] bg-white p-3.5">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#4d6a59]">
                      3. Allergies
                    </h3>
                    <label className="mt-2.5 block text-xs font-medium text-[#51685b]">
                      Allergy entries (comma or new line separated)
                      <textarea
                        rows={2}
                        value={medicalForm.allergies_input}
                        onChange={(event) =>
                          updateMedical("allergies_input", event.target.value)
                        }
                        className={inputClassName}
                        placeholder="Penicillin, Latex, Aspirin"
                      />
                    </label>

                    <label className="mt-2.5 block text-xs font-medium text-[#51685b]">
                      Allergy notes
                      <textarea
                        rows={2}
                        value={medicalForm.allergy_notes}
                        onChange={(event) =>
                          updateMedical("allergy_notes", event.target.value)
                        }
                        className={inputClassName}
                        placeholder="Describe reaction severity or details"
                      />
                    </label>
                  </div>

                  <div className="rounded-2xl border border-[#d2e0d6] bg-white p-3.5">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#4d6a59]">
                      4. General Notes
                    </h3>
                    <textarea
                      rows={3}
                      value={medicalForm.general_notes}
                      onChange={(event) =>
                        updateMedical("general_notes", event.target.value)
                      }
                      className={inputClassName}
                      placeholder="Anything else we should know clinically?"
                    />
                  </div>
                </motion.section>
              ) : null}

              {page === "done" ? (
                <motion.section
                  key="done"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.26, ease: "easeOut" }}
                  className="mx-auto max-w-xl rounded-2xl border border-[#cde1d4] bg-white p-5 text-center"
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#1f5f46]">
                    Registration Complete
                  </p>
                  <h2 className="mt-2 text-2xl font-bold leading-tight text-[#1b2c23]">
                    Thanks, {patient.first_name || "Patient"}!
                  </h2>
                  <p className="mt-2 text-[13px] leading-relaxed text-[#50665a]">
                    {completionType === "skip"
                      ? "You are all set. You may complete your medical history in person during your visit."
                      : "Your onboarding details are submitted. We are ready to welcome you at the clinic."}
                  </p>
                </motion.section>
              ) : null}
            </AnimatePresence>
          </div>

          <div className="border-t border-[#d6e1d8] bg-[#f9fcf7] px-4 py-3 sm:px-6">
            {page !== "done" ? (
              <div className="mb-3 flex items-center justify-center gap-2">
                {STEP_META.map((item) => (
                  <span
                    key={item.step}
                    className={`h-2.5 rounded-full transition-all ${
                      currentStep === item.step
                        ? "w-6 bg-[#1f5f46]"
                        : "w-2.5 bg-[#b7cbbd]"
                    }`}
                  />
                ))}
              </div>
            ) : null}

            {page === 1 ? (
              <button
                type="button"
                onClick={() => setPage(2)}
                className="w-full rounded-full bg-gradient-to-r from-[#1f5f46] to-[#2d845f] px-5 py-3 text-sm font-semibold text-white shadow-[0_18px_30px_-22px_rgba(31,95,70,0.95)] transition hover:brightness-110"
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
                  className="w-full rounded-full bg-gradient-to-r from-[#1f5f46] to-[#2d845f] px-5 py-3 text-sm font-semibold text-white shadow-[0_18px_30px_-22px_rgba(31,95,70,0.95)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmittingConsent ? "Saving..." : "I agree and continue"}
                </button>
                <button
                  type="button"
                  onClick={() => setPage(1)}
                  disabled={isSubmittingConsent}
                  className="w-full rounded-full border border-[#c8d6cc] bg-white px-5 py-2.5 text-xs font-semibold text-[#526a5d] transition hover:bg-[#f6fbf7] disabled:opacity-60"
                >
                  Back
                </button>
              </div>
            ) : null}

            {page === 3 ? (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleBasicInfoContinue}
                  disabled={isSubmittingBasics}
                  className="w-full rounded-full bg-gradient-to-r from-[#1f5f46] to-[#2d845f] px-5 py-3 text-sm font-semibold text-white shadow-[0_18px_30px_-22px_rgba(31,95,70,0.95)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmittingBasics ? "Saving..." : "Continue"}
                </button>
                <button
                  type="button"
                  onClick={() => setPage(2)}
                  disabled={isSubmittingBasics}
                  className="w-full rounded-full border border-[#c8d6cc] bg-white px-5 py-2.5 text-xs font-semibold text-[#526a5d] transition hover:bg-[#f6fbf7] disabled:opacity-60"
                >
                  Back
                </button>
              </div>
            ) : null}

            {page === 4 ? (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleSubmitMedicalHistory}
                  disabled={isMedicalBusy || !isMedicalRequiredComplete}
                  className="w-full rounded-full bg-gradient-to-r from-[#1f5f46] to-[#2d845f] px-5 py-3 text-sm font-semibold text-white shadow-[0_18px_30px_-22px_rgba(31,95,70,0.95)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmittingMedical ? "Submitting..." : "Submit and finish"}
                </button>
                <button
                  type="button"
                  onClick={() => setPage(3)}
                  disabled={isMedicalBusy}
                  className="w-full rounded-full border border-[#c8d6cc] bg-white px-5 py-2.5 text-xs font-semibold text-[#526a5d] transition hover:bg-[#f6fbf7] disabled:opacity-60"
                >
                  Back
                </button>
              </div>
            ) : null}

            {page === "done" ? (
              <button
                type="button"
                onClick={finishOnboarding}
                className="w-full rounded-full bg-gradient-to-r from-[#1f5f46] to-[#2d845f] px-5 py-3 text-sm font-semibold text-white shadow-[0_18px_30px_-22px_rgba(31,95,70,0.95)] transition hover:brightness-110"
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
