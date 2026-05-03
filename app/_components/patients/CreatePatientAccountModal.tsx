"use client";

import { FormEvent, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { saveMedicalHistory as saveMedicalHistoryAction } from "@/app/actions/medicalHistory";

type PatientRow = {
  patient_id?: string;
  id?: string;
  display_id?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  patient_name?: string | null;
  email?: string | null;
  phone?: string | null;
  created_at?: string | null;
};

type CreatePatientAccountModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (patient: PatientRow) => void;
};

type FormState = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  gender: "male" | "female" | "other";
  address: string;
  city: string;
  province: string;
  zipCode: string;
  facebookLink: string;
  password: string;
};

const BLANK_FORM: FormState = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  dateOfBirth: "",
  gender: "other",
  address: "",
  city: "",
  province: "",
  zipCode: "",
  facebookLink: "",
  password: "",
};

type MedicalHistoryFormState = {
  bloodType: string;
  allergyNotes: string;
  currentMedications: string;
  otherConditions: string;
  smokingStatus: string;
  alcoholUse: string;
  generalNotes: string;
  pastIllnesses: string;
  previousSurgeries: string;
  isPregnant: boolean;
  hasDiabetes: boolean;
  hasHypertension: boolean;
  hasHeartDisease: boolean;
  hasBleedingDisorder: boolean;
};

type MedicalHistoryFieldErrors = {
  bloodType?: string;
  smokingStatus?: string;
  alcoholUse?: string;
};

