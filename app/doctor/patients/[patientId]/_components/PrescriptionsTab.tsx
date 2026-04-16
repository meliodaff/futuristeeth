"use client";

import { FaSort } from "react-icons/fa";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";

type PrescriptionItem = {
  prescriptionId: string;
  prescriptionDisplayId: string;
  medication: string;
  dosage: string;
  frequency: string;
  duration: string;
  quantity: string;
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
type SortDirection = "asc" | "desc";
type SortKey =
  | "prescriptionDisplayId"
  | "prescribedDate"
  | "medication"
  | "dosage"
  | "frequency"
  | "duration"
  | "quantity"
  | "status"
  | "instructions"
  | "notes";

type PrescriptionFormState = {
  medication: string;
  dosage: string;
  frequency: string;
  duration: string;
  quantity: string;
  instructions: string;
  notes: string;
  status: string;
};

const BLANK_FORM: PrescriptionFormState = {
  medication: "",
  dosage: "",
  frequency: "",
  duration: "",
  quantity: "",
  instructions: "",
  notes: "",
  status: "active",
};

const ROWS_PER_PAGE = 8;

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
  const [fieldErrors, setFieldErrors] = useState<{
    medication: boolean;
    dosage: boolean;
    frequency: boolean;
    duration: boolean;
    quantity: boolean;
    instructions: boolean;
  }>({
    medication: false,
    dosage: false,
    frequency: false,
    duration: false,
    quantity: false,
    instructions: false,
  });
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("prescribedDate");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [currentPage, setCurrentPage] = useState(1);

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
              item.duration,
              item.quantity,
              item.instructions,
              item.notes,
            ]
              .join(" ")
              .toLowerCase()
              .includes(search);

      return matchesStatus && matchesSearch;
    });
  }, [localPrescriptions, searchTerm, statusFilter]);

  const sortedPrescriptions = useMemo(() => {
    const next = [...filteredPrescriptions];

    next.sort((a, b) => {
      const normalize = (value: string) => value.trim().toLowerCase();

      if (sortKey === "prescribedDate") {
        const dateA = new Date(a.prescribedDate).getTime();
        const dateB = new Date(b.prescribedDate).getTime();
        const safeA = Number.isNaN(dateA) ? 0 : dateA;
        const safeB = Number.isNaN(dateB) ? 0 : dateB;
        return sortDirection === "asc" ? safeA - safeB : safeB - safeA;
      }

      if (sortKey === "quantity") {
        const qtyA = Number(a.quantity);
        const qtyB = Number(b.quantity);
        const safeA = Number.isNaN(qtyA) ? 0 : qtyA;
        const safeB = Number.isNaN(qtyB) ? 0 : qtyB;
        return sortDirection === "asc" ? safeA - safeB : safeB - safeA;
      }

      const valueA = normalize(a[sortKey]);
      const valueB = normalize(b[sortKey]);
      if (valueA === valueB) return 0;
      const compare = valueA > valueB ? 1 : -1;
      return sortDirection === "asc" ? compare : -compare;
    });

    return next;
  }, [filteredPrescriptions, sortDirection, sortKey]);

  const totalPages = Math.max(
    1,
    Math.ceil(sortedPrescriptions.length / ROWS_PER_PAGE),
  );

  const safeCurrentPage = Math.min(currentPage, totalPages);
  const safeStartIndex = (safeCurrentPage - 1) * ROWS_PER_PAGE;
  const safeEndIndex = safeStartIndex + ROWS_PER_PAGE;

  const paginatedPrescriptions = useMemo(() => {
    const start = (safeCurrentPage - 1) * ROWS_PER_PAGE;
    return sortedPrescriptions.slice(start, start + ROWS_PER_PAGE);
  }, [safeCurrentPage, sortedPrescriptions]);

  const handleSort = (column: SortKey) => {
    if (sortKey === column) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
      return;
    }

    setSortKey(column);
    setSortDirection("asc");
  };

  const handleFormChange = (
    field: keyof PrescriptionFormState,
    value: string,
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));

    if (
      (field === "medication" ||
        field === "dosage" ||
        field === "frequency" ||
        field === "duration" ||
        field === "quantity" ||
        field === "instructions") &&
      fieldErrors[field]
    ) {
      setFieldErrors((prev) => ({ ...prev, [field]: false }));
    }
  };

  const openAddModal = () => {
    setForm(BLANK_FORM);
    setFieldErrors({
      medication: false,
      dosage: false,
      frequency: false,
      duration: false,
      quantity: false,
      instructions: false,
    });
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
      const message = "Missing patient ID. Unable to save prescription.";
      setSaveError(message);
      toast.error(message);
      return;
    }

    const nextFieldErrors = {
      medication: !form.medication.trim(),
      dosage: !form.dosage.trim(),
      frequency: !form.frequency.trim(),
      duration: !form.duration.trim(),
      quantity: !form.quantity.trim(),
      instructions: !form.instructions.trim(),
    };

    if (
      nextFieldErrors.medication ||
      nextFieldErrors.dosage ||
      nextFieldErrors.frequency ||
      nextFieldErrors.duration ||
      nextFieldErrors.quantity ||
      nextFieldErrors.instructions
    ) {
      const message =
        "Medication, dosage, frequency, duration, quantity, and instructions are required.";
      setFieldErrors(nextFieldErrors);
      setSaveError(message);
      toast.error(message);
      return;
    }

    setFieldErrors({
      medication: false,
      dosage: false,
      frequency: false,
      duration: false,
      quantity: false,
      instructions: false,
    });

    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(null);

    const quantityAsNumber = Number(form.quantity.trim());
    if (!Number.isFinite(quantityAsNumber) || quantityAsNumber <= 0) {
      const message = "Quantity must be a valid number greater than zero.";
      setSaveError(message);
      setFieldErrors((prev) => ({ ...prev, quantity: true }));
      setIsSaving(false);
      toast.error(message);
      return;
    }

    let response: Response;

    try {
      response = await fetch("/api/doctor/prescriptions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          patientId,
          medicationName: form.medication.trim(),
          dosage: form.dosage.trim(),
          frequency: form.frequency.trim(),
          duration: form.duration.trim(),
          quantity: quantityAsNumber,
          instructions: form.instructions.trim(),
          notes: form.notes.trim() || null,
          status: form.status.trim() || "active",
        }),
      });
    } catch {
      const message = "Network error while saving prescription.";
      setSaveError(message);
      setIsSaving(false);
      toast.error(message);
      return;
    }

    const payload = (await response.json()) as {
      success?: boolean;
      error?: string;
      prescription?: {
        prescriptionId: string;
        prescriptionDisplayId?: string | null;
        medication: string;
        dosage: string | null;
        frequency: string | null;
        duration: string | null;
        quantity: number | null;
        instructions: string | null;
        status: string | null;
        prescribedDate: string;
      };
    };

    if (!response.ok || !payload.success || !payload.prescription) {
      const message = payload.error || "Failed to add prescription.";
      setSaveError(message);
      setIsSaving(false);
      toast.error(message);
      return;
    }

    const savedPrescription = payload.prescription;

    const nextItem: PrescriptionItem = {
      prescriptionId: savedPrescription.prescriptionId,
      prescriptionDisplayId: savedPrescription.prescriptionDisplayId || "-",
      medication: savedPrescription.medication,
      dosage: savedPrescription.dosage || "-",
      frequency: savedPrescription.frequency || "-",
      duration: savedPrescription.duration || "-",
      quantity:
        savedPrescription.quantity === null
          ? "-"
          : String(savedPrescription.quantity),
      instructions: savedPrescription.instructions || "-",
      notes: form.notes.trim() || "-",
      status: savedPrescription.status || "Active",
      prescribedDate: savedPrescription.prescribedDate,
    };

    setLocalPrescriptions((prev) => [nextItem, ...prev]);
    setCurrentPage(1);
    setSaveSuccess("Prescription added.");
    toast.success("Prescription added.");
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
          className="inline-flex items-center rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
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
          placeholder="Search medication, dosage, frequency, duration, quantity, notes"
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setCurrentPage(1);
          }}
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
                onClick={() => {
                  setStatusFilter(item.key);
                  setCurrentPage(1);
                }}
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
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <button
                    type="button"
                    onClick={() => handleSort("prescriptionDisplayId")}
                    className="inline-flex items-center gap-1 hover:text-slate-700"
                  >
                    Prescription
                    <FaSort
                      className={`h-3 w-3 ${sortKey === "prescriptionDisplayId" ? "text-slate-700" : "text-slate-400"}`}
                    />
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <button
                    type="button"
                    onClick={() => handleSort("prescribedDate")}
                    className="inline-flex items-center gap-1 hover:text-slate-700"
                  >
                    Date
                    <FaSort
                      className={`h-3 w-3 ${sortKey === "prescribedDate" ? "text-slate-700" : "text-slate-400"}`}
                    />
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <button
                    type="button"
                    onClick={() => handleSort("medication")}
                    className="inline-flex items-center gap-1 hover:text-slate-700"
                  >
                    Medication
                    <FaSort
                      className={`h-3 w-3 ${sortKey === "medication" ? "text-slate-700" : "text-slate-400"}`}
                    />
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <button
                    type="button"
                    onClick={() => handleSort("dosage")}
                    className="inline-flex items-center gap-1 hover:text-slate-700"
                  >
                    Dosage
                    <FaSort
                      className={`h-3 w-3 ${sortKey === "dosage" ? "text-slate-700" : "text-slate-400"}`}
                    />
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <button
                    type="button"
                    onClick={() => handleSort("frequency")}
                    className="inline-flex items-center gap-1 hover:text-slate-700"
                  >
                    Frequency
                    <FaSort
                      className={`h-3 w-3 ${sortKey === "frequency" ? "text-slate-700" : "text-slate-400"}`}
                    />
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <button
                    type="button"
                    onClick={() => handleSort("duration")}
                    className="inline-flex items-center gap-1 hover:text-slate-700"
                  >
                    Duration
                    <FaSort
                      className={`h-3 w-3 ${sortKey === "duration" ? "text-slate-700" : "text-slate-400"}`}
                    />
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <button
                    type="button"
                    onClick={() => handleSort("quantity")}
                    className="inline-flex items-center gap-1 hover:text-slate-700"
                  >
                    Quantity
                    <FaSort
                      className={`h-3 w-3 ${sortKey === "quantity" ? "text-slate-700" : "text-slate-400"}`}
                    />
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <button
                    type="button"
                    onClick={() => handleSort("status")}
                    className="inline-flex items-center gap-1 hover:text-slate-700"
                  >
                    Status
                    <FaSort
                      className={`h-3 w-3 ${sortKey === "status" ? "text-slate-700" : "text-slate-400"}`}
                    />
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <button
                    type="button"
                    onClick={() => handleSort("instructions")}
                    className="inline-flex items-center gap-1 hover:text-slate-700"
                  >
                    Instructions
                    <FaSort
                      className={`h-3 w-3 ${sortKey === "instructions" ? "text-slate-700" : "text-slate-400"}`}
                    />
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <button
                    type="button"
                    onClick={() => handleSort("notes")}
                    className="inline-flex items-center gap-1 hover:text-slate-700"
                  >
                    Notes
                    <FaSort
                      className={`h-3 w-3 ${sortKey === "notes" ? "text-slate-700" : "text-slate-400"}`}
                    />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {paginatedPrescriptions.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-4 py-8 text-center text-sm text-slate-600"
                  >
                    No prescriptions match your current filter.
                  </td>
                </tr>
              ) : (
                paginatedPrescriptions.map((item) => (
                  <tr
                    key={
                      item.prescriptionId ||
                      `${item.medication}-${item.prescribedDate}`
                    }
                    className="border-b border-slate-100 last:border-b-0"
                  >
                    <td className="px-4 py-3 text-center text-sm font-semibold text-slate-700">
                      {item.prescriptionDisplayId || "-"}
                    </td>
                    <td className="px-4 py-3 text-center text-sm text-slate-800">
                      {formatDate(item.prescribedDate)}
                    </td>
                    <td className="px-4 py-3 text-center text-sm text-slate-800">
                      {item.medication}
                    </td>
                    <td className="px-4 py-3 text-center text-sm text-slate-800">
                      {item.dosage}
                    </td>
                    <td className="px-4 py-3 text-center text-sm text-slate-800">
                      {item.frequency}
                    </td>
                    <td className="px-4 py-3 text-center text-sm text-slate-800">
                      {item.duration}
                    </td>
                    <td className="px-4 py-3 text-center text-sm text-slate-800">
                      {item.quantity}
                    </td>
                    <td className="px-4 py-3 text-center text-sm">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${statusBadgeClass(item.status)}`}
                      >
                        {item.status || "-"}
                      </span>
                    </td>
                    <td
                      className="px-4 py-3 text-center text-sm text-slate-700 max-w-65 truncate"
                      title={item.instructions}
                    >
                      {item.instructions || "-"}
                    </td>
                    <td
                      className="px-4 py-3 text-center text-sm text-slate-700 max-w-65 truncate"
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

      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
        <div className="text-xs text-slate-600">
          {sortedPrescriptions.length === 0
            ? "Showing 0 of 0"
            : `Showing ${safeStartIndex + 1}-${Math.min(safeEndIndex, sortedPrescriptions.length)} of ${sortedPrescriptions.length}`}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setCurrentPage(1)}
            disabled={safeCurrentPage === 1}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            First
          </button>
          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={safeCurrentPage === 1}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Previous
          </button>
          <div className="flex items-center gap-1">
            <span className="text-xs text-slate-600">
              Page {safeCurrentPage} of {totalPages}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={safeCurrentPage === totalPages}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Next
          </button>
          <button
            type="button"
            onClick={() => setCurrentPage(totalPages)}
            disabled={safeCurrentPage === totalPages}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Last
          </button>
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
                    className={`w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${
                      fieldErrors.medication
                        ? "border-red-400 focus:border-red-500"
                        : "border-slate-300 focus:border-slate-500"
                    }`}
                    placeholder="Medication name"
                  />
                  {fieldErrors.medication ? (
                    <p className="mt-1 text-xs text-red-600">
                      Medication is required.
                    </p>
                  ) : null}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Dosage
                  </label>
                  <input
                    type="text"
                    value={form.dosage}
                    onChange={(e) => handleFormChange("dosage", e.target.value)}
                    className={`w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${
                      fieldErrors.dosage
                        ? "border-red-400 focus:border-red-500"
                        : "border-slate-300 focus:border-slate-500"
                    }`}
                    placeholder="e.g. 500mg"
                  />
                  {fieldErrors.dosage ? (
                    <p className="mt-1 text-xs text-red-600">
                      Dosage is required.
                    </p>
                  ) : null}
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
                    className={`w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${
                      fieldErrors.frequency
                        ? "border-red-400 focus:border-red-500"
                        : "border-slate-300 focus:border-slate-500"
                    }`}
                    placeholder="e.g. Twice daily"
                  />
                  {fieldErrors.frequency ? (
                    <p className="mt-1 text-xs text-red-600">
                      Frequency is required.
                    </p>
                  ) : null}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Duration
                  </label>
                  <input
                    type="text"
                    value={form.duration}
                    onChange={(e) =>
                      handleFormChange("duration", e.target.value)
                    }
                    className={`w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${
                      fieldErrors.duration
                        ? "border-red-400 focus:border-red-500"
                        : "border-slate-300 focus:border-slate-500"
                    }`}
                    placeholder="e.g. 7 days"
                  />
                  {fieldErrors.duration ? (
                    <p className="mt-1 text-xs text-red-600">
                      Duration is required.
                    </p>
                  ) : null}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Quantity
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={form.quantity}
                    onChange={(e) =>
                      handleFormChange("quantity", e.target.value)
                    }
                    className={`w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${
                      fieldErrors.quantity
                        ? "border-red-400 focus:border-red-500"
                        : "border-slate-300 focus:border-slate-500"
                    }`}
                    placeholder="e.g. 14"
                  />
                  {fieldErrors.quantity ? (
                    <p className="mt-1 text-xs text-red-600">
                      Quantity is required.
                    </p>
                  ) : null}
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
                    Instructions
                  </label>
                  <textarea
                    rows={3}
                    value={form.instructions}
                    onChange={(e) =>
                      handleFormChange("instructions", e.target.value)
                    }
                    className={`w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${
                      fieldErrors.instructions
                        ? "border-red-400 focus:border-red-500"
                        : "border-slate-300 focus:border-slate-500"
                    }`}
                    placeholder="How to take this medication"
                  />
                  {fieldErrors.instructions ? (
                    <p className="mt-1 text-xs text-red-600">
                      Instructions are required.
                    </p>
                  ) : null}
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Notes (optional)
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
