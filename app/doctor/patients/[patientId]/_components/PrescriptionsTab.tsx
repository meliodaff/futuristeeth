"use client";

import { useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";

type PrescriptionItem = {
  prescriptionId: string;
  medication: string;
  dosage: string;
  frequency: string;
  instructions: string;
  notes: string;
  status: string;
  prescribedDate: string;
};

type PrescriptionsTabProps = {
  patientId: string;
  prescriptions: PrescriptionItem[];
};

type PrescriptionStatusFilter = "all" | "active" | "completed" | "cancelled";

type PrescriptionFormState = {
  medication: string;
  dosage: string;
  frequency: string;
  instructions: string;
  notes: string;
  status: string;
  prescribedAt: string;
};

const BLANK_FORM: PrescriptionFormState = {
  medication: "",
  dosage: "",
  frequency: "",
  instructions: "",
  notes: "",
  status: "active",
  prescribedAt: new Date().toISOString().slice(0, 10),
};

const formatDate = (value: string) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
};

const statusBadgeClass = (status: string) => {
  const lowered = status.toLowerCase();

  if (lowered.includes("active")) {
    return "bg-blue-50 text-blue-700 border-blue-200";
  }
  if (lowered.includes("completed")) {
    return "bg-green-50 text-green-700 border-green-200";
  }
  if (lowered.includes("cancel")) {
    return "bg-red-50 text-red-700 border-red-200";
  }

  return "bg-slate-100 text-slate-700 border-slate-200";
};

