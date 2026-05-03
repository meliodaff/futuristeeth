"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  saveMedicalHistory,
  getMedicalHistory,
} from "@/app/actions/medical-history";
import LogoPageTransition from "./LogoPageTransition";

interface MedicalHistoryForm {
  blood_type: string;
  allergies: string[];
  allergy_notes: string;
  current_medications: string;
  past_illnesses: string;
  previous_surgeries: string;
  smoking_status: string;
  alcohol_use: string;
  is_pregnant: boolean;
  has_diabetes: boolean;
  has_hypertension: boolean;
  has_heart_disease: boolean;
  has_bleeding_disorder: boolean;
  has_allergies: boolean;
  other_conditions: string;
  general_notes: string;
}

interface MedicalHistoryRecord extends MedicalHistoryForm {
  updated_at?: string;
}

type RequiredFieldErrors = {
  blood_type?: string;
  smoking_status?: string;
  alcohol_use?: string;
};

const ALLERGY_OPTIONS = [
  "Penicillin",
  "Aspirin",
  "Ibuprofen",
  "Sulfonamides",
  "Codeine",
  "Latex",
  "Novocaine",
  "Other",
];

const HEALTH_CONDITIONS: Array<{
  key: keyof MedicalHistoryForm;
  label: string;
}> = [
  { key: "has_diabetes", label: "Diabetes" },
  { key: "has_hypertension", label: "Hypertension" },
  { key: "has_heart_disease", label: "Heart Disease" },
  { key: "has_bleeding_disorder", label: "Bleeding Disorder" },
  { key: "has_allergies", label: "Allergies" },
  { key: "is_pregnant", label: "Pregnant" },
];

const MAX_TEXT_LENGTH = 5000;
const FIRST_TIME_TRANSITION_MS = 5000;
const PATIENT_RECORDS_ROUTE = "/patient/records";
const PATIENT_APPOINTMENTS_ROUTE = "/patient/appointment";
const APPOINTMENTS_POST_SETUP_TRANSITION_KEY =
  "futuristeeth-appointments-post-setup-transition";
const MEDICAL_HISTORY_SAVING_KEY = "futuristeeth-medical-history-saving";
const MEDICAL_HISTORY_SAVING_EVENT =
  "futuristeeth-medical-history-saving-change";
const TRIGGER_RECORDS_REVEAL_STORAGE_KEY =
  "futuristeeth-trigger-records-reveal";
const PATIENT_MEDICAL_HISTORY_CACHE_TTL_MS = 60_000;
const PATIENT_MEDICAL_HISTORY_CACHE_INVALIDATED_KEY =
  "patient-medical-history-cache-invalidated";

type PatientMedicalHistoryCacheEntry = {
  history: MedicalHistoryRecord | null;
  fetchedAt: number;
};

let patientMedicalHistoryCache: Record<
  string,
  PatientMedicalHistoryCacheEntry
> = {};
let patientMedicalHistoryInFlight: Record<
  string,
  Promise<MedicalHistoryRecord | null>
> = {};

const mergePatientMedicalHistoryCache = (
  patientId: string,
  history: MedicalHistoryRecord | null,
) => {
  patientMedicalHistoryCache[patientId] = {
    history,
    fetchedAt: Date.now(),
  };
};

const isMedicalHistoryCacheInvalidatedAfter = (fetchedAt: number) => {
  if (typeof window === "undefined") return false;

  const raw = localStorage.getItem(
    PATIENT_MEDICAL_HISTORY_CACHE_INVALIDATED_KEY,
  );
  const ts = raw ? Number(raw) : 0;
  return Number.isFinite(ts) && ts > fetchedAt;
};

