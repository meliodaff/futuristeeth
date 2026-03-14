"use client";

import { useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";

type MedicalHistoryTabProps = {
  patientId: string;
  bloodType: string;
  allergies: string;
  medications: string;
  medicalConditions: string;
  smokingStatus: string;
  alcoholUse: string;
  medicalNotes: string;
  medicalHistoryUpdatedAt: string;
};

type MedicalFieldCardProps = {
  label: string;
  value: string;
  longText?: boolean;
};

function MedicalFieldCard({
  label,
  value,
  longText = false,
}: MedicalFieldCardProps) {
  return (
    <div
      className={`rounded-lg border border-slate-200 bg-white p-4 ${
        longText ? "sm:col-span-2 lg:col-span-3" : ""
      }`}
    >
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
        {label}
      </p>
      <p
        className={`mt-1 text-sm font-medium text-slate-900 whitespace-pre-wrap ${
          value === "-" ? "text-slate-500" : ""
        }`}
      >
        {value || "-"}
      </p>
    </div>
  );
}

type MedicalFormState = {
  bloodType: string;
  allergies: string;
  medications: string;
  medicalConditions: string;
  smokingStatus: string;
  alcoholUse: string;
  medicalNotes: string;
};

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

const prettifyEnumLabel = (value?: string | null) => {
  if (!value) return "-";

  return value
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

const toNullable = (value: string) => {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
};

export default function MedicalHistoryTab({
  patientId,
  bloodType,
  allergies,
  medications,
  medicalConditions,
  smokingStatus,
  alcoholUse,
  medicalNotes,
  medicalHistoryUpdatedAt,
}: MedicalHistoryTabProps) {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const initialForm = useMemo<MedicalFormState>(
    () => ({
      bloodType,
      allergies,
      medications,
      medicalConditions,
      smokingStatus,
      alcoholUse,
      medicalNotes,
    }),
    [
      bloodType,
      allergies,
      medications,
      medicalConditions,
      smokingStatus,
      alcoholUse,
      medicalNotes,
    ],
  );

  const [form, setForm] = useState<MedicalFormState>(initialForm);
  const [displayData, setDisplayData] = useState<MedicalFormState>(initialForm);
  const [lastUpdated, setLastUpdated] = useState(
    medicalHistoryUpdatedAt || "-",
  );

  const openEdit = () => {
    setForm(displayData);
    setSaveError(null);
    setSaveSuccess(null);
    setIsEditOpen(true);
  };

  const closeEdit = () => {
    if (isSaving) return;
    setIsEditOpen(false);
  };

  const handleFormChange = (field: keyof MedicalFormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const saveMedicalHistory = async () => {
    if (!patientId) {
      setSaveError("Missing patient ID. Unable to save medical history.");
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(null);

    const payload = {
      blood_type: toNullable(form.bloodType),
      allergies: toNullable(form.allergies),
      medications: toNullable(form.medications),
      conditions: toNullable(form.medicalConditions),
      smoking_status: toNullable(form.smokingStatus),
      alcohol_use: toNullable(form.alcoholUse),
      notes: toNullable(form.medicalNotes),
    };

    let saveErrorText: string | null = null;
    let savedTimestamp: string | null = null;

    const upsertResult = await supabase
      .from("medical_history")
      .upsert(
        { patient_id: patientId, ...payload },
        { onConflict: "patient_id" },
      )
      .select("updated_at, created_at")
      .maybeSingle();

    if (upsertResult.error?.code === "42P10") {
      // Fallback when patient_id has no unique index for upsert conflict handling.
      const updateResult = await supabase
        .from("medical_history")
        .update(payload)
        .eq("patient_id", patientId)
        .select("updated_at, created_at");

      if (updateResult.error) {
        saveErrorText = updateResult.error.message;
      } else if (!updateResult.data || updateResult.data.length === 0) {
        const insertResult = await supabase
          .from("medical_history")
          .insert({ patient_id: patientId, ...payload })
          .select("updated_at, created_at")
          .maybeSingle();

        if (insertResult.error) {
          saveErrorText = insertResult.error.message;
        } else {
          savedTimestamp =
            insertResult.data?.updated_at ||
            insertResult.data?.created_at ||
            null;
        }
      } else {
        savedTimestamp =
          updateResult.data[0]?.updated_at ||
          updateResult.data[0]?.created_at ||
          null;
      }
    } else if (upsertResult.error) {
      saveErrorText = upsertResult.error.message;
    } else {
      savedTimestamp =
        upsertResult.data?.updated_at || upsertResult.data?.created_at || null;
    }

    if (saveErrorText) {
      setSaveError(saveErrorText);
      setIsSaving(false);
      return;
    }

    setDisplayData(form);
    setLastUpdated(
      savedTimestamp
        ? new Date(savedTimestamp).toLocaleDateString("en-US", {
            month: "long",
            day: "2-digit",
            year: "numeric",
          })
        : new Date().toLocaleDateString("en-US", {
            month: "long",
            day: "2-digit",
            year: "numeric",
          }),
    );

    setSaveSuccess("Medical history updated.");
    setIsSaving(false);

    window.setTimeout(() => {
      setIsEditOpen(false);
      setSaveSuccess(null);
    }, 700);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">
          Medical History
        </h2>
        <button
          type="button"
          onClick={openEdit}
          className="inline-flex items-center rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
        >
          Edit Medical History
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <MedicalFieldCard
          label="Blood Type"
          value={prettifyEnumLabel(displayData.bloodType)}
        />
        <MedicalFieldCard
          label="Smoking Status"
          value={prettifyEnumLabel(displayData.smokingStatus)}
        />
        <MedicalFieldCard
          label="Alcohol Use"
          value={prettifyEnumLabel(displayData.alcoholUse)}
        />

        <MedicalFieldCard
          label="Allergies"
          value={displayData.allergies}
          longText
        />
        <MedicalFieldCard
          label="Current Medications"
          value={displayData.medications}
          longText
        />
        <MedicalFieldCard
          label="Medical Conditions"
          value={displayData.medicalConditions}
          longText
        />

        <MedicalFieldCard
          label="Notes"
          value={displayData.medicalNotes}
          longText
        />

        <MedicalFieldCard label="Last Updated" value={lastUpdated} longText />
      </div>

      {isEditOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-3xl rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-5">
              <h3 className="text-base sm:text-lg font-semibold text-slate-900">
                Edit Medical History
              </h3>
              <button
                type="button"
                onClick={closeEdit}
                className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                disabled={isSaving}
              >
                Close
              </button>
            </div>

            <div className="max-h-[70vh] overflow-y-auto p-4 sm:p-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Blood Type
                  </label>
                  <select
                    value={form.bloodType}
                    onChange={(e) =>
                      handleFormChange("bloodType", e.target.value)
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                  >
                    <option value="">Select blood type</option>
                    {BLOOD_TYPE_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Smoking Status
                  </label>
                  <select
                    value={form.smokingStatus}
                    onChange={(e) =>
                      handleFormChange("smokingStatus", e.target.value)
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                  >
                    <option value="">Select smoking status</option>
                    {SMOKING_STATUS_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {prettifyEnumLabel(option)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Alcohol Use
                  </label>
                  <select
                    value={form.alcoholUse}
                    onChange={(e) =>
                      handleFormChange("alcoholUse", e.target.value)
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                  >
                    <option value="">Select alcohol use</option>
                    {ALCOHOL_USE_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {prettifyEnumLabel(option)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Allergies
                  </label>
                  <textarea
                    rows={3}
                    value={form.allergies}
                    onChange={(e) =>
                      handleFormChange("allergies", e.target.value)
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                    placeholder="List known allergies"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Current Medications
                  </label>
                  <textarea
                    rows={3}
                    value={form.medications}
                    onChange={(e) =>
                      handleFormChange("medications", e.target.value)
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                    placeholder="List current medications"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Medical Conditions
                  </label>
                  <textarea
                    rows={3}
                    value={form.medicalConditions}
                    onChange={(e) =>
                      handleFormChange("medicalConditions", e.target.value)
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                    placeholder="List diagnosed conditions"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Notes
                  </label>
                  <textarea
                    rows={4}
                    value={form.medicalNotes}
                    onChange={(e) =>
                      handleFormChange("medicalNotes", e.target.value)
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                    placeholder="Additional medical notes"
                  />
                </div>
              </div>

              {saveError && (
                <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {saveError}
                </div>
              )}

              {saveSuccess && (
                <div className="mt-4 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
                  {saveSuccess}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-4 py-3 sm:px-5">
              <button
                type="button"
                onClick={closeEdit}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
                disabled={isSaving}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveMedicalHistory}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-sm text-white hover:bg-slate-800 disabled:opacity-60"
                disabled={isSaving}
              >
                {isSaving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
