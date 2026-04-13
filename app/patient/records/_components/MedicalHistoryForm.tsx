"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import toast from "react-hot-toast";
import { saveMedicalHistory, getMedicalHistory } from "@/app/actions/medical-history";

interface MedicalHistoryForm {
  blood_type: string;
  allergies: string[];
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
  other_conditions: string;
  general_notes: string;
}

interface MedicalHistoryRecord extends MedicalHistoryForm {
  updated_at?: string;
}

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

const MAX_TEXT_LENGTH = 5000;
const AUTO_SAVE_DELAY = 3000; // 3 seconds

interface Props {
  patientId: string;
}

export default function MedicalHistoryForm({ patientId }: Props) {
  const [form, setForm] = useState<MedicalHistoryForm>({
    blood_type: "",
    allergies: [],
    current_medications: "",
    past_illnesses: "",
    previous_surgeries: "",
    smoking_status: "non_smoker",
    alcohol_use: "none",
    is_pregnant: false,
    has_diabetes: false,
    has_hypertension: false,
    has_heart_disease: false,
    has_bleeding_disorder: false,
    other_conditions: "",
    general_notes: "",
  });

  const [initialForm, setInitialForm] = useState<MedicalHistoryForm>({
    blood_type: "",
    allergies: [],
    current_medications: "",
    past_illnesses: "",
    previous_surgeries: "",
    smoking_status: "non_smoker",
    alcohol_use: "none",
    is_pregnant: false,
    has_diabetes: false,
    has_hypertension: false,
    has_heart_disease: false,
    has_bleeding_disorder: false,
    other_conditions: "",
    general_notes: "",
  });
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [hasChanges, setHasChanges] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const autoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const loadMedicalHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await getMedicalHistory(patientId);

    if (result.error) {
      setError(result.error);
      setLoading(false);
      return;
    }

    if (result.history) {
      const historyData: MedicalHistoryForm = {
        blood_type: result.history.blood_type || "",
        allergies: result.history.allergies || [],
        current_medications: result.history.current_medications || "",
        past_illnesses: result.history.past_illnesses || "",
        previous_surgeries: result.history.previous_surgeries || "",
        smoking_status: result.history.smoking_status || "non_smoker",
        alcohol_use: result.history.alcohol_use || "none",
        is_pregnant: result.history.is_pregnant || false,
        has_diabetes: result.history.has_diabetes || false,
        has_hypertension: result.history.has_hypertension || false,
        has_heart_disease: result.history.has_heart_disease || false,
        has_bleeding_disorder: result.history.has_bleeding_disorder || false,
        other_conditions: result.history.other_conditions || "",
        general_notes: result.history.general_notes || "",
      };
      
      setForm(historyData);
      setInitialForm(historyData);
      setLastUpdated(result.history.updated_at);
      setHasChanges(false);
    }

    setLoading(false);
  }, [patientId]);

  const performSave = useCallback(
    async (showToast = false) => {
      try {
        const result = await saveMedicalHistory({
          patient_id: patientId,
          blood_type: form.blood_type,
          allergies: form.allergies,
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
          other_conditions: form.other_conditions,
          general_notes: form.general_notes,
        });

        if (result.error) {
          setError(result.error);
          setAutoSaveStatus("idle");
          if (showToast) toast.error(result.error);
          return;
        }

        setError(null);
        setInitialForm(form);
        setHasChanges(false);
        setLastUpdated(new Date().toISOString());
        setAutoSaveStatus("saved");

        if (showToast) {
          toast.success("Medical history saved successfully!");
        }

        // Reset saved status after 2 seconds
        setTimeout(() => {
          setAutoSaveStatus("idle");
          setSuccess(false);
        }, 2000);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to save medical history";
        setError(message);
        setAutoSaveStatus("idle");
        if (showToast) toast.error(message);
      }
    },
    [form, patientId]
  );

  useEffect(() => {
    loadMedicalHistory();
  }, [loadMedicalHistory]);

  // Auto-save with debounce
  useEffect(() => {
    if (!hasChanges) return;

    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }

    setAutoSaveStatus("saving");

    autoSaveTimeoutRef.current = setTimeout(async () => {
      await performSave(false);
    }, AUTO_SAVE_DELAY);

    return () => {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
      }
    };
  }, [hasChanges, form, performSave]);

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
    setSaving(true);
    await performSave(true);
    setSaving(false);
  };

  const handleReset = () => {
    setForm(initialForm);
    setHasChanges(false);
    setError(null);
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
      <div className="space-y-4 sm:space-y-5 md:space-y-6">
        <div className="h-40 bg-gray-100 rounded-lg animate-pulse" />
        <div className="h-40 bg-gray-100 rounded-lg animate-pulse" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="w-full bg-white">
      {/* Error Alert */}
      {error && (
        <div className="rounded-lg border-l-4 border-red-500 bg-red-50 p-3 sm:p-4 mb-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs sm:text-sm font-semibold text-red-700">Error</p>
              <p className="text-xs sm:text-sm text-red-600 mt-1">{error}</p>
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

      {/* Success Alert */}
      {success && (
        <div className="rounded-lg border-l-4 border-green-500 bg-green-50 p-3 sm:p-4 mb-4">
          <p className="text-xs sm:text-sm font-semibold text-green-700">✓ Changes saved successfully!</p>
        </div>
      )}

      {/* Form Container */}
      <div className="w-full">
        {/* Form Header */}
        <div className="bg-blue-100 px-3 sm:px-4 md:px-6 lg:px-8 py-3 sm:py-4 mb-4 sm:mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <h2 className="text-sm sm:text-base md:text-lg font-semibold text-blue-900">
              Medical History Information
            </h2>
            <div className="flex items-center gap-3 text-xs sm:text-sm">
              {/* Auto-save Status */}
              <div className="flex items-center gap-1">
                {autoSaveStatus === "saving" && (
                  <span className="flex items-center gap-1 text-yellow-600">
                    <span className="inline-block w-2 h-2 rounded-full bg-yellow-600 animate-pulse" />
                    Saving...
                  </span>
                )}
                {autoSaveStatus === "saved" && (
                  <span className="flex items-center gap-1 text-green-600">
                    <span className="text-lg">✓</span>
                    Saved
                  </span>
                )}
              </div>

              {/* Last Updated */}
              {lastUpdated && (
                <span className="text-gray-500">
                  Last updated: {formatDate(lastUpdated)}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-5 md:space-y-6">
          {/* Blood Type & Smoking Status */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
            <div>
              <label htmlFor="blood-type" className="block text-xs sm:text-sm font-medium text-gray-700 mb-2">
                Blood Type
              </label>
              <select
                id="blood-type"
                value={form.blood_type}
                onChange={(e) => handleChange("blood_type", e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs sm:text-sm text-black disabled:bg-gray-100 transition-colors"
                disabled={saving}
              >
                <option value="">Select blood type</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
              </select>
            </div>
            <div>
              <label htmlFor="smoking-status" className="block text-xs sm:text-sm font-medium text-gray-700 mb-2">
                Smoking Status
              </label>
              <select
                id="smoking-status"
                value={form.smoking_status}
                onChange={(e) => handleChange("smoking_status", e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs sm:text-sm text-black disabled:bg-gray-100 transition-colors"
                disabled={saving}
              >
                <option value="non_smoker">Non-smoker</option>
                <option value="former_smoker">Former smoker</option>
                <option value="occasional">Occasional</option>
                <option value="regular">Regular smoker</option>
                <option value="heavy">Heavy smoker</option>
              </select>
            </div>
          </div>

          {/* Alcohol Use */}
          <div>
            <label htmlFor="alcohol-use" className="block text-xs sm:text-sm font-medium text-gray-700 mb-2">
              Alcohol Use
            </label>
            <select
              id="alcohol-use"
              value={form.alcohol_use}
              onChange={(e) => handleChange("alcohol_use", e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs sm:text-sm text-black disabled:bg-gray-100 transition-colors"
              disabled={saving}
            >
              <option value="none">None</option>
              <option value="occasional">Occasional</option>
              <option value="moderate">Moderate</option>
              <option value="heavy">Heavy</option>
            </select>
          </div>

          {/* Health Conditions Section Header */}
          <div className="border-t border-gray-200 pt-6">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Health Conditions:</h3>
            <div className="space-y-2">
              {[
                { key: "has_diabetes", label: "Diabetes" },
                { key: "has_hypertension", label: "Hypertension (High Blood Pressure)" },
                { key: "has_heart_disease", label: "Heart Disease" },
                { key: "has_bleeding_disorder", label: "Bleeding Disorder" },
                { key: "is_pregnant", label: "Pregnant" },
              ].map(({ key, label }) => (
                <label key={key} className="flex items-center gap-3 p-1 cursor-pointer hover:bg-gray-50 rounded">
                  <input
                    type="checkbox"
                    checked={form[key as keyof MedicalHistoryForm] as boolean}
                    onChange={() => handleCheckboxChange(key as keyof MedicalHistoryForm)}
                    className="w-4 h-4 rounded border-gray-300 cursor-pointer"
                    disabled={saving}
                  />
                  <span className="text-xs sm:text-sm text-gray-700">{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Allergies Section Header */}
          <div className="border-t border-gray-200 pt-6">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Allergies:</h3>
            <div className="space-y-2 mb-4">
              {ALLERGY_OPTIONS.map((allergy) => (
                <label key={allergy} className="flex items-center gap-3 p-1 cursor-pointer hover:bg-gray-50 rounded">
                  <input
                    type="checkbox"
                    checked={form.allergies.includes(allergy)}
                    onChange={() => toggleAllergy(allergy)}
                    className="w-4 h-4 rounded border-gray-300 cursor-pointer"
                    disabled={saving}
                  />
                  <span className="text-xs sm:text-sm text-gray-700">{allergy}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Medical History Section Header */}
          <div className="border-t border-gray-200 pt-6">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Medical History:</h3>
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="current-medications" className="block text-xs sm:text-sm font-medium text-gray-700">
                    Current Medications
                  </label>
                  <span className="text-xs text-gray-500">
                    {form.current_medications.length}/{MAX_TEXT_LENGTH}
                  </span>
                </div>
                <textarea
                  id="current-medications"
                  value={form.current_medications}
                  onChange={(e) => handleChange("current_medications", e.target.value.slice(0, MAX_TEXT_LENGTH))}
                  placeholder="List all current medications, dosages, and frequency (e.g., Aspirin 100mg daily)"
                  rows={2}
                  maxLength={MAX_TEXT_LENGTH}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs sm:text-sm text-gray-900 disabled:bg-gray-100 transition-colors resize-none"
                  disabled={saving}
                  aria-label="Current medications"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="past-illnesses" className="block text-xs sm:text-sm font-medium text-gray-700">
                    Past Illnesses
                  </label>
                  <span className="text-xs text-gray-500">
                    {form.past_illnesses.length}/{MAX_TEXT_LENGTH}
                  </span>
                </div>
                <textarea
                  id="past-illnesses"
                  value={form.past_illnesses}
                  onChange={(e) => handleChange("past_illnesses", e.target.value.slice(0, MAX_TEXT_LENGTH))}
                  placeholder="List any past serious illnesses or conditions"
                  rows={2}
                  maxLength={MAX_TEXT_LENGTH}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs sm:text-sm text-gray-900 disabled:bg-gray-100 transition-colors resize-none"
                  disabled={saving}
                  aria-label="Past illnesses"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="previous-surgeries" className="block text-xs sm:text-sm font-medium text-gray-700">
                    Previous Surgeries
                  </label>
                  <span className="text-xs text-gray-500">
                    {form.previous_surgeries.length}/{MAX_TEXT_LENGTH}
                  </span>
                </div>
                <textarea
                  id="previous-surgeries"
                  value={form.previous_surgeries}
                  onChange={(e) => handleChange("previous_surgeries", e.target.value.slice(0, MAX_TEXT_LENGTH))}
                  placeholder="List any previous surgeries with dates if possible"
                  rows={2}
                  maxLength={MAX_TEXT_LENGTH}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs sm:text-sm text-gray-900 disabled:bg-gray-100 transition-colors resize-none"
                  disabled={saving}
                  aria-label="Previous surgeries"
                />
              </div>
            </div>
          </div>

          {/* Additional Information Section Header */}
          <div className="border-t border-gray-200 pt-6">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Additional Information:</h3>
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="other-conditions" className="block text-xs sm:text-sm font-medium text-gray-700">
                    Other Medical Conditions
                  </label>
                  <span className="text-xs text-gray-500">
                    {form.other_conditions.length}/{MAX_TEXT_LENGTH}
                  </span>
                </div>
                <textarea
                  id="other-conditions"
                  value={form.other_conditions}
                  onChange={(e) => handleChange("other_conditions", e.target.value.slice(0, MAX_TEXT_LENGTH))}
                  placeholder="Any other medical conditions not mentioned above"
                  rows={2}
                  maxLength={MAX_TEXT_LENGTH}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs sm:text-sm text-gray-900 disabled:bg-gray-100 transition-colors resize-none"
                  disabled={saving}
                  aria-label="Other medical conditions"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="general-notes" className="block text-xs sm:text-sm font-medium text-gray-700">
                    General Notes
                  </label>
                  <span className="text-xs text-gray-500">
                    {form.general_notes.length}/{MAX_TEXT_LENGTH}
                  </span>
                </div>
                <textarea
                  id="general-notes"
                  value={form.general_notes}
                  onChange={(e) => handleChange("general_notes", e.target.value.slice(0, MAX_TEXT_LENGTH))}
                  placeholder="Any other important health information your dentist should know"
                  rows={2}
                  maxLength={MAX_TEXT_LENGTH}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs sm:text-sm text-gray-900 disabled:bg-gray-100 transition-colors resize-none"
                  disabled={saving}
                  aria-label="General notes"
                />
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="border-t border-gray-200 pt-6 flex flex-col sm:flex-row gap-3">
            <button
              type="submit"
              disabled={saving || !hasChanges}
              className="flex-1 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition"
              aria-label={saving ? "Saving changes" : "Save medical history"}
            >
              {saving ? "Saving..." : "Save Medical History"}
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={saving || !hasChanges}
              className="flex-1 px-4 py-2.5 text-xs sm:text-sm font-semibold text-gray-700 bg-gray-200 rounded-lg hover:bg-gray-300 disabled:bg-gray-100 disabled:cursor-not-allowed transition"
              aria-label="Discard changes"
            >
              Discard
            </button>
          </div>

          {/* Changes Indicator */}
          {hasChanges && (
            <div className="rounded-lg bg-yellow-50 border border-yellow-200 p-3">
              <p className="text-xs sm:text-sm text-yellow-800">
                ⚠️ You have unsaved changes. They will be saved automatically in a few seconds.
              </p>
            </div>
          )}
        </div>
      </div>
    </form>
  );
}
