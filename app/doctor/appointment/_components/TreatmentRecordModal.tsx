"use client";

import { useState } from "react";

type TreatmentRecordModalProps = {
  appointment: {
    appointment_id: string;
    patient_id: string;
    doctor_id: string;
    patient: string;
  };
  onClose: () => void;
  onSuccess: () => void;
};

const TOOTH_CODES = [
  "11",
  "12",
  "13",
  "14",
  "15",
  "16",
  "17",
  "18",
  "21",
  "22",
  "23",
  "24",
  "25",
  "26",
  "27",
  "28",
  "31",
  "32",
  "33",
  "34",
  "35",
  "36",
  "37",
  "38",
  "41",
  "42",
  "43",
  "44",
  "45",
  "46",
  "47",
  "48",
];

const PROCEDURE_OPTIONS = [
  "checkup",
  "cleaning",
  "filling",
  "extraction",
  "crown",
  "root_canal",
  "orthodontics",
  "dentures",
  "whitening",
  "implant",
  "veneer",
  "scaling",
  "polishing",
  "other",
];

export default function TreatmentRecordModal({
  appointment,
  onClose,
  onSuccess,
}: TreatmentRecordModalProps) {
  const [form, setForm] = useState({
    treatment_name: "",
    description: "",
    tooth_codes: [] as string[],
    cost: "",
    duration_minutes: "",
    notes: "",
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleProcedureChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setForm((prev) => ({ ...prev, treatment_name: e.target.value }));
  };

  const handleToothToggle = (code: string) => {
    setForm((prev) => ({
      ...prev,
      tooth_codes: prev.tooth_codes.includes(code)
        ? prev.tooth_codes.filter((c) => c !== code)
        : [...prev.tooth_codes, code],
    }));
  };

  const handleFormChange = (
    field: keyof typeof form,
    value: string | string[],
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    if (!form.treatment_name.trim()) {
      setError("Procedure/Treatment name is required");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const response = await fetch("/api/treatments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appointment_id: appointment.appointment_id,
          patient_id: appointment.patient_id,
          doctor_id: appointment.doctor_id,
          treatment_name: form.treatment_name,
          description: form.description || null,
          tooth_codes: form.tooth_codes.length > 0 ? form.tooth_codes : null,
          cost: form.cost ? parseFloat(form.cost) : null,
          duration_minutes: form.duration_minutes
            ? parseInt(form.duration_minutes)
            : null,
          notes: form.notes || null,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to record treatment");
      }

      setSuccess(true);
      setSaving(false);

      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
      setSaving(false);
    }
  };

  const inputCls =
    "w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg " +
    "placeholder:text-slate-400 focus:outline-none focus:border-slate-500 focus:ring-1 focus:ring-slate-500";

  const selectCls =
    "w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg " +
    "focus:outline-none focus:border-slate-500 focus:ring-1 focus:ring-slate-500";

  const labelCls =
    "block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1.5";

  return (
    <div
      className="fixed inset-0 bg-black/30 backdrop-blur-[2px] flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Header ── */}
        <div className="sticky top-0 px-6 py-5 bg-gradient-to-r from-blue-600 to-blue-700 border-b border-blue-800">
          <h3 className="text-lg font-bold text-white tracking-wide">
            Record Treatment
          </h3>
          <p className="text-blue-100 text-sm mt-0.5 font-medium">
            {appointment.patient}
          </p>
        </div>

        {/* ── Body ── */}
        <div className="px-6 py-6 space-y-6">
          {/* Error Alert */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* Success Alert */}
          {success && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-sm text-green-700">
              Treatment recorded successfully!
            </div>
          )}

          {/* Procedure/Treatment Name */}
          <div>
            <label className={labelCls}>Procedure / Treatment *</label>
            <select
              value={form.treatment_name}
              onChange={handleProcedureChange}
              className={selectCls}
              disabled={saving}
            >
              <option value="">Select a procedure...</option>
              {PROCEDURE_OPTIONS.map((proc) => (
                <option key={proc} value={proc}>
                  {proc
                    .split("_")
                    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
                    .join(" ")}
                </option>
              ))}
            </select>
          </div>

          {/* Description */}
          <div>
            <label className={labelCls}>Description</label>
            <textarea
              value={form.description}
              onChange={(e) => handleFormChange("description", e.target.value)}
              placeholder="Add treatment details..."
              rows={3}
              className={`${inputCls} resize-none`}
              disabled={saving}
            />
          </div>

          {/* Tooth Codes Selection */}
          <div>
            <label className={labelCls}>Teeth Treated</label>
            <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
                {TOOTH_CODES.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => handleToothToggle(code)}
                    disabled={saving}
                    className={`px-2 py-2 rounded text-xs font-semibold transition-colors ${
                      form.tooth_codes.includes(code)
                        ? "bg-blue-600 text-white border-blue-700"
                        : "bg-white text-slate-700 border border-slate-300 hover:bg-slate-100"
                    } ${saving ? "opacity-50 cursor-not-allowed" : ""}`}
                  >
                    {code}
                  </button>
                ))}
              </div>
              {form.tooth_codes.length > 0 && (
                <p className="text-xs text-slate-600 mt-3">
                  Selected: {form.tooth_codes.join(", ")}
                </p>
              )}
            </div>
          </div>

          {/* Cost */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Cost (PHP)</label>
              <input
                type="number"
                value={form.cost}
                onChange={(e) => handleFormChange("cost", e.target.value)}
                placeholder="0.00"
                step="0.01"
                min="0"
                className={inputCls}
                disabled={saving}
              />
            </div>

            <div>
              <label className={labelCls}>Duration (minutes)</label>
              <input
                type="number"
                value={form.duration_minutes}
                onChange={(e) =>
                  handleFormChange("duration_minutes", e.target.value)
                }
                placeholder="e.g., 30"
                min="0"
                className={inputCls}
                disabled={saving}
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className={labelCls}>Notes</label>
            <textarea
              value={form.notes}
              onChange={(e) => handleFormChange("notes", e.target.value)}
              placeholder="Any additional notes..."
              rows={2}
              className={`${inputCls} resize-none`}
              disabled={saving}
            />
          </div>
        </div>

        {/* ── Footer ── */}
        <div className="sticky bottom-0 px-6 py-4 bg-slate-50 border-t border-slate-200 flex gap-3 justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !form.treatment_name.trim()}
            className="px-6 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors active:scale-[0.98]"
          >
            {saving ? "Saving..." : "Record Treatment"}
          </button>
        </div>
      </div>
    </div>
  );
}