export default function PrescriptionsTab({
  patientId,
  prescriptions,
}: PrescriptionsTabProps) {
  const [localPrescriptions, setLocalPrescriptions] =
    useState<PrescriptionItem[]>(prescriptions);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<PrescriptionStatusFilter>("all");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [form, setForm] = useState<PrescriptionFormState>(BLANK_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const total = localPrescriptions.length;
  const active = localPrescriptions.filter((item) =>
    item.status.toLowerCase().includes("active"),
  ).length;
  const completed = localPrescriptions.filter((item) =>
    item.status.toLowerCase().includes("completed"),
  ).length;

  const filteredPrescriptions = useMemo(() => {
    return localPrescriptions.filter((item) => {
      const matchesStatus =
        statusFilter === "all"
          ? true
          : item.status.toLowerCase().includes(statusFilter);

      const search = searchTerm.trim().toLowerCase();
      const matchesSearch =
        search.length === 0
          ? true
          : [
              item.medication,
              item.dosage,
              item.frequency,
              item.instructions,
              item.notes,
            ]
              .join(" ")
              .toLowerCase()
              .includes(search);

      return matchesStatus && matchesSearch;
    });
  }, [localPrescriptions, searchTerm, statusFilter]);

  const handleFormChange = (
    field: keyof PrescriptionFormState,
    value: string,
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const openAddModal = () => {
    setForm(BLANK_FORM);
    setSaveError(null);
    setSaveSuccess(null);
    setIsAddOpen(true);
  };

  const closeAddModal = () => {
    if (isSaving) return;
    setIsAddOpen(false);
  };

  const savePrescription = async () => {
    if (!patientId) {
      setSaveError("Missing patient ID. Unable to save prescription.");
      return;
    }

    if (!form.medication.trim()) {
      setSaveError("Medication is required.");
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(null);

    const prescribedAtIso = form.prescribedAt
      ? new Date(`${form.prescribedAt}T00:00:00`).toISOString()
      : new Date().toISOString();

    const basePayload = {
      patient_id: patientId,
      frequency: form.frequency.trim() || null,
      instructions: form.instructions.trim() || null,
      notes: form.notes.trim() || null,
      status: form.status.trim() || "active",
      prescribed_at: prescribedAtIso,
    };

    let savedId = "";
    let saveErrorText: string | null = null;

    const primaryInsert = await supabase
      .from("prescriptions")
      .insert({
        ...basePayload,
        medication_name: form.medication.trim(),
        dosage: form.dosage.trim() || null,
      })
      .select("prescription_id,id")
      .maybeSingle();

    if (primaryInsert.error?.code === "42703") {
      const fallbackInsert = await supabase
        .from("prescriptions")
        .insert({
          ...basePayload,
          medicine: form.medication.trim(),
          dose: form.dosage.trim() || null,
        })
        .select("prescription_id,id")
        .maybeSingle();

      if (fallbackInsert.error) {
        saveErrorText = fallbackInsert.error.message;
      } else {
        savedId = String(
          fallbackInsert.data?.prescription_id || fallbackInsert.data?.id || "",
        );
      }
    } else if (primaryInsert.error) {
      saveErrorText = primaryInsert.error.message;
    } else {
      savedId = String(
        primaryInsert.data?.prescription_id || primaryInsert.data?.id || "",
      );
    }

    if (saveErrorText) {
      setSaveError(saveErrorText);
      setIsSaving(false);
      return;
    }

    const nextItem: PrescriptionItem = {
      prescriptionId: savedId,
      medication: form.medication.trim(),
      dosage: form.dosage.trim() || "-",
      frequency: form.frequency.trim() || "-",
      instructions: form.instructions.trim() || "-",
      notes: form.notes.trim() || "-",
      status: form.status.trim() || "Active",
      prescribedDate: prescribedAtIso,
    };

    setLocalPrescriptions((prev) => [nextItem, ...prev]);
    setSaveSuccess("Prescription added.");
    setIsSaving(false);

    window.setTimeout(() => {
      setIsAddOpen(false);
      setSaveSuccess(null);
    }, 700);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">Prescriptions</h2>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
        >
          Add New Prescription
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{total}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Active
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{active}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Completed
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">
            {completed}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input
          type="text"
          placeholder="Search medication, dosage, frequency, notes"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
        />
        <div className="flex gap-2 overflow-x-auto">
          {(
            [
              { key: "all", label: "All" },
              { key: "active", label: "Active" },
              { key: "completed", label: "Completed" },
              { key: "cancelled", label: "Cancelled" },
            ] as Array<{ key: PrescriptionStatusFilter; label: string }>
          ).map((item) => {
            const isActive = statusFilter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setStatusFilter(item.key)}
                className={`whitespace-nowrap rounded-md border px-3 py-2 text-sm transition-colors ${
                  isActive
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-220">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Date
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Medication
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Dosage
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Frequency
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Status
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Instructions
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Notes
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredPrescriptions.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-sm text-slate-600"
                  >
                    No prescriptions match your current filter.
                  </td>
                </tr>
              ) : (
                filteredPrescriptions.map((item) => (
                  <tr
                    key={
                      item.prescriptionId ||
                      `${item.medication}-${item.prescribedDate}`
                    }
                    className="border-b border-slate-100 last:border-b-0"
                  >
                    <td className="px-4 py-3 text-sm text-slate-800">
                      {formatDate(item.prescribedDate)}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-800">
                      {item.medication}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-800">
                      {item.dosage}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-800">
                      {item.frequency}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${statusBadgeClass(item.status)}`}
                      >
                        {item.status || "-"}
                      </span>
                    </td>
                    <td
                      className="px-4 py-3 text-sm text-slate-700 max-w-65 truncate"
                      title={item.instructions}
                    >
                      {item.instructions || "-"}
                    </td>
                    <td
                      className="px-4 py-3 text-sm text-slate-700 max-w-65 truncate"
                      title={item.notes}
                    >
                      {item.notes || "-"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-3xl rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-5">
              <h3 className="text-base sm:text-lg font-semibold text-slate-900">
                Add New Prescription
              </h3>
              <button
                type="button"
                onClick={closeAddModal}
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
                    Medication
                  </label>
                  <input
                    type="text"
                    value={form.medication}
                    onChange={(e) =>
                      handleFormChange("medication", e.target.value)
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                    placeholder="Medication name"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Dosage
                  </label>
                  <input
                    type="text"
                    value={form.dosage}
                    onChange={(e) => handleFormChange("dosage", e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                    placeholder="e.g. 500mg"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Frequency
                  </label>
                  <input
                    type="text"
                    value={form.frequency}
                    onChange={(e) =>
                      handleFormChange("frequency", e.target.value)
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                    placeholder="e.g. Twice daily"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => handleFormChange("status", e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                  >
                    <option value="active">Active</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Prescribed Date
                  </label>
                  <input
                    type="date"
                    value={form.prescribedAt}
                    onChange={(e) =>
                      handleFormChange("prescribedAt", e.target.value)
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Instructions
                  </label>
                  <textarea
                    rows={3}
                    value={form.instructions}
                    onChange={(e) =>
                      handleFormChange("instructions", e.target.value)
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                    placeholder="How to take this medication"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Notes
                  </label>
                  <textarea
                    rows={3}
                    value={form.notes}
                    onChange={(e) => handleFormChange("notes", e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                    placeholder="Additional notes"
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
                onClick={closeAddModal}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
                disabled={isSaving}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={savePrescription}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-sm text-white hover:bg-slate-800 disabled:opacity-60"
                disabled={isSaving}
              >
                {isSaving ? "Saving..." : "Save Prescription"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
