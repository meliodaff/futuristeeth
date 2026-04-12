"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { saveMedicalHistory as saveMedicalHistoryAction } from "@/app/actions/medicalHistory";
import { supabase } from "@/lib/supabase/client";
import TreatmentRecordModal from "@/app/doctor/appointment/_components/TreatmentRecordModal";

type MedicalHistoryTabProps = {
  patientId: string;
  patientName: string;
  initialDoctorId?: string;
  bloodType: string;
  allergies: string;
  medications: string;
  medicalConditions: string;
  smokingStatus: string;
  alcoholUse: string;
  medicalNotes: string;
  pastIllnesses: string;
  previousSurgeries: string;
  isPregnant: boolean;
  hasDiabetes: boolean;
  hasHypertension: boolean;
  hasHeartDisease: boolean;
  hasBleedingDisorder: boolean;
  medicalHistoryUpdatedAt: string;
  treatments: Array<{
    displayId: string;
    treatmentId: string;
    treatmentDate: string;
    appointmentId: string;
    teethTreated: string;
    procedure: string;
    doctor: string;
    cost: number;
    notes: string;
    clinicalNote: string;
  }>;
};

type MedicalFormState = {
  bloodType: string;
  allergies: string;
  medications: string;
  medicalConditions: string;
  smokingStatus: string;
  alcoholUse: string;
  medicalNotes: string;
  pastIllnesses: string;
  previousSurgeries: string;
  isPregnant: boolean;
  hasDiabetes: boolean;
  hasHypertension: boolean;
  hasHeartDisease: boolean;
  hasBleedingDisorder: boolean;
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
      className={`rounded-lg border border-slate-200 bg-white p-4 ${longText ? "sm:col-span-2 lg:col-span-3" : ""}`}
    >
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
        {label}
      </p>
      <p
        className={`mt-1 text-sm font-medium whitespace-pre-wrap ${!value || value === "-" ? "text-slate-400" : "text-slate-900"}`}
      >
        {value || "-"}
      </p>
    </div>
  );
}

function BooleanBadge({ label, value }: { label: string; value: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3">
      <span className="text-sm text-slate-700">{label}</span>
      <span
        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${value ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-500"}`}
      >
        {value ? "Yes" : "No"}
      </span>
    </div>
  );
}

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
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
};

const toNullable = (value: string) => {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
};

const hasText = (value?: string | null) => {
  const n = String(value || "")
    .trim()
    .toLowerCase();
  return n !== "" && n !== "-" && n !== "n/a" && n !== "na" && n !== "none";
};

