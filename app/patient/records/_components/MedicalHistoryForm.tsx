"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { saveMedicalHistory, getMedicalHistory } from "@/app/actions/medical-history";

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
  other_conditions: string;
  general_notes: string;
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

interface Props {
  patientId: string;
}

export default function MedicalHistoryForm({ patientId }: Props) {
  const [form, setForm] = useState<MedicalHistoryForm>({
    blood_type: "",
    allergies: [],
    allergy_notes: "",
    current_medications: "",
    past_illnesses: "",
    previous_surgeries: "",
    smoking_status: "never",
    alcohol_use: "never",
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

  useEffect(() => {
    loadMedicalHistory();
  }, [patientId]);

  const loadMedicalHistory = async () => {
    setLoading(true);
    const result = await getMedicalHistory(patientId);

    if (result.error) {
      setError(result.error);
      setLoading(false);
      return;
    }

    if (result.history) {
      setForm({
        blood_type: result.history.blood_type || "",
        allergies: result.history.allergies || [],
        allergy_notes: result.history.allergy_notes || "",
        current_medications: result.history.current_medications || "",
        past_illnesses: result.history.past_illnesses || "",
        previous_surgeries: result.history.previous_surgeries || "",
        smoking_status: result.history.smoking_status || "never",
        alcohol_use: result.history.alcohol_use || "never",
        is_pregnant: result.history.is_pregnant || false,
        has_diabetes: result.history.has_diabetes || false,
        has_hypertension: result.history.has_hypertension || false,
        has_heart_disease: result.history.has_heart_disease || false,
        has_bleeding_disorder: result.history.has_bleeding_disorder || false,
        other_conditions: result.history.other_conditions || "",
        general_notes: result.history.general_notes || "",
      });
    }

    setLoading(false);
  };

  const toggleAllergy = (allergy: string) => {
    setForm((prev) => ({
      ...prev,
      allergies: prev.allergies.includes(allergy)
        ? prev.allergies.filter((a) => a !== allergy)
        : [...prev.allergies, allergy],
    }));
  };

  const handleChange = (field: keyof MedicalHistoryForm, value: any) => {
    setForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleCheckboxChange = (field: keyof MedicalHistoryForm) => {
    setForm((prev) => ({
      ...prev,
      [field]: !prev[field],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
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
        other_conditions: form.other_conditions,
        general_notes: form.general_notes,
      });

      if (result.error) {
        setError(result.error);
        toast.error(result.error);
      } else {
        toast.success("Medical history saved successfully!");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to save medical history";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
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
      {error && (
        <div className="rounded-lg border-l-4 border-red-500 bg-red-50 p-3 sm:p-4">
          <p className="text-xs sm:text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* Form Container */}
      <div className="w-full">
        {/* Form Header */}
        <div className="bg-blue-100 px-3 sm:px-4 md:px-6 lg:px-8 py-3 sm:py-4 mb-4 sm:mb-6">
          <h2 className="text-sm sm:text-base md:text-lg font-semibold text-blue-900">Medical History Information</h2>
        </div>

        <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-5 md:space-y-6">
          {/* Blood Type & Smoking Status */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
            <div>
              <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-2">
                Blood Type
              </label>
              <select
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
              <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-2">
                Smoking Status
              </label>
              <select
                value={form.smoking_status}
                onChange={(e) => handleChange("smoking_status", e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs sm:text-sm text-black disabled:bg-gray-100 transition-colors"
                disabled={saving}
              >
                <option value="never">Never smoked</option>
                <option value="former">Former smoker</option>
                <option value="current">Current smoker</option>
              </select>
            </div>
          </div>

          {/* Alcohol Use */}
          <div>
            <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-2">
              Alcohol Use
            </label>
            <select
              value={form.alcohol_use}
              onChange={(e) => handleChange("alcohol_use", e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs sm:text-sm text-black disabled:bg-gray-100 transition-colors"
              disabled={saving}
            >
              <option value="never">Never</option>
              <option value="occasional">Occasionally</option>
              <option value="regular">Regularly</option>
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
                <label key={key} className="flex items-center gap-3 p-1">
                  <input
                    type="checkbox"
                    checked={form[key as keyof MedicalHistoryForm] as boolean}
                    onChange={() => handleCheckboxChange(key as keyof MedicalHistoryForm)}
                    className="w-4 h-4 rounded border-gray-300 cursor-pointer"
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
                <label key={allergy} className="flex items-center gap-3 p-1">
                  <input
                    type="checkbox"
                    checked={form.allergies.includes(allergy)}
                    onChange={() => toggleAllergy(allergy)}
                    className="w-4 h-4 rounded border-gray-300 cursor-pointer"
                  />
                  <span className="text-xs sm:text-sm text-gray-700">{allergy}</span>
                </label>
              ))}
            </div>
            <textarea
              value={form.allergy_notes}
              onChange={(e) => handleChange("allergy_notes", e.target.value)}
              placeholder="Describe any allergies in detail, reactions, severity, etc."
              rows={2}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs sm:text-sm disabled:bg-gray-100 transition-colors resize-none"
              disabled={saving}
            />
          </div>

          {/* Medical History Section Header */}
          <div className="border-t border-gray-200 pt-6">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Medical History:</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-2">
                  Current Medications
                </label>
                <textarea
                  value={form.current_medications}
                  onChange={(e) => handleChange("current_medications", e.target.value)}
                  placeholder="List all current medications, dosages, and frequency (e.g., Aspirin 100mg daily)"
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs sm:text-sm disabled:bg-gray-100 transition-colors resize-none"
                  disabled={saving}
                />
              </div>
              <div>
                <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-2">
                  Past Illnesses
                </label>
                <textarea
                  value={form.past_illnesses}
                  onChange={(e) => handleChange("past_illnesses", e.target.value)}
                  placeholder="List any past serious illnesses or conditions"
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs sm:text-sm disabled:bg-gray-100 transition-colors resize-none"
                  disabled={saving}
                />
              </div>
              <div>
                <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-2">
                  Previous Surgeries
                </label>
                <textarea
                  value={form.previous_surgeries}
                  onChange={(e) => handleChange("previous_surgeries", e.target.value)}
                  placeholder="List any previous surgeries with dates if possible"
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs sm:text-sm disabled:bg-gray-100 transition-colors resize-none"
                  disabled={saving}
                />
              </div>
            </div>
          </div>

          {/* Additional Information Section Header */}
          <div className="border-t border-gray-200 pt-6">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Additional Information:</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-2">
                  Other Medical Conditions
                </label>
                <textarea
                  value={form.other_conditions}
                  onChange={(e) => handleChange("other_conditions", e.target.value)}
                  placeholder="Any other medical conditions not mentioned above"
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs sm:text-sm disabled:bg-gray-100 transition-colors resize-none"
                  disabled={saving}
                />
              </div>
              <div>
                <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-2">
                  General Notes
                </label>
                <textarea
                  value={form.general_notes}
                  onChange={(e) => handleChange("general_notes", e.target.value)}
                  placeholder="Any other important health information your dentist should know"
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs sm:text-sm disabled:bg-gray-100 transition-colors resize-none"
                  disabled={saving}
                />
              </div>
            </div>
          </div>

          {/* Save Button */}
          <div className="border-t border-gray-200 pt-6">
            <button
              type="submit"
              disabled={saving}
              className="w-full px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-gray-900 rounded-lg hover:bg-gray-800 disabled:bg-gray-400 disabled:cursor-not-allowed transition"
            >
              {saving ? "Saving..." : "Save Medical History"}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
