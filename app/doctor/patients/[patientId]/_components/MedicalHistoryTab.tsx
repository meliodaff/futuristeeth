"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { FaSort, FaSortDown, FaSortUp } from "react-icons/fa";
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

type PrescriptionFormState = {
  medicationName: string;
  dosage: string;
  frequency: string;
  duration: string;
  quantity: string;
  instructions: string;
  notes: string;
  status: "active" | "completed" | "cancelled";
};

const BLANK_PRESCRIPTION_FORM: PrescriptionFormState = {
  medicationName: "",
  dosage: "",
  frequency: "",
  duration: "",
  quantity: "",
  instructions: "",
  notes: "",
  status: "active",
};

const PRESCRIPTION_PLACEHOLDER_MODE = false;
const PRESCRIPTION_PLACEHOLDER_TOAST =
  "Prescription creation from treatment flow is currently unavailable.";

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

type TreatmentSortKey =
  | "displayId"
  | "treatmentDate"
  | "appointmentId"
  | "teethTreated"
  | "procedure"
  | "doctor"
  | "cost";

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
  const [showPrescriptionModal, setShowPrescriptionModal] = useState(false);
  const [showPostTreatmentPOSModal, setShowPostTreatmentPOSModal] =
    useState(false);
  const [lastTreatmentAppointmentId, setLastTreatmentAppointmentId] =
    useState("");
  const [prescriptionForm, setPrescriptionForm] =
    useState<PrescriptionFormState>(BLANK_PRESCRIPTION_FORM);
  const [prescriptionFieldErrors, setPrescriptionFieldErrors] = useState({
    medicationName: false,
    dosage: false,
    frequency: false,
    duration: false,
    quantity: false,
    instructions: false,
  });
  const [prescriptionError, setPrescriptionError] = useState<string | null>(
    null,
  );
  const [isSavingPrescription, setIsSavingPrescription] = useState(false);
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
  const [treatmentSort, setTreatmentSort] = useState<{
    key: TreatmentSortKey;
    direction: "asc" | "desc";
  }>({ key: "treatmentDate", direction: "desc" });
  const [treatmentsPage, setTreatmentsPage] = useState(1);
  const [expandedTreatmentIds, setExpandedTreatmentIds] = useState<
    Record<string, boolean>
  >({});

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

  const sortedTreatments = useMemo(() => {
    const next = [...filteredTreatments];

    next.sort((a, b) => {
      const direction = treatmentSort.direction === "asc" ? 1 : -1;

      if (treatmentSort.key === "cost") {
        return (a.cost - b.cost) * direction;
      }

      if (treatmentSort.key === "treatmentDate") {
        const aTime = new Date(a.treatmentDate).getTime() || 0;
        const bTime = new Date(b.treatmentDate).getTime() || 0;
        return (aTime - bTime) * direction;
      }

      const aValue = String(a[treatmentSort.key] || "").toLowerCase();
      const bValue = String(b[treatmentSort.key] || "").toLowerCase();
      if (aValue < bValue) return -1 * direction;
      if (aValue > bValue) return 1 * direction;
      return 0;
    });

    return next;
  }, [filteredTreatments, treatmentSort]);

  const TREATMENTS_PER_PAGE = 8;
  const totalTreatmentPages = Math.max(
    1,
    Math.ceil(sortedTreatments.length / TREATMENTS_PER_PAGE),
  );
  const safeTreatmentsPage = Math.min(treatmentsPage, totalTreatmentPages);
  const treatmentsStartIndex = (safeTreatmentsPage - 1) * TREATMENTS_PER_PAGE;
  const treatmentsEndIndex = treatmentsStartIndex + TREATMENTS_PER_PAGE;
  const paginatedTreatments = sortedTreatments.slice(
    treatmentsStartIndex,
    treatmentsEndIndex,
  );

  useEffect(() => {
    setTreatmentsPage(1);
  }, [fromDate, toDate, treatmentType, treatments.length, treatmentSort]);

  const handleTreatmentSort = (key: TreatmentSortKey) => {
    setTreatmentSort((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  };

  const SortIcon = ({ column }: { column: TreatmentSortKey }) => {
    if (treatmentSort.key !== column) {
      return <FaSort className="h-3 w-3 text-slate-400" />;
    }

    return treatmentSort.direction === "asc" ? (
      <FaSortUp className="h-3 w-3 text-slate-700" />
    ) : (
      <FaSortDown className="h-3 w-3 text-slate-700" />
    );
  };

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

    const allergyEntries = String(form.allergies || "")
      .split(/[\n,]/)
      .map((entry) => entry.trim())
      .filter(Boolean);

    const result = await saveMedicalHistoryAction({
      patientId,
      allergies: allergyEntries,
      hasAllergies: allergyEntries.length > 0,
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

  const handleTreatmentSaved = (
    _nextStatus?: string,
    meta?: { appointmentIds?: string[] },
  ) => {
    setShowTreatmentModal(false);

    const resolvedAppointmentId =
      (Array.isArray(meta?.appointmentIds) &&
        meta?.appointmentIds.find((id) => String(id || "").trim())) ||
      "";

    setLastTreatmentAppointmentId(String(resolvedAppointmentId));
    setPrescriptionForm(BLANK_PRESCRIPTION_FORM);
    setPrescriptionFieldErrors({
      medicationName: false,
      dosage: false,
      frequency: false,
      duration: false,
      quantity: false,
      instructions: false,
    });
    setPrescriptionError(null);
    setShowPrescriptionModal(true);
  };

  const handleProceedToPOS = () => {
    setShowPostTreatmentPOSModal(false);

    const params = new URLSearchParams({
      patientId,
      customerMode: "registered",
    });

    if (lastTreatmentAppointmentId) {
      params.set("appointmentId", lastTreatmentAppointmentId);
    }

    router.push(`/doctor/billing/pos?${params.toString()}`);
  };

  const handleSkipPOS = () => {
    setShowPostTreatmentPOSModal(false);
    router.refresh();
  };

  const closePrescriptionModal = () => {
    if (isSavingPrescription) return;
    setShowPrescriptionModal(false);
    router.refresh();
  };

  const proceedWithoutPrescription = () => {
    setPrescriptionForm(BLANK_PRESCRIPTION_FORM);
    setPrescriptionFieldErrors({
      medicationName: false,
      dosage: false,
      frequency: false,
      duration: false,
      quantity: false,
      instructions: false,
    });
    setPrescriptionError(null);
    setShowPrescriptionModal(false);
    setShowPostTreatmentPOSModal(true);
  };

  const handlePrescriptionFieldChange = (
    field: keyof PrescriptionFormState,
    value: string,
  ) => {
    setPrescriptionForm((prev) => ({ ...prev, [field]: value }));

    if (
      (field === "medicationName" ||
        field === "dosage" ||
        field === "frequency" ||
        field === "duration" ||
        field === "quantity" ||
        field === "instructions") &&
      prescriptionFieldErrors[field]
    ) {
      setPrescriptionFieldErrors((prev) => ({ ...prev, [field]: false }));
    }
  };

  const savePrescription = async () => {
    if (PRESCRIPTION_PLACEHOLDER_MODE) {
      toast(PRESCRIPTION_PLACEHOLDER_TOAST);
      setShowPrescriptionModal(false);
      setShowPostTreatmentPOSModal(true);
      return;
    }

    const medicationName = prescriptionForm.medicationName.trim();
    const dosage = prescriptionForm.dosage.trim();
    const frequency = prescriptionForm.frequency.trim();
    const duration = prescriptionForm.duration.trim();
    const instructions = prescriptionForm.instructions.trim();
    const quantity = Number(prescriptionForm.quantity.trim());

    const nextFieldErrors = {
      medicationName: !medicationName,
      dosage: !dosage,
      frequency: !frequency,
      duration: !duration,
      quantity: !prescriptionForm.quantity.trim(),
      instructions: !instructions,
    };

    if (
      nextFieldErrors.medicationName ||
      nextFieldErrors.dosage ||
      nextFieldErrors.frequency ||
      nextFieldErrors.duration ||
      nextFieldErrors.quantity ||
      nextFieldErrors.instructions
    ) {
      setPrescriptionFieldErrors(nextFieldErrors);
      setPrescriptionError(
        "Medication, dosage, frequency, duration, quantity, and instructions are required.",
      );
      return;
    }

    setPrescriptionFieldErrors({
      medicationName: false,
      dosage: false,
      frequency: false,
      duration: false,
      quantity: false,
      instructions: false,
    });

    if (!lastTreatmentAppointmentId) {
      setPrescriptionError(
        "Missing generated walk-in appointment ID. Please save treatment again.",
      );
      return;
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setPrescriptionError(
        "Quantity must be a valid number greater than zero.",
      );
      setPrescriptionFieldErrors((prev) => ({ ...prev, quantity: true }));
      return;
    }

    setIsSavingPrescription(true);
    setPrescriptionError(null);

    try {
      const response = await fetch("/api/doctor/prescriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId,
          appointmentId: lastTreatmentAppointmentId,
          medicationName,
          dosage,
          frequency,
          duration,
          quantity,
          instructions,
          notes: prescriptionForm.notes.trim() || null,
          status: prescriptionForm.status,
        }),
      });

      const result = (await response.json()) as {
        success?: boolean;
        error?: string;
      };

      if (!response.ok || !result.success) {
        const message = result.error || "Failed to save prescription.";
        setPrescriptionError(message);
        toast.error(message);
        setIsSavingPrescription(false);
        return;
      }

      toast.success("Prescription saved successfully.");

      setPrescriptionForm(BLANK_PRESCRIPTION_FORM);
      setShowPrescriptionModal(false);
      setShowPostTreatmentPOSModal(true);
      setIsSavingPrescription(false);
      router.refresh();
    } catch {
      const message = "Network error while saving prescription.";
      setPrescriptionError(message);
      toast.error(message);
      setIsSavingPrescription(false);
    }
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
            className="inline-flex items-center rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            Add Treatment
          </button>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-44">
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
          <div className="w-full sm:w-44">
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
          <div className="w-full sm:w-52">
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
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <button
                      type="button"
                      onClick={() => handleTreatmentSort("displayId")}
                      className="inline-flex items-center gap-1.5 hover:text-slate-700"
                    >
                      Treatment ID <SortIcon column="displayId" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <button
                      type="button"
                      onClick={() => handleTreatmentSort("treatmentDate")}
                      className="inline-flex items-center gap-1.5 hover:text-slate-700"
                    >
                      Date <SortIcon column="treatmentDate" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <button
                      type="button"
                      onClick={() => handleTreatmentSort("appointmentId")}
                      className="inline-flex items-center gap-1.5 hover:text-slate-700"
                    >
                      Appointment ID <SortIcon column="appointmentId" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <button
                      type="button"
                      onClick={() => handleTreatmentSort("teethTreated")}
                      className="inline-flex items-center gap-1.5 hover:text-slate-700"
                    >
                      Tooth/s Treated <SortIcon column="teethTreated" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <button
                      type="button"
                      onClick={() => handleTreatmentSort("procedure")}
                      className="inline-flex items-center gap-1.5 hover:text-slate-700"
                    >
                      Procedure <SortIcon column="procedure" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <button
                      type="button"
                      onClick={() => handleTreatmentSort("doctor")}
                      className="inline-flex items-center gap-1.5 hover:text-slate-700"
                    >
                      Doctor <SortIcon column="doctor" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <button
                      type="button"
                      onClick={() => handleTreatmentSort("cost")}
                      className="inline-flex items-center gap-1.5 hover:text-slate-700"
                    >
                      Cost <SortIcon column="cost" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Details
                  </th>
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
                  paginatedTreatments.map((item) => {
                    const toggleId = item.treatmentId || item.appointmentId;
                    const isExpanded = expandedTreatmentIds[toggleId];
                    const hasTreatmentNotes = hasText(item.notes);
                    const hasClinicalNote = hasText(item.clinicalNote);
                    const hasExpandableDetails =
                      hasTreatmentNotes || hasClinicalNote;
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
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedTreatmentIds((prev) => ({
                                    ...prev,
                                    [toggleId]: !prev[toggleId],
                                  }))
                                }
                                disabled={!hasExpandableDetails}
                                className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
                              >
                                {!hasExpandableDetails
                                  ? "No Details"
                                  : isExpanded
                                    ? "Hide Details"
                                    : "View Details"}
                              </button>
                            </div>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="border-b border-slate-100">
                            <td
                              colSpan={8}
                              className="bg-slate-50/60 px-4 py-4"
                            >
                              <div
                                className={`grid grid-cols-1 gap-3 ${hasTreatmentNotes && hasClinicalNote ? "md:grid-cols-2" : ""}`}
                              >
                                {hasTreatmentNotes && (
                                  <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-sm">
                                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                      Procedure Notes
                                    </p>
                                    <p className="mt-2 text-sm leading-relaxed text-slate-700 whitespace-pre-wrap">
                                      {item.notes}
                                    </p>
                                  </div>
                                )}
                                {hasClinicalNote && (
                                  <div className="rounded-lg border border-cyan-200 bg-cyan-50/70 p-3.5 shadow-sm">
                                    <p className="text-[11px] font-semibold uppercase tracking-wide text-cyan-700">
                                      Clinical Note
                                    </p>
                                    <p className="mt-2 text-sm leading-relaxed text-slate-700 whitespace-pre-wrap">
                                      {item.clinicalNote}
                                    </p>
                                  </div>
                                )}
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

        <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
          <div className="text-xs text-slate-600">
            {sortedTreatments.length === 0
              ? "Showing 0 of 0"
              : `Showing ${treatmentsStartIndex + 1}-${Math.min(treatmentsEndIndex, sortedTreatments.length)} of ${sortedTreatments.length}`}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTreatmentsPage(1)}
              disabled={safeTreatmentsPage === 1}
              className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              First
            </button>
            <button
              type="button"
              onClick={() => setTreatmentsPage((page) => Math.max(1, page - 1))}
              disabled={safeTreatmentsPage === 1}
              className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            <div className="flex items-center gap-1">
              <span className="text-xs text-slate-600">
                Page {safeTreatmentsPage} of {totalTreatmentPages}
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                setTreatmentsPage((page) =>
                  Math.min(totalTreatmentPages, page + 1),
                )
              }
              disabled={safeTreatmentsPage === totalTreatmentPages}
              className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next
            </button>
            <button
              type="button"
              onClick={() => setTreatmentsPage(totalTreatmentPages)}
              disabled={safeTreatmentsPage === totalTreatmentPages}
              className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Last
            </button>
          </div>
        </div>
      </div>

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

      {showPrescriptionModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
          onClick={closePrescriptionModal}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-white p-5 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h4 className="text-base font-bold text-gray-900">
              Add Prescription
            </h4>
            <p className="mt-1 text-sm text-gray-600">
              {PRESCRIPTION_PLACEHOLDER_MODE
                ? "Prescription creation is currently a placeholder in this flow."
                : "Add a prescription for this treated walk-in before proceeding to product checkout."}
            </p>

            <fieldset
              disabled={PRESCRIPTION_PLACEHOLDER_MODE}
              className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 [color-scheme:light]"
            >
              <input
                type="text"
                value={prescriptionForm.medicationName}
                onChange={(event) =>
                  handlePrescriptionFieldChange(
                    "medicationName",
                    event.target.value,
                  )
                }
                placeholder="Medication name (e.g. Amoxicillin)"
                className={`rounded-md border px-3 py-2 text-sm focus:outline-none ${
                  prescriptionFieldErrors.medicationName
                    ? "border-red-400 focus:border-red-500"
                    : "border-slate-300 focus:border-slate-500"
                } bg-white text-slate-800 placeholder:text-slate-500 disabled:opacity-100 disabled:text-slate-600 disabled:placeholder:text-slate-400 [color-scheme:light]`}
              />
              <input
                type="text"
                value={prescriptionForm.dosage}
                onChange={(event) =>
                  handlePrescriptionFieldChange("dosage", event.target.value)
                }
                placeholder="Dosage (e.g. 500mg)"
                className={`rounded-md border px-3 py-2 text-sm focus:outline-none ${
                  prescriptionFieldErrors.dosage
                    ? "border-red-400 focus:border-red-500"
                    : "border-slate-300 focus:border-slate-500"
                } bg-white text-slate-800 placeholder:text-slate-500 disabled:opacity-100 disabled:text-slate-600 disabled:placeholder:text-slate-400 [color-scheme:light]`}
              />
              <input
                type="text"
                value={prescriptionForm.frequency}
                onChange={(event) =>
                  handlePrescriptionFieldChange("frequency", event.target.value)
                }
                placeholder="Frequency (e.g. 3x a day)"
                className={`rounded-md border px-3 py-2 text-sm focus:outline-none ${
                  prescriptionFieldErrors.frequency
                    ? "border-red-400 focus:border-red-500"
                    : "border-slate-300 focus:border-slate-500"
                } bg-white text-slate-800 placeholder:text-slate-500 disabled:opacity-100 disabled:text-slate-600 disabled:placeholder:text-slate-400 [color-scheme:light]`}
              />
              <input
                type="text"
                value={prescriptionForm.duration}
                onChange={(event) =>
                  handlePrescriptionFieldChange("duration", event.target.value)
                }
                placeholder="Duration (e.g. 7 days)"
                className={`rounded-md border px-3 py-2 text-sm focus:outline-none ${
                  prescriptionFieldErrors.duration
                    ? "border-red-400 focus:border-red-500"
                    : "border-slate-300 focus:border-slate-500"
                } bg-white text-slate-800 placeholder:text-slate-500 disabled:opacity-100 disabled:text-slate-600 disabled:placeholder:text-slate-400 [color-scheme:light]`}
              />
              <input
                type="number"
                min="1"
                step="1"
                value={prescriptionForm.quantity}
                onChange={(event) =>
                  handlePrescriptionFieldChange("quantity", event.target.value)
                }
                placeholder="Quantity (e.g. 21)"
                className={`rounded-md border px-3 py-2 text-sm focus:outline-none ${
                  prescriptionFieldErrors.quantity
                    ? "border-red-400 focus:border-red-500"
                    : "border-slate-300 focus:border-slate-500"
                } bg-white text-slate-800 placeholder:text-slate-500 disabled:opacity-100 disabled:text-slate-600 disabled:placeholder:text-slate-400 [color-scheme:light]`}
              />
              <select
                value={prescriptionForm.status}
                onChange={(event) =>
                  setPrescriptionForm((prev) => ({
                    ...prev,
                    status: event.target
                      .value as PrescriptionFormState["status"],
                  }))
                }
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-500 focus:border-slate-500 focus:outline-none disabled:opacity-100 disabled:text-slate-600 [color-scheme:light]"
              >
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <textarea
                rows={3}
                value={prescriptionForm.instructions}
                onChange={(event) =>
                  handlePrescriptionFieldChange(
                    "instructions",
                    event.target.value,
                  )
                }
                placeholder="Instructions (e.g. Take after meals)"
                className={`sm:col-span-2 rounded-md border px-3 py-2 text-sm focus:outline-none ${
                  prescriptionFieldErrors.instructions
                    ? "border-red-400 focus:border-red-500"
                    : "border-slate-300 focus:border-slate-500"
                } bg-white text-slate-800 placeholder:text-slate-500 disabled:opacity-100 disabled:text-slate-600 disabled:placeholder:text-slate-400 [color-scheme:light]`}
              />
              <textarea
                rows={2}
                value={prescriptionForm.notes}
                onChange={(event) =>
                  setPrescriptionForm((prev) => ({
                    ...prev,
                    notes: event.target.value,
                  }))
                }
                placeholder="Notes (optional, e.g. Avoid alcohol)"
                className="sm:col-span-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-500 focus:border-slate-500 focus:outline-none disabled:opacity-100 disabled:text-slate-600 disabled:placeholder:text-slate-400 [color-scheme:light]"
              />
            </fieldset>

            {prescriptionError && (
              <div className="mt-3 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-700">
                {prescriptionError}
              </div>
            )}

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={proceedWithoutPrescription}
                disabled={isSavingPrescription}
                className="flex-1 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-60"
              >
                Skip for Now
              </button>
              <button
                type="button"
                onClick={savePrescription}
                disabled={isSavingPrescription}
                className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
              >
                {isSavingPrescription
                  ? "Saving..."
                  : PRESCRIPTION_PLACEHOLDER_MODE
                    ? "Save and Continue"
                    : "Save and Continue"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showPostTreatmentPOSModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
          onClick={(event) => event.stopPropagation()}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h4 className="text-base font-bold text-gray-900">
              Product Checkout
            </h4>
            <p className="mt-2 text-sm text-gray-600">
              Treatment recorded successfully. Does the patient need to buy any
              clinic products now related to this Walk-In?
            </p>

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={handleSkipPOS}
                className="flex-1 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
              >
                No, Finish
              </button>
              <button
                type="button"
                onClick={handleProceedToPOS}
                className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
              >
                Yes, Open POS
              </button>
            </div>
          </div>
        </div>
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