export default function MedicalHistoryTab({
  patientId,
  patientName,
  initialDoctorId = "",
  bloodType,
  allergies,
  medications,
  medicalConditions,
  smokingStatus,
  alcoholUse,
  medicalNotes,
  pastIllnesses,
  previousSurgeries,
  isPregnant,
  hasDiabetes,
  hasHypertension,
  hasHeartDisease,
  hasBleedingDisorder,
  medicalHistoryUpdatedAt,
  treatments,
}: MedicalHistoryTabProps) {
  const router = useRouter();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [showTreatmentModal, setShowTreatmentModal] = useState(false);
  const [doctorId, setDoctorId] = useState(initialDoctorId);
  const [doctorLookupLoading, setDoctorLookupLoading] = useState(false);

  const initialForm = useMemo<MedicalFormState>(
    () => ({
      bloodType,
      allergies,
      medications,
      medicalConditions,
      smokingStatus,
      alcoholUse,
      medicalNotes,
      pastIllnesses,
      previousSurgeries,
      isPregnant,
      hasDiabetes,
      hasHypertension,
      hasHeartDisease,
      hasBleedingDisorder,
    }),
    [
      bloodType,
      allergies,
      medications,
      medicalConditions,
      smokingStatus,
      alcoholUse,
      medicalNotes,
      pastIllnesses,
      previousSurgeries,
      isPregnant,
      hasDiabetes,
      hasHypertension,
      hasHeartDisease,
      hasBleedingDisorder,
    ],
  );

  const [form, setForm] = useState<MedicalFormState>(initialForm);
  const [displayData, setDisplayData] = useState<MedicalFormState>(initialForm);
  const [lastUpdated, setLastUpdated] = useState(
    medicalHistoryUpdatedAt || "-",
  );
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [treatmentType, setTreatmentType] = useState("all");
  const [expandedTreatmentIds, setExpandedTreatmentIds] = useState<
    Record<string, boolean>
  >({});
  const [selectedClinicalNote, setSelectedClinicalNote] = useState<
    string | null
  >(null);

  const resolveDoctorId = async (): Promise<string> => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        return "";
      }

      const candidates = [
        supabase
          .from("doctors")
          .select("doctor_id")
          .eq("user_id", user.id)
          .limit(1)
          .maybeSingle(),
        supabase
          .from("doctors")
          .select("doctor_id")
          .eq("doctor_id", user.id)
          .limit(1)
          .maybeSingle(),
        supabase
          .from("doctors")
          .select("doctor_id")
          .eq("id", user.id)
          .limit(1)
          .maybeSingle(),
      ];

      for (const candidate of candidates) {
        const { data, error } = await candidate;
        if (!error && data?.doctor_id) {
          return String(data.doctor_id);
        }
      }

      return "";
    } catch {
      return "";
    }
  };

  useEffect(() => {
    let isActive = true;

    const loadDoctorId = async () => {
      if (initialDoctorId) {
        setDoctorId(initialDoctorId);
        return;
      }

      setDoctorLookupLoading(true);

      try {
        const resolvedDoctorId = await resolveDoctorId();

        if (!resolvedDoctorId || !isActive) {
          return;
        }

        setDoctorId(resolvedDoctorId);
      } finally {
        if (isActive) {
          setDoctorLookupLoading(false);
        }
      }
    };

    void loadDoctorId();

    return () => {
      isActive = false;
    };
  }, [initialDoctorId]);

  const treatmentTypeOptions = useMemo(() => {
    const unique = Array.from(
      new Set(treatments.map((t) => t.procedure).filter((v) => v && v !== "-")),
    );
    return unique.sort((a, b) => a.localeCompare(b));
  }, [treatments]);

  const filteredTreatments = useMemo(() => {
    return treatments.filter((item) => {
      const d = new Date(item.treatmentDate);
      const fromOk =
        !fromDate ||
        (Number.isFinite(d.getTime()) && d >= new Date(`${fromDate}T00:00:00`));
      const toOk =
        !toDate ||
        (Number.isFinite(d.getTime()) && d <= new Date(`${toDate}T23:59:59`));
      const typeOk =
        treatmentType === "all" ||
        item.procedure.toLowerCase() === treatmentType.toLowerCase();
      return fromOk && toOk && typeOk;
    });
  }, [treatments, fromDate, toDate, treatmentType]);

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
  const handleFormChange = (
    field: keyof MedicalFormState,
    value: string | boolean,
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const saveMedicalHistory = async () => {
    if (!patientId) {
      setSaveError("Missing patient ID.");
      return;
    }
    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(null);

    const result = await saveMedicalHistoryAction({
      patientId,
      bloodType: toNullable(form.bloodType),
      allergyNotes: toNullable(form.allergies),
      currentMedications: toNullable(form.medications),
      otherConditions: toNullable(form.medicalConditions),
      smokingStatus: toNullable(form.smokingStatus),
      alcoholUse: toNullable(form.alcoholUse),
      generalNotes: toNullable(form.medicalNotes),
      pastIllnesses: toNullable(form.pastIllnesses),
      previousSurgeries: toNullable(form.previousSurgeries),
      isPregnant: form.isPregnant,
      hasDiabetes: form.hasDiabetes,
      hasHypertension: form.hasHypertension,
      hasHeartDisease: form.hasHeartDisease,
      hasBleedingDisorder: form.hasBleedingDisorder,
    });

    if (result.error) {
      setSaveError(result.error);
      toast.error(result.error);
      setIsSaving(false);
      return;
    }

    setDisplayData(form);
    setLastUpdated(
      result.updatedAt
        ? new Date(result.updatedAt).toLocaleDateString("en-US", {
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
    toast.success("Medical history updated successfully.");
    setIsSaving(false);
    window.setTimeout(() => {
      setIsEditOpen(false);
      setSaveSuccess(null);
    }, 700);
  };

  const formatDate = (value: string) => {
    if (!value) return "-";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return value;
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    });
  };

  const formatAmount = (value: number) =>
    new Intl.NumberFormat("en-PH", {
      style: "currency",
      currency: "PHP",
      minimumFractionDigits: 2,
    }).format(value || 0);

  const getClinicalPreview = (value: string) => {
    const n = String(value || "").trim();
    if (!n || n === "-") return "No clinical note yet";
    return n.length <= 56 ? n : `${n.slice(0, 56)}...`;
  };

  const openAddTreatment = async () => {
    if (doctorLookupLoading) {
      toast.error("Loading doctor profile. Please try again.");
      return;
    }

    let effectiveDoctorId = doctorId;

    if (!effectiveDoctorId) {
      setDoctorLookupLoading(true);
      effectiveDoctorId = await resolveDoctorId();
      setDoctorLookupLoading(false);

      if (effectiveDoctorId) {
        setDoctorId(effectiveDoctorId);
      }
    }

    if (!effectiveDoctorId) {
      toast.error(
        "Doctor profile not linked to the current login. Please re-login with your doctor account.",
      );
      return;
    }

    setShowTreatmentModal(true);
  };

  const closeTreatmentModal = () => {
    setShowTreatmentModal(false);
  };

  const handleTreatmentSaved = () => {
    setShowTreatmentModal(false);
    router.refresh();
  };

  return (
    <div className="space-y-4">
      {/* Header */}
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

      {/* Vitals row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MedicalFieldCard
          label="Blood Type"
          value={displayData.bloodType || "-"}
        />
        <MedicalFieldCard
          label="Smoking Status"
          value={prettifyEnumLabel(displayData.smokingStatus)}
        />
        <MedicalFieldCard
          label="Alcohol Use"
          value={prettifyEnumLabel(displayData.alcoholUse)}
        />
      </div>

      {/* Condition flags */}
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Conditions
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <BooleanBadge label="Pregnant" value={displayData.isPregnant} />
          <BooleanBadge label="Diabetes" value={displayData.hasDiabetes} />
          <BooleanBadge
            label="Hypertension"
            value={displayData.hasHypertension}
          />
          <BooleanBadge
            label="Heart Disease"
            value={displayData.hasHeartDisease}
          />
          <BooleanBadge
            label="Bleeding Disorder"
            value={displayData.hasBleedingDisorder}
          />
        </div>
      </div>

      {/* Text fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <MedicalFieldCard label="Allergies" value={displayData.allergies} />
        <MedicalFieldCard
          label="Current Medications"
          value={displayData.medications}
        />
        <MedicalFieldCard
          label="Other Conditions"
          value={displayData.medicalConditions}
        />
        <MedicalFieldCard
          label="Past Illnesses"
          value={displayData.pastIllnesses}
        />
        <MedicalFieldCard
          label="Previous Surgeries"
          value={displayData.previousSurgeries}
        />
        <MedicalFieldCard
          label="General Notes"
          value={displayData.medicalNotes}
        />
      </div>

      <p className="text-xs text-slate-400">Last updated: {lastUpdated}</p>

      {/* Treatments History */}
      <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Treatments History
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Chronological list of all treatments done
            </p>
          </div>
          <button
            type="button"
            onClick={openAddTreatment}
            className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Add Treatment
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              From Date
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              To Date
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Treatment Type
            </label>
            <select
              value={treatmentType}
              onChange={(e) => setTreatmentType(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            >
              <option value="all">All</option>
              {treatmentTypeOptions.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-220">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  {[
                    "Treatment ID",
                    "Date",
                    "Appointment ID",
                    "Tooth/s Treated",
                    "Procedure",
                    "Doctor",
                    "Cost",
                    "Details",
                  ].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredTreatments.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-8 text-center text-sm text-slate-600"
                    >
                      No treatments found for the selected filter.
                    </td>
                  </tr>
                ) : (
                  filteredTreatments.map((item) => {
                    const toggleId = item.treatmentId || item.appointmentId;
                    const isExpanded = expandedTreatmentIds[toggleId];
                    const hasTreatmentNotes = hasText(item.notes);
                    const hasClinicalNote = hasText(item.clinicalNote);
                    return (
                      <Fragment key={`treatment-${toggleId}`}>
                        <tr className="border-b border-slate-100">
                          <td className="px-4 py-3 text-sm font-bold text-slate-900">
                            {item.displayId || "-"}
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-800">
                            {formatDate(item.treatmentDate)}
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-800">
                            {item.appointmentId || "-"}
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-800">
                            {item.teethTreated || "-"}
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-800">
                            {item.procedure || "-"}
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-800">
                            {item.doctor || "-"}
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-800">
                            {formatAmount(item.cost)}
                          </td>
                          <td className="px-4 py-3 text-sm">
                            <div className="space-y-2">
                              <p
                                className="text-xs text-slate-600 max-w-52 truncate"
                                title={
                                  item.clinicalNote || "No clinical note yet"
                                }
                              >
                                Clinical:{" "}
                                {getClinicalPreview(item.clinicalNote)}
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedTreatmentIds((prev) => ({
                                      ...prev,
                                      [toggleId]: !prev[toggleId],
                                    }))
                                  }
                                  disabled={!hasTreatmentNotes}
                                  className="rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
                                >
                                  {!hasTreatmentNotes
                                    ? "No Notes"
                                    : isExpanded
                                      ? "Hide Notes"
                                      : "View Notes"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedClinicalNote(
                                      item.clinicalNote ||
                                        "No clinical note yet.",
                                    )
                                  }
                                  disabled={!hasClinicalNote}
                                  className="rounded-md border border-cyan-300 bg-cyan-50 px-2 py-1 text-xs text-cyan-700 hover:bg-cyan-100 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-cyan-50"
                                >
                                  Full Clinical Note
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="border-b border-slate-100">
                            <td
                              colSpan={8}
                              className="bg-slate-50/60 px-4 py-4"
                            >
                              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                <div className="rounded-lg border border-slate-200 bg-white p-3">
                                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                    Treatment Notes
                                  </p>
                                  <p className="mt-1.5 text-sm leading-relaxed text-slate-700 whitespace-pre-wrap">
                                    {item.notes || "-"}
                                  </p>
                                </div>
                                <div className="rounded-lg border border-cyan-200 bg-cyan-50/60 p-3">
                                  <p className="text-[11px] font-semibold uppercase tracking-wide text-cyan-700">
                                    Clinical Note
                                  </p>
                                  <p className="mt-1.5 text-sm leading-relaxed text-slate-700 whitespace-pre-wrap">
                                    {item.clinicalNote || "-"}
                                  </p>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Clinical note modal */}
      {selectedClinicalNote && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => setSelectedClinicalNote(null)}
        >
          <div
            className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <h3 className="text-base font-semibold text-slate-900">
                Clinical Note
              </h3>
              <button
                type="button"
                onClick={() => setSelectedClinicalNote(null)}
                className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              >
                Close
              </button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto px-4 py-4">
              <p className="text-sm leading-relaxed whitespace-pre-wrap text-slate-700">
                {selectedClinicalNote}
              </p>
            </div>
          </div>
        </div>
      )}

      {showTreatmentModal && (
        <TreatmentRecordModal
          appointment={{
            display_id: "WALK-IN",
            appointment_id: "",
            patient_id: patientId,
            doctor_id: doctorId,
            patient: patientName || "Patient",
            appointmentDateLabel: new Date().toLocaleDateString("en-US", {
              month: "short",
              day: "2-digit",
              year: "numeric",
            }),
          }}
          onClose={closeTreatmentModal}
          onSuccess={handleTreatmentSaved}
        />
      )}

      {/* Edit modal */}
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
                disabled={isSaving}
                className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              >
                Close
              </button>
            </div>

            <div className="max-h-[70vh] overflow-y-auto p-4 sm:p-5 space-y-5">
              {/* Enums */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                    {BLOOD_TYPE_OPTIONS.map((o) => (
                      <option key={o} value={o}>
                        {o}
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
                    {SMOKING_STATUS_OPTIONS.map((o) => (
                      <option key={o} value={o}>
                        {prettifyEnumLabel(o)}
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
                    {ALCOHOL_USE_OPTIONS.map((o) => (
                      <option key={o} value={o}>
                        {prettifyEnumLabel(o)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Boolean flags */}
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Conditions
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {(
                    [
                      ["isPregnant", "Pregnant"],
                      ["hasDiabetes", "Diabetes"],
                      ["hasHypertension", "Hypertension"],
                      ["hasHeartDisease", "Heart Disease"],
                      ["hasBleedingDisorder", "Bleeding Disorder"],
                    ] as [keyof MedicalFormState, string][]
                  ).map(([field, label]) => (
                    <label
                      key={field}
                      className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={form[field] as boolean}
                        onChange={(e) =>
                          handleFormChange(field, e.target.checked)
                        }
                        className="h-4 w-4 rounded border-slate-300 accent-slate-800"
                      />
                      <span className="text-sm text-slate-700">{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Text fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(
                  [
                    ["allergies", "Allergies", "List known allergies"],
                    [
                      "medications",
                      "Current Medications",
                      "List current medications",
                    ],
                    [
                      "medicalConditions",
                      "Other Conditions",
                      "Any other conditions",
                    ],
                    ["pastIllnesses", "Past Illnesses", "Previous illnesses"],
                    [
                      "previousSurgeries",
                      "Previous Surgeries",
                      "Previous surgeries",
                    ],
                    ["medicalNotes", "General Notes", "Additional notes"],
                  ] as [keyof MedicalFormState, string, string][]
                ).map(([field, label, placeholder]) => (
                  <div key={field} className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {label}
                    </label>
                    <textarea
                      rows={2}
                      value={form[field] as string}
                      onChange={(e) => handleFormChange(field, e.target.value)}
                      placeholder={placeholder}
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              {saveError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {saveError}
                </div>
              )}
              {saveSuccess && (
                <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
                  {saveSuccess}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-4 py-3 sm:px-5">
              <button
                type="button"
                onClick={closeEdit}
                disabled={isSaving}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveMedicalHistory}
                disabled={isSaving}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-sm text-white hover:bg-slate-800 disabled:opacity-60"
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