const BLANK_MEDICAL_HISTORY_FORM: MedicalHistoryFormState = {
  bloodType: "",
  allergyNotes: "",
  currentMedications: "",
  otherConditions: "",
  smokingStatus: "",
  alcoholUse: "",
  generalNotes: "",
  pastIllnesses: "",
  previousSurgeries: "",
  isPregnant: false,
  hasDiabetes: false,
  hasHypertension: false,
  hasHeartDisease: false,
  hasBleedingDisorder: false,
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

function buildDefaultPasswordPreview(lastName: string) {
  const normalizedLastName = lastName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  const safeSurname = normalizedLastName || "surname";
  const capitalizedSurname =
    safeSurname.charAt(0).toUpperCase() + safeSurname.slice(1);

  return `${capitalizedSurname}@futuristeeth`;
}

function getPasswordValidationError(password: string) {
  if (password.length === 0) {
    return null;
  }

  if (password.length < 8) {
    return "Password must be at least 8 characters long.";
  }

  if (!/[A-Z]/.test(password)) {
    return "Password must contain at least one uppercase letter.";
  }

  if (!/[a-z]/.test(password)) {
    return "Password must contain at least one lowercase letter.";
  }

  if (!/[0-9]/.test(password)) {
    return "Password must contain at least one number.";
  }

  return null;
}

function formatPhoneDisplay(digits: string) {
  const clean = digits.replace(/\D/g, "").slice(0, 11);

  if (clean.length <= 4) {
    return clean;
  }

  if (clean.length <= 7) {
    return `${clean.slice(0, 4)} ${clean.slice(4)}`;
  }

  return `${clean.slice(0, 4)} ${clean.slice(4, 7)} ${clean.slice(7)}`;
}

const toNullable = (value: string) => {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const prettifyEnumLabel = (value: string) =>
  value
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

export default function CreatePatientAccountModal({
  isOpen,
  onClose,
  onCreated,
}: CreatePatientAccountModalProps) {
  const [form, setForm] = useState<FormState>(BLANK_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [generatedPassword, setGeneratedPassword] = useState<string | null>(
    null,
  );
  const [showValidationState, setShowValidationState] = useState(false);
  const [showMedicalHistoryModal, setShowMedicalHistoryModal] = useState(false);
  const [createdPatient, setCreatedPatient] = useState<PatientRow | null>(null);
  const [medicalForm, setMedicalForm] = useState<MedicalHistoryFormState>(
    BLANK_MEDICAL_HISTORY_FORM,
  );
  const [isSavingMedicalHistory, setIsSavingMedicalHistory] = useState(false);
  const [medicalHistoryError, setMedicalHistoryError] = useState<string | null>(
    null,
  );
  const [medicalFieldErrors, setMedicalFieldErrors] =
    useState<MedicalHistoryFieldErrors>({});
  const normalizedPhone = form.phone.replace(/\D/g, "").slice(0, 11);

  const canSubmit = useMemo(
    () =>
      form.firstName.trim().length > 0 &&
      form.lastName.trim().length > 0 &&
      form.email.trim().length > 0 &&
      normalizedPhone.length > 0 &&
      normalizedPhone.length === 11 &&
      form.dateOfBirth.trim().length > 0 &&
      !getPasswordValidationError(form.password.trim()),
    [form, normalizedPhone],
  );

  if (!isOpen) return null;

  const missingRequired = {
    firstName: form.firstName.trim().length === 0,
    lastName: form.lastName.trim().length === 0,
    email: form.email.trim().length === 0,
    phone: form.phone.trim().length === 0,
    dateOfBirth: form.dateOfBirth.trim().length === 0,
  };
  const hasInvalidPhoneLength =
    normalizedPhone.length > 0 && normalizedPhone.length !== 11;

  const defaultPasswordPreview = buildDefaultPasswordPreview(form.lastName);
  const passwordValidationError = getPasswordValidationError(
    form.password.trim(),
  );

  const updateField = <K extends keyof FormState>(
    key: K,
    value: FormState[K],
  ) => {
    if (key === "phone") {
      const numericOnly = String(value).replace(/\D/g, "");
      const limitedPhone = numericOnly.slice(0, 11);
      setForm((prev) => ({ ...prev, [key]: limitedPhone as FormState[K] }));

      if (
        apiError === "Phone number must be exactly 11 digits." &&
        limitedPhone.length === 11
      ) {
        setApiError(null);
      }

      return;
    }

    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const resetState = () => {
    setForm(BLANK_FORM);
    setApiError(null);
    setGeneratedPassword(null);
    setShowValidationState(false);
  };

  const resetMedicalHistoryState = () => {
    setMedicalForm(BLANK_MEDICAL_HISTORY_FORM);
    setMedicalHistoryError(null);
    setIsSavingMedicalHistory(false);
    setMedicalFieldErrors({});
  };

  const handleClose = () => {
    if (isSubmitting || isSavingMedicalHistory) return;
    resetState();
    resetMedicalHistoryState();
    setCreatedPatient(null);
    setShowMedicalHistoryModal(false);
    onClose();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setShowValidationState(true);

    if (!canSubmit || isSubmitting) {
      if (passwordValidationError) {
        setApiError(passwordValidationError);
      } else if (hasInvalidPhoneLength) {
        setApiError("Phone number must be exactly 11 digits.");
      } else if (
        missingRequired.firstName ||
        missingRequired.lastName ||
        missingRequired.email ||
        missingRequired.phone ||
        missingRequired.dateOfBirth
      ) {
        setApiError("Please fill out all required fields.");
      }
      return;
    }

    setIsSubmitting(true);
    setApiError(null);

    try {
      const response = await fetch("/api/patients/account", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(form),
      });

      const payload = (await response.json()) as {
        success?: boolean;
        error?: string;
        patient?: PatientRow;
        generatedPassword?: string | null;
      };

      if (!response.ok || !payload.success || !payload.patient) {
        const message = payload.error || "Failed to create patient account.";
        setApiError(message);
        toast.error(message);
        return;
      }

      onCreated(payload.patient);
      setGeneratedPassword(payload.generatedPassword || null);
      setCreatedPatient(payload.patient);
      setShowMedicalHistoryModal(true);
      toast.success("Patient account created successfully.");

      setForm(BLANK_FORM);
      setShowValidationState(false);
      setApiError(null);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to create patient account.";
      setApiError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClassName =
    "w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500";

  const medicalInputClassName =
    "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none";

  const requiredInputClassName = (isMissing: boolean) =>
    `${inputClassName} ${showValidationState && isMissing ? "!border-red-500 focus:!border-red-500" : ""}`;

  const phoneInputClassName = `${requiredInputClassName(missingRequired.phone)} ${showValidationState && hasInvalidPhoneLength ? "!border-red-500 focus:!border-red-500" : ""}`;

  const updateMedicalField = <K extends keyof MedicalHistoryFormState>(
    key: K,
    value: MedicalHistoryFormState[K],
  ) => {
    setMedicalForm((prev) => ({ ...prev, [key]: value }));

    if (key === "bloodType" && String(value || "").trim().length > 0) {
      setMedicalFieldErrors((prev) => ({ ...prev, bloodType: undefined }));
    }

    if (key === "smokingStatus" && String(value || "").trim().length > 0) {
      setMedicalFieldErrors((prev) => ({ ...prev, smokingStatus: undefined }));
    }

    if (key === "alcoholUse" && String(value || "").trim().length > 0) {
      setMedicalFieldErrors((prev) => ({ ...prev, alcoholUse: undefined }));
    }
  };

  const validateMedicalHistoryForm = (): MedicalHistoryFieldErrors => {
    const nextErrors: MedicalHistoryFieldErrors = {};

    if (!medicalForm.bloodType.trim()) {
      nextErrors.bloodType = "Blood type is required.";
    }

    if (!medicalForm.smokingStatus.trim()) {
      nextErrors.smokingStatus = "Smoking status is required.";
    }

    if (!medicalForm.alcoholUse.trim()) {
      nextErrors.alcoholUse = "Alcohol use is required.";
    }

    return nextErrors;
  };

  const closeFlowAfterMedicalHistory = () => {
    resetState();
    resetMedicalHistoryState();
    setCreatedPatient(null);
    setShowMedicalHistoryModal(false);
    onClose();
  };

  const saveMedicalHistory = async () => {
    const patientId = String(createdPatient?.patient_id || "").trim();
    if (!patientId) {
      setMedicalHistoryError("Missing patient ID for medical history.");
      return;
    }

    const nextErrors = validateMedicalHistoryForm();
    setMedicalFieldErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setMedicalHistoryError("Please fix the highlighted field errors.");
      return;
    }

    setIsSavingMedicalHistory(true);
    setMedicalHistoryError(null);

    const allergyEntries = medicalForm.allergyNotes
      .split(/[\n,]/)
      .map((entry) => entry.trim())
      .filter(Boolean);

    const result = await saveMedicalHistoryAction({
      patientId,
      allergies: allergyEntries,
      hasAllergies: allergyEntries.length > 0,
      bloodType: toNullable(medicalForm.bloodType),
      allergyNotes: toNullable(medicalForm.allergyNotes),
      currentMedications: toNullable(medicalForm.currentMedications),
      otherConditions: toNullable(medicalForm.otherConditions),
      smokingStatus: toNullable(medicalForm.smokingStatus),
      alcoholUse: toNullable(medicalForm.alcoholUse),
      generalNotes: toNullable(medicalForm.generalNotes),
      pastIllnesses: toNullable(medicalForm.pastIllnesses),
      previousSurgeries: toNullable(medicalForm.previousSurgeries),
      isPregnant: medicalForm.isPregnant,
      hasDiabetes: medicalForm.hasDiabetes,
      hasHypertension: medicalForm.hasHypertension,
      hasHeartDisease: medicalForm.hasHeartDisease,
      hasBleedingDisorder: medicalForm.hasBleedingDisorder,
    });

    if (result.error) {
      setMedicalHistoryError(result.error);
      toast.error(result.error);
      setIsSavingMedicalHistory(false);
      return;
    }

    toast.success("Medical history saved successfully.");
    setIsSavingMedicalHistory(false);
    closeFlowAfterMedicalHistory();
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
        onClick={handleClose}
      >
        <div
          className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-2xl"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="border-b border-slate-200 px-5 py-4">
            <h3 className="text-lg font-semibold text-slate-900">
              Create Walk-in Patient Account
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Add a patient account directly from staff view so treatments can
              be recorded immediately.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-4 px-5 py-4"
          >
            {apiError && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {apiError}
              </div>
            )}

            {generatedPassword && (
              <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                Temporary password for this patient:{" "}
                <strong>{generatedPassword}</strong>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  First Name
                </label>
                <input
                  className={requiredInputClassName(missingRequired.firstName)}
                  value={form.firstName}
                  onChange={(event) =>
                    updateField("firstName", event.target.value)
                  }
                  placeholder="Juan"
                  required
                />
                {showValidationState && missingRequired.firstName && (
                  <p className="mt-1 text-xs text-red-600">
                    First name is required.
                  </p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Last Name
                </label>
                <input
                  className={requiredInputClassName(missingRequired.lastName)}
                  value={form.lastName}
                  onChange={(event) =>
                    updateField("lastName", event.target.value)
                  }
                  placeholder="Dela Cruz"
                  required
                />
                {showValidationState && missingRequired.lastName && (
                  <p className="mt-1 text-xs text-red-600">
                    Last name is required.
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Email
                </label>
                <input
                  type="email"
                  className={requiredInputClassName(missingRequired.email)}
                  value={form.email}
                  onChange={(event) => updateField("email", event.target.value)}
                  placeholder="juan.delacruz@email.com"
                  required
                />
                {showValidationState && missingRequired.email && (
                  <p className="mt-1 text-xs text-red-600">
                    Email is required.
                  </p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Phone
                </label>
                <input
                  className={phoneInputClassName}
                  value={formatPhoneDisplay(form.phone)}
                  onChange={(event) => updateField("phone", event.target.value)}
                  placeholder="0917 123 4567"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  required
                />
                {showValidationState && hasInvalidPhoneLength && (
                  <p className="mt-1 text-xs text-red-600">
                    Phone number must be exactly 11 digits.
                  </p>
                )}
                {showValidationState && missingRequired.phone && (
                  <p className="mt-1 text-xs text-red-600">
                    Phone is required.
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Date of Birth
                </label>
                <input
                  type="date"
                  className={requiredInputClassName(
                    missingRequired.dateOfBirth,
                  )}
                  value={form.dateOfBirth}
                  onChange={(event) =>
                    updateField("dateOfBirth", event.target.value)
                  }
                  required
                />
                {showValidationState && missingRequired.dateOfBirth && (
                  <p className="mt-1 text-xs text-red-600">
                    Date of birth is required.
                  </p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Gender
                </label>
                <select
                  className={inputClassName}
                  value={form.gender}
                  onChange={(event) =>
                    updateField(
                      "gender",
                      (event.target.value as "male" | "female" | "other") ||
                        "other",
                    )
                  }
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Initial Password (optional)
                </label>
                <input
                  type="text"
                  className={`${inputClassName} ${showValidationState && passwordValidationError ? "!border-red-500 focus:!border-red-500" : ""}`}
                  value={form.password}
                  onChange={(event) =>
                    updateField("password", event.target.value)
                  }
                />
                <p className="mt-1 text-xs text-slate-500">
                  Leave blank to use default password: {defaultPasswordPreview}
                </p>
                {showValidationState && passwordValidationError && (
                  <p className="mt-1 text-xs text-red-600">
                    {passwordValidationError}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Address
              </label>
              <input
                className={inputClassName}
                value={form.address}
                onChange={(event) => updateField("address", event.target.value)}
                placeholder="House No., Street, Barangay"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  City
                </label>
                <input
                  className={inputClassName}
                  value={form.city}
                  onChange={(event) => updateField("city", event.target.value)}
                  placeholder="Quezon City"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Province
                </label>
                <input
                  className={inputClassName}
                  value={form.province}
                  onChange={(event) =>
                    updateField("province", event.target.value)
                  }
                  placeholder="Metro Manila"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  ZIP Code
                </label>
                <input
                  className={inputClassName}
                  value={form.zipCode}
                  onChange={(event) =>
                    updateField("zipCode", event.target.value)
                  }
                  placeholder="1100"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Facebook Link (optional)
              </label>
              <input
                className={inputClassName}
                value={form.facebookLink}
                onChange={(event) =>
                  updateField("facebookLink", event.target.value)
                }
                placeholder="https://facebook.com/username"
              />
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={handleClose}
                disabled={isSubmitting}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                onClick={() => setShowValidationState(true)}
                disabled={isSubmitting}
                className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? "Creating..." : "Create Account"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {showMedicalHistoryModal && createdPatient && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-3xl rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-5">
              <div>
                <h3 className="text-base sm:text-lg font-semibold text-slate-900">
                  Add Medical History
                </h3>
                <p className="text-xs text-slate-500">
                  Patient: {createdPatient.first_name || "-"}{" "}
                  {createdPatient.last_name || "-"}
                </p>
              </div>
              <button
                type="button"
                onClick={closeFlowAfterMedicalHistory}
                disabled={isSavingMedicalHistory}
                className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              >
                Skip
              </button>
            </div>

            <div className="max-h-[70vh] overflow-y-auto p-4 sm:p-5 space-y-5">
              {generatedPassword && (
                <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  Temporary password for this patient:{" "}
                  <strong>{generatedPassword}</strong>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Blood Type
                  </label>
                  <select
                    value={medicalForm.bloodType}
                    onChange={(event) =>
                      updateMedicalField("bloodType", event.target.value)
                    }
                    className={`${medicalInputClassName} ${medicalFieldErrors.bloodType ? "!border-red-500 focus:!border-red-500" : ""}`}
                  >
                    <option value="">Select blood type</option>
                    {BLOOD_TYPE_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  {medicalFieldErrors.bloodType && (
                    <p className="mt-1 text-xs text-red-600">
                      {medicalFieldErrors.bloodType}
                    </p>
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Smoking Status
                  </label>
                  <select
                    value={medicalForm.smokingStatus}
                    onChange={(event) =>
                      updateMedicalField("smokingStatus", event.target.value)
                    }
                    className={`${medicalInputClassName} ${medicalFieldErrors.smokingStatus ? "!border-red-500 focus:!border-red-500" : ""}`}
                  >
                    <option value="">Select smoking status</option>
                    {SMOKING_STATUS_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {prettifyEnumLabel(option)}
                      </option>
                    ))}
                  </select>
                  {medicalFieldErrors.smokingStatus && (
                    <p className="mt-1 text-xs text-red-600">
                      {medicalFieldErrors.smokingStatus}
                    </p>
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Alcohol Use
                  </label>
                  <select
                    value={medicalForm.alcoholUse}
                    onChange={(event) =>
                      updateMedicalField("alcoholUse", event.target.value)
                    }
                    className={`${medicalInputClassName} ${medicalFieldErrors.alcoholUse ? "!border-red-500 focus:!border-red-500" : ""}`}
                  >
                    <option value="">Select alcohol use</option>
                    {ALCOHOL_USE_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {prettifyEnumLabel(option)}
                      </option>
                    ))}
                  </select>
                  {medicalFieldErrors.alcoholUse && (
                    <p className="mt-1 text-xs text-red-600">
                      {medicalFieldErrors.alcoholUse}
                    </p>
                  )}
                </div>
              </div>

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
                    ] as [keyof MedicalHistoryFormState, string][]
                  ).map(([field, label]) => (
                    <label
                      key={field}
                      className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={medicalForm[field] as boolean}
                        onChange={(event) =>
                          updateMedicalField(field, event.target.checked)
                        }
                        className="h-4 w-4 rounded border-slate-300 accent-slate-800"
                      />
                      <span className="text-sm text-slate-700">{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(
                  [
                    [
                      "allergyNotes",
                      "Allergies",
                      "List known allergies (separate with commas)",
                    ],
                    [
                      "currentMedications",
                      "Current Medications",
                      "List current medications",
                    ],
                    [
                      "otherConditions",
                      "Other Conditions",
                      "Any other conditions",
                    ],
                    ["pastIllnesses", "Past Illnesses", "Previous illnesses"],
                    [
                      "previousSurgeries",
                      "Previous Surgeries",
                      "Previous surgeries",
                    ],
                    ["generalNotes", "General Notes", "Additional notes"],
                  ] as [keyof MedicalHistoryFormState, string, string][]
                ).map(([field, label, placeholder]) => (
                  <div key={field} className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {label}
                    </label>
                    <textarea
                      rows={2}
                      value={medicalForm[field] as string}
                      onChange={(event) =>
                        updateMedicalField(field, event.target.value)
                      }
                      placeholder={placeholder}
                      className={medicalInputClassName}
                    />
                    {field === "allergyNotes" && (
                      <p className="mt-1 text-xs text-slate-500">
                        Separate multiple allergies with commas (example:
                        Penicillin, Latex, Dust).
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {medicalHistoryError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {medicalHistoryError}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-4 py-3 sm:px-5">
              <button
                type="button"
                onClick={closeFlowAfterMedicalHistory}
                disabled={isSavingMedicalHistory}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
              >
                Skip for now
              </button>
              <button
                type="button"
                onClick={saveMedicalHistory}
                disabled={isSavingMedicalHistory}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-sm text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {isSavingMedicalHistory ? "Saving..." : "Save Medical History"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