const toMedicalHistoryForm = (
  history: MedicalHistoryRecord,
): MedicalHistoryForm => ({
  blood_type: history.blood_type || "",
  allergies: history.allergies || [],
  allergy_notes: history.allergy_notes || "",
  current_medications: history.current_medications || "",
  past_illnesses: history.past_illnesses || "",
  previous_surgeries: history.previous_surgeries || "",
  smoking_status: history.smoking_status || "",
  alcohol_use: history.alcohol_use || "",
  is_pregnant: history.is_pregnant || false,
  has_diabetes: history.has_diabetes || false,
  has_hypertension: history.has_hypertension || false,
  has_heart_disease: history.has_heart_disease || false,
  has_bleeding_disorder: history.has_bleeding_disorder || false,
  has_allergies: history.has_allergies || false,
  other_conditions: history.other_conditions || "",
  general_notes: history.general_notes || "",
});

async function fetchPatientMedicalHistory(
  patientId: string,
): Promise<MedicalHistoryRecord | null> {
  const result = await getMedicalHistory(patientId);
  if (result.error) {
    throw new Error(result.error);
  }

  return (result.history as MedicalHistoryRecord | null) || null;
}

interface Props {
  patientId: string;
}

export default function MedicalHistoryForm({ patientId }: Props) {
  const router = useRouter();
  const bloodTypeRef = useRef<HTMLSelectElement>(null);
  const smokingStatusRef = useRef<HTMLSelectElement>(null);
  const alcoholUseRef = useRef<HTMLSelectElement>(null);
  const [form, setForm] = useState<MedicalHistoryForm>({
    blood_type: "",
    allergies: [],
    allergy_notes: "",
    current_medications: "",
    past_illnesses: "",
    previous_surgeries: "",
    smoking_status: "",
    alcohol_use: "",
    is_pregnant: false,
    has_diabetes: false,
    has_hypertension: false,
    has_heart_disease: false,
    has_bleeding_disorder: false,
    has_allergies: false,
    other_conditions: "",
    general_notes: "",
  });

  const [initialForm, setInitialForm] = useState<MedicalHistoryForm>({
    blood_type: "",
    allergies: [],
    allergy_notes: "",
    current_medications: "",
    past_illnesses: "",
    previous_surgeries: "",
    smoking_status: "",
    alcohol_use: "",
    is_pregnant: false,
    has_diabetes: false,
    has_hypertension: false,
    has_heart_disease: false,
    has_bleeding_disorder: false,
    has_allergies: false,
    other_conditions: "",
    general_notes: "",
  });
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [hasChanges, setHasChanges] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">(
    "idle",
  );
  const [requiredFieldErrors, setRequiredFieldErrors] =
    useState<RequiredFieldErrors>({});
  const [isFirstTimeSetup, setIsFirstTimeSetup] = useState(false);
  const [showImmediateTransition, setShowImmediateTransition] = useState(false);
  const hasLoadedMedicalHistoryRef = useRef(false);

  const applyMedicalHistoryState = useCallback(
    (history: MedicalHistoryRecord | null) => {
      hasLoadedMedicalHistoryRef.current = true;

      if (history) {
        const historyData = toMedicalHistoryForm(history);
        setForm(historyData);
        setInitialForm(historyData);
        setLastUpdated(history.updated_at || null);
        setHasChanges(false);
        setIsFirstTimeSetup(false);
        return;
      }

      setForm({
        blood_type: "",
        allergies: [],
        allergy_notes: "",
        current_medications: "",
        past_illnesses: "",
        previous_surgeries: "",
        smoking_status: "",
        alcohol_use: "",
        is_pregnant: false,
        has_diabetes: false,
        has_hypertension: false,
        has_heart_disease: false,
        has_bleeding_disorder: false,
        has_allergies: false,
        other_conditions: "",
        general_notes: "",
      });
      setInitialForm({
        blood_type: "",
        allergies: [],
        allergy_notes: "",
        current_medications: "",
        past_illnesses: "",
        previous_surgeries: "",
        smoking_status: "",
        alcohol_use: "",
        is_pregnant: false,
        has_diabetes: false,
        has_hypertension: false,
        has_heart_disease: false,
        has_bleeding_disorder: false,
        has_allergies: false,
        other_conditions: "",
        general_notes: "",
      });
      setLastUpdated(null);
      setHasChanges(false);
      setIsFirstTimeSetup(true);
    },
    [],
  );

  const loadMedicalHistory = useCallback(
    async ({ forceRefresh = false } = {}) => {
      const cacheEntry = patientMedicalHistoryCache[patientId];
      const nowTs = Date.now();
      const hasFreshCache =
        !forceRefresh &&
        cacheEntry &&
        nowTs - cacheEntry.fetchedAt < PATIENT_MEDICAL_HISTORY_CACHE_TTL_MS &&
        !isMedicalHistoryCacheInvalidatedAfter(cacheEntry.fetchedAt);

      if (hasFreshCache && cacheEntry) {
        applyMedicalHistoryState(cacheEntry.history);
        setError(null);
        setLoading(false);
        return;
      }

      const shouldShowLoading = !hasLoadedMedicalHistoryRef.current;
      if (shouldShowLoading) {
        setLoading(true);
      }
      setError(null);

      try {
        if (!patientMedicalHistoryInFlight[patientId]) {
          patientMedicalHistoryInFlight[patientId] =
            fetchPatientMedicalHistory(patientId);
        }

        const history = await patientMedicalHistoryInFlight[patientId];
        mergePatientMedicalHistoryCache(patientId, history);
        applyMedicalHistoryState(history);
        setError(null);
      } catch (fetchError) {
        const message =
          fetchError instanceof Error
            ? fetchError.message
            : "Failed to load medical history.";
        setError(message);
      } finally {
        delete patientMedicalHistoryInFlight[patientId];
        if (shouldShowLoading) {
          setLoading(false);
        }
      }
    },
    [applyMedicalHistoryState, patientId],
  );

  const performSave = useCallback(async () => {
    try {
      if (isFirstTimeSetup) {
        setShowImmediateTransition(true);
      }
      setSaveStatus("saving");
      const result = await saveMedicalHistory({
        patient_id: patientId,
        blood_type: form.blood_type,
        allergies: form.allergies,
        allergy_notes: form.allergy_notes,
        current_medications: form.current_medications,
        past_illnesses: form.past_illnesses,
        previous_surgeries: form.previous_surgeries,
        smoking_status: form.smoking_status,
        alcohol_use: form.alcohol_use,
        is_pregnant: form.is_pregnant,
        has_diabetes: form.has_diabetes,
        has_hypertension: form.has_hypertension,
        has_heart_disease: form.has_heart_disease,
        has_bleeding_disorder: form.has_bleeding_disorder,
        has_allergies: form.has_allergies,
        other_conditions: form.other_conditions,
        general_notes: form.general_notes,
      });

      if (result.error) {
        setError(result.error);
        setSaveStatus("idle");
        setShowImmediateTransition(false); // remove it if there's an error
        return;
      }

      setError(null);
      setInitialForm(form);
      setHasChanges(false);
      const updatedAt = new Date().toISOString();
      const cachedHistory: MedicalHistoryRecord = {
        ...form,
        updated_at: updatedAt,
      };
      mergePatientMedicalHistoryCache(patientId, cachedHistory);
      setLastUpdated(updatedAt);
      setSaveStatus("saved");
      localStorage.setItem(
        PATIENT_MEDICAL_HISTORY_CACHE_INVALIDATED_KEY,
        Date.now().toString(),
      );

      setTimeout(() => {
        setSaveStatus("idle");
      }, 2000);

      if (isFirstTimeSetup) {
        router.prefetch(PATIENT_APPOINTMENTS_ROUTE);

        if (typeof window !== "undefined") {
          sessionStorage.setItem(APPOINTMENTS_POST_SETUP_TRANSITION_KEY, "1");
        }

        router.push(PATIENT_APPOINTMENTS_ROUTE);
      } else {
        router.refresh();
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to save medical history";
      setError(message);
      setSaveStatus("idle");
      setShowImmediateTransition(false);
    }
  }, [form, patientId, router, isFirstTimeSetup]);

  useEffect(() => {
    const existing = patientMedicalHistoryCache[patientId];
    if (existing) {
      applyMedicalHistoryState(existing.history);
      setLoading(false);
    }

    void loadMedicalHistory();
  }, [loadMedicalHistory]);

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key !== PATIENT_MEDICAL_HISTORY_CACHE_INVALIDATED_KEY) {
        return;
      }

      delete patientMedicalHistoryCache[patientId];
      delete patientMedicalHistoryInFlight[patientId];
      void loadMedicalHistory({ forceRefresh: true });
    };

    window.addEventListener("storage", handleStorageChange);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [loadMedicalHistory, patientId]);

  useEffect(() => {
    // Warm destination route to reduce wait after transition.
    router.prefetch(PATIENT_RECORDS_ROUTE);
  }, [router]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (saving) {
      sessionStorage.setItem(MEDICAL_HISTORY_SAVING_KEY, "1");
    } else {
      sessionStorage.removeItem(MEDICAL_HISTORY_SAVING_KEY);
    }

    window.dispatchEvent(
      new CustomEvent(MEDICAL_HISTORY_SAVING_EVENT, {
        detail: { saving },
      }),
    );

    return () => {
      sessionStorage.removeItem(MEDICAL_HISTORY_SAVING_KEY);
      window.dispatchEvent(
        new CustomEvent(MEDICAL_HISTORY_SAVING_EVENT, {
          detail: { saving: false },
        }),
      );
    };
  }, [saving]);

  const toggleAllergy = (allergy: string) => {
    setForm((prev) => ({
      ...prev,
      allergies: prev.allergies.includes(allergy)
        ? prev.allergies.filter((a) => a !== allergy)
        : [...prev.allergies, allergy],
    }));
    setHasChanges(true);
  };

  const handleChange = (field: keyof MedicalHistoryForm, value: any) => {
    setForm((prev) => ({
      ...prev,
      [field]: value,
    }));
    if (field === "blood_type" && String(value).trim().length > 0) {
      setRequiredFieldErrors((prev) => ({ ...prev, blood_type: undefined }));
    }
    if (field === "smoking_status" && String(value).trim().length > 0) {
      setRequiredFieldErrors((prev) => ({
        ...prev,
        smoking_status: undefined,
      }));
    }
    if (field === "alcohol_use" && String(value).trim().length > 0) {
      setRequiredFieldErrors((prev) => ({ ...prev, alcohol_use: undefined }));
    }
    setHasChanges(true);
  };

  const handleCheckboxChange = (field: keyof MedicalHistoryForm) => {
    setForm((prev) => ({
      ...prev,
      [field]: !prev[field],
    }));
    setHasChanges(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const nextErrors: RequiredFieldErrors = {};
    if (!form.blood_type.trim()) {
      nextErrors.blood_type = "Blood type is required.";
    }
    if (!form.smoking_status.trim()) {
      nextErrors.smoking_status = "Smoking status is required.";
    }
    if (!form.alcohol_use.trim()) {
      nextErrors.alcohol_use = "Alcohol use is required.";
    }

    setRequiredFieldErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setError("Please complete all required fields before saving.");

      const firstInvalidField =
        (nextErrors.blood_type && bloodTypeRef.current) ||
        (nextErrors.smoking_status && smokingStatusRef.current) ||
        (nextErrors.alcohol_use && alcoholUseRef.current) ||
        null;

      if (firstInvalidField) {
        firstInvalidField.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
        firstInvalidField.focus({ preventScroll: true });
      }

      return;
    }

    setSaving(true);
    await performSave();
    setSaving(false);
  };

  const handleReset = () => {
    setForm(initialForm);
    setHasChanges(false);
    setError(null);
    setRequiredFieldErrors({});
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return null;
    try {
      return new Date(dateString).toLocaleString();
    } catch {
      return null;
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <div className="h-24 animate-pulse rounded-3xl bg-white/80" />
        <div className="h-44 animate-pulse rounded-3xl bg-white/80" />
        <div className="h-44 animate-pulse rounded-3xl bg-white/80" />
      </div>
    );
  }

  const cardCls =
    "rounded-3xl border border-[#c8dbdd]/60 bg-white px-4 py-4 shadow-[0_12px_35px_-28px_rgba(4,84,88,0.55)] sm:px-5";
  const fieldLabelCls =
    "mb-2 block text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500";
  const selectCls =
    "w-full rounded-2xl border border-slate-200 bg-[#f9fbfb] px-3 py-3 text-sm text-slate-800 outline-none transition focus:border-[#2d8f93]";
  const selectErrorCls =
    "w-full rounded-2xl border border-red-300 bg-red-50 px-3 py-3 text-sm text-slate-800 outline-none transition focus:border-red-500";
  const textAreaCls =
    "w-full resize-none rounded-2xl border border-slate-200 bg-[#f9fbfb] px-3 py-3 text-sm text-slate-800 outline-none transition focus:border-[#2d8f93]";

  return (
    <>
      {showImmediateTransition && (
        <LogoPageTransition
          forceOnMount
          durationMs={FIRST_TIME_TRANSITION_MS}
        />
      )}
      <form
        onSubmit={handleSubmit}
        className="mx-auto w-full max-w-md space-y-4 pb-28"
      >
        {/* Error Alert */}
        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-red-700">
                  Something went wrong
                </p>
                <p className="mt-1 text-xs text-red-600">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                className="text-red-600 hover:text-red-800"
                aria-label="Close error"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        <div className="rounded-3xl bg-gradient-to-br from-[#045458] to-[#0a6b70] px-4 py-4 text-white shadow-lg">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/80">
            Health Profile
          </p>
          <h2 className="mt-1 text-lg font-black tracking-tight">
            Tell us about your health
          </h2>
          <p className="mt-1 text-xs text-white/85">
            Quick, simple, and editable anytime.
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
            {saveStatus === "saving" && (
              <span className="rounded-full bg-white/20 px-2.5 py-1 font-semibold">
                Saving...
              </span>
            )}
            {saveStatus === "saved" && (
              <span className="rounded-full bg-emerald-400/30 px-2.5 py-1 font-semibold">
                Saved
              </span>
            )}
            {lastUpdated && (
              <span className="rounded-full bg-white/20 px-2.5 py-1 font-medium">
                Updated {formatDate(lastUpdated)}
              </span>
            )}
          </div>
        </div>

        {isFirstTimeSetup && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
            Please complete this once so you can continue booking appointments.
          </div>
        )}

        <section className={cardCls}>
          <h3 className="text-sm font-black text-slate-800">Basics</h3>
          <p className="mt-1 text-xs text-slate-500">
            These help your dentist prepare safely.
          </p>

          <div className="mt-4 space-y-3">
            <div>
              <label htmlFor="blood-type" className={fieldLabelCls}>
                Blood Type
              </label>
              <select
                ref={bloodTypeRef}
                id="blood-type"
                value={form.blood_type}
                onChange={(e) => handleChange("blood_type", e.target.value)}
                className={
                  requiredFieldErrors.blood_type ? selectErrorCls : selectCls
                }
                disabled={saving}
                aria-invalid={Boolean(requiredFieldErrors.blood_type)}
              >
                <option value="">Select blood type</option>
                <option value="unknown">Unknown / Prefer not to say</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
              </select>
              {requiredFieldErrors.blood_type && (
                <p className="mt-1 text-xs text-red-600">
                  {requiredFieldErrors.blood_type}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="smoking-status" className={fieldLabelCls}>
                Smoking Status
              </label>
              <select
                ref={smokingStatusRef}
                id="smoking-status"
                value={form.smoking_status}
                onChange={(e) => handleChange("smoking_status", e.target.value)}
                className={
                  requiredFieldErrors.smoking_status
                    ? selectErrorCls
                    : selectCls
                }
                disabled={saving}
                aria-invalid={Boolean(requiredFieldErrors.smoking_status)}
              >
                <option value="">Select smoking status</option>
                <option value="non_smoker">Non-smoker</option>
                <option value="former_smoker">Former smoker</option>
                <option value="occasional">Occasional</option>
                <option value="regular">Regular smoker</option>
                <option value="heavy">Heavy smoker</option>
              </select>
              {requiredFieldErrors.smoking_status && (
                <p className="mt-1 text-xs text-red-600">
                  {requiredFieldErrors.smoking_status}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="alcohol-use" className={fieldLabelCls}>
                Alcohol Use
              </label>
              <select
                ref={alcoholUseRef}
                id="alcohol-use"
                value={form.alcohol_use}
                onChange={(e) => handleChange("alcohol_use", e.target.value)}
                className={
                  requiredFieldErrors.alcohol_use ? selectErrorCls : selectCls
                }
                disabled={saving}
                aria-invalid={Boolean(requiredFieldErrors.alcohol_use)}
              >
                <option value="">Select alcohol use</option>
                <option value="none">None</option>
                <option value="occasional">Occasional</option>
                <option value="moderate">Moderate</option>
                <option value="heavy">Heavy</option>
              </select>
              {requiredFieldErrors.alcohol_use && (
                <p className="mt-1 text-xs text-red-600">
                  {requiredFieldErrors.alcohol_use}
                </p>
              )}
            </div>
          </div>
        </section>

        <section className={cardCls}>
          <h3 className="text-sm font-black text-slate-800">
            Health Conditions
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Tap to select anything that applies to you.
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            {HEALTH_CONDITIONS.map(({ key, label }) => {
              const isActive = Boolean(form[key]);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleCheckboxChange(key)}
                  disabled={saving}
                  className={`rounded-full border px-3 py-2 text-xs font-semibold transition ${
                    isActive
                      ? "border-[#045458] bg-[#045458] text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700"
                  } disabled:opacity-50`}
                  aria-pressed={isActive}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </section>

        <section className={cardCls}>
          <h3 className="text-sm font-black text-slate-800">Allergies</h3>
          <p className="mt-1 text-xs text-slate-500">
            Choose known allergies, if any.
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            {ALLERGY_OPTIONS.map((allergy) => {
              const isActive = form.allergies.includes(allergy);
              return (
                <button
                  key={allergy}
                  type="button"
                  onClick={() => toggleAllergy(allergy)}
                  disabled={saving}
                  className={`rounded-full border px-3 py-2 text-xs font-semibold transition ${
                    isActive
                      ? "border-[#045458] bg-[#045458] text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700"
                  } disabled:opacity-50`}
                  aria-pressed={isActive}
                >
                  {allergy}
                </button>
              );
            })}
          </div>

          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor="allergy-notes" className={fieldLabelCls}>
                Allergy Notes
              </label>
              <span className="text-[11px] text-slate-500">
                {form.allergy_notes.length}/{MAX_TEXT_LENGTH}
              </span>
            </div>
            <textarea
              id="allergy-notes"
              value={form.allergy_notes}
              onChange={(e) =>
                handleChange(
                  "allergy_notes",
                  e.target.value.slice(0, MAX_TEXT_LENGTH),
                )
              }
              placeholder="Example: Skin rash from penicillin"
              rows={3}
              maxLength={MAX_TEXT_LENGTH}
              className={textAreaCls}
              disabled={saving}
              aria-label="Allergy notes"
            />
          </div>
        </section>

        <section className={cardCls}>
          <h3 className="text-sm font-black text-slate-800">
            Health Background
          </h3>
          <div className="mt-4 space-y-4">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="current-medications" className={fieldLabelCls}>
                  Current Medications (Optional)
                </label>
                <span className="text-[11px] text-slate-500">
                  {form.current_medications.length}/{MAX_TEXT_LENGTH}
                </span>
              </div>
              <textarea
                id="current-medications"
                value={form.current_medications}
                onChange={(e) =>
                  handleChange(
                    "current_medications",
                    e.target.value.slice(0, MAX_TEXT_LENGTH),
                  )
                }
                placeholder="Example: Aspirin 100mg once daily"
                rows={3}
                maxLength={MAX_TEXT_LENGTH}
                className={textAreaCls}
                disabled={saving}
                aria-label="Current medications"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="past-illnesses" className={fieldLabelCls}>
                  Past Illnesses (Optional)
                </label>
                <span className="text-[11px] text-slate-500">
                  {form.past_illnesses.length}/{MAX_TEXT_LENGTH}
                </span>
              </div>
              <textarea
                id="past-illnesses"
                value={form.past_illnesses}
                onChange={(e) =>
                  handleChange(
                    "past_illnesses",
                    e.target.value.slice(0, MAX_TEXT_LENGTH),
                  )
                }
                placeholder="Any major past illness you'd like your dentist to know"
                rows={3}
                maxLength={MAX_TEXT_LENGTH}
                className={textAreaCls}
                disabled={saving}
                aria-label="Past illnesses"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="previous-surgeries" className={fieldLabelCls}>
                  Previous Surgeries (Optional)
                </label>
                <span className="text-[11px] text-slate-500">
                  {form.previous_surgeries.length}/{MAX_TEXT_LENGTH}
                </span>
              </div>
              <textarea
                id="previous-surgeries"
                value={form.previous_surgeries}
                onChange={(e) =>
                  handleChange(
                    "previous_surgeries",
                    e.target.value.slice(0, MAX_TEXT_LENGTH),
                  )
                }
                placeholder="Include surgery type and year if you remember"
                rows={3}
                maxLength={MAX_TEXT_LENGTH}
                className={textAreaCls}
                disabled={saving}
                aria-label="Previous surgeries"
              />
            </div>
          </div>
        </section>

        <section className={cardCls}>
          <h3 className="text-sm font-black text-slate-800">More Notes</h3>
          <div className="mt-4 space-y-4">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="other-conditions" className={fieldLabelCls}>
                  Other Medical Conditions (Optional)
                </label>
                <span className="text-[11px] text-slate-500">
                  {form.other_conditions.length}/{MAX_TEXT_LENGTH}
                </span>
              </div>
              <textarea
                id="other-conditions"
                value={form.other_conditions}
                onChange={(e) =>
                  handleChange(
                    "other_conditions",
                    e.target.value.slice(0, MAX_TEXT_LENGTH),
                  )
                }
                placeholder="Anything not listed above"
                rows={3}
                maxLength={MAX_TEXT_LENGTH}
                className={textAreaCls}
                disabled={saving}
                aria-label="Other medical conditions"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="general-notes" className={fieldLabelCls}>
                  Notes for Your Dentist (Optional)
                </label>
                <span className="text-[11px] text-slate-500">
                  {form.general_notes.length}/{MAX_TEXT_LENGTH}
                </span>
              </div>
              <textarea
                id="general-notes"
                value={form.general_notes}
                onChange={(e) =>
                  handleChange(
                    "general_notes",
                    e.target.value.slice(0, MAX_TEXT_LENGTH),
                  )
                }
                placeholder="Concerns or reminders you'd like to share"
                rows={3}
                maxLength={MAX_TEXT_LENGTH}
                className={textAreaCls}
                disabled={saving}
                aria-label="General notes"
              />
            </div>
          </div>
        </section>

        {hasChanges && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3">
            <p className="text-xs text-amber-800">
              You have unsaved updates. Tap Save when you are ready.
            </p>
          </div>
        )}

        <div className="sticky bottom-3 z-10 rounded-2xl border border-[#c8dbdd]/70 bg-white/95 p-2 shadow-lg backdrop-blur">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleReset}
              disabled={saving || !hasChanges}
              className="flex-1 rounded-xl bg-slate-100 px-3 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50"
              aria-label="Discard changes"
            >
              Discard
            </button>

            <button
              type="submit"
              disabled={saving || !hasChanges}
              className="flex-1 rounded-xl bg-gradient-to-r from-[#045458] to-[#0a6b70] px-3 py-3 text-sm font-semibold text-white transition hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
              aria-label={saving ? "Saving changes" : "Save medical history"}
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      </form>
    </>
  );
}
