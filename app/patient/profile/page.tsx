"use client";

import Link from "next/link";
import {
  ChangeEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import toast from "react-hot-toast";
import MobilePageShell from "../records/_components/MobilePageShell";
import {
  changePatientPasswordAction,
  deletePatientProfilePhotoAction,
  loadPatientProfileAction,
  submitPatientConsentResponsesAction,
  type ConsentFormWithResponse,
  type MedicalSnapshotRow,
  type PatientProfileRow,
  updatePatientProfileSectionAction,
  uploadPatientProfilePhotoAction,
} from "./actions";

type ProfileTab =
  | "profile"
  | "personal"
  | "contact"
  | "emergency"
  | "medical"
  | "security"
  | "privacy"
  | "quicklinks";

type SaveState = "idle" | "saving" | "saved" | "error";
type ConsentDecision = "accepted" | "declined" | null;

type PatientProfileCacheData = {
  patient: PatientProfileRow;
  medical: MedicalSnapshotRow | null;
  loginEmail: string;
  consentForms: ConsentFormWithResponse[];
};

const PATIENT_PROFILE_CACHE_TTL_MS = 60_000;
const PATIENT_PROFILE_CACHE_INVALIDATED_KEY =
  "patient-profile-cache-invalidated";

let patientProfileCache: {
  data: PatientProfileCacheData;
  fetchedAt: number;
} | null = null;

let patientProfileInFlight: Promise<PatientProfileCacheData> | null = null;

const mergePatientProfileCache = (data: PatientProfileCacheData) => {
  patientProfileCache = {
    data,
    fetchedAt: Date.now(),
  };
};

const isPatientProfileCacheInvalidatedAfter = (fetchedAt: number) => {
  if (typeof window === "undefined") return false;

  const raw = localStorage.getItem(PATIENT_PROFILE_CACHE_INVALIDATED_KEY);
  const ts = raw ? Number(raw) : 0;
  return Number.isFinite(ts) && ts > fetchedAt;
};

const broadcastPatientProfileCacheInvalidation = () => {
  if (typeof window === "undefined") return;
  localStorage.setItem(
    PATIENT_PROFILE_CACHE_INVALIDATED_KEY,
    Date.now().toString(),
  );
};

const TABS: { id: ProfileTab; label: string }[] = [
  { id: "profile", label: "Profile" },
  { id: "personal", label: "Basic Info" },
  { id: "contact", label: "Contact" },
  { id: "emergency", label: "Emergency" },
  { id: "medical", label: "Medical" },
  { id: "security", label: "Security" },
  { id: "privacy", label: "Privacy" },
];

const toTitleCase = (value?: string | null) =>
  String(value || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");

const getFullName = (patient: Partial<PatientProfileRow>) =>
  [patient.first_name, patient.last_name]
    .map((part) => toTitleCase(part))
    .filter(Boolean)
    .join(" ")
    .trim();

const getAge = (dateOfBirth?: string | null) => {
  if (!dateOfBirth) return "-";
  const birth = new Date(dateOfBirth);
  if (Number.isNaN(birth.getTime())) return "-";

  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }

  return age >= 0 ? String(age) : "-";
};

export default function ProfilePage() {
  const [activeTab, setActiveTab] = useState<ProfileTab>("profile");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [patient, setPatient] = useState<PatientProfileRow | null>(null);
  const [medical, setMedical] = useState<MedicalSnapshotRow | null>(null);
  const [loginEmail, setLoginEmail] = useState("");

  const [personalForm, setPersonalForm] = useState({
    first_name: "",
    last_name: "",
    date_of_birth: "",
    gender: "",
    occupation: "",
    religion: "",
  });

  const [contactForm, setContactForm] = useState({
    phone: "",
    email: "",
    address: "",
    city: "",
    province: "",
    zip_code: "",
    facebook_link: "",
  });

  const [emergencyForm, setEmergencyForm] = useState({
    emergency_contact_name: "",
    emergency_contact_number: "",
    emergency_contact_rel: "",
  });

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordVisibility, setPasswordVisibility] = useState({
    currentPassword: false,
    newPassword: false,
    confirmPassword: false,
  });

  const [savePersonalState, setSavePersonalState] = useState<SaveState>("idle");
  const [saveContactState, setSaveContactState] = useState<SaveState>("idle");
  const [saveEmergencyState, setSaveEmergencyState] =
    useState<SaveState>("idle");
  const [passwordState, setPasswordState] = useState<SaveState>("idle");
  const [avatarState, setAvatarState] = useState<SaveState>("idle");
  const [isDeleteAvatarModalOpen, setIsDeleteAvatarModalOpen] =
    useState(false);

  const [sectionMessage, setSectionMessage] = useState<string | null>(null);
  const [consentForms, setConsentForms] = useState<ConsentFormWithResponse[]>(
    [],
  );
  const [consentAnswers, setConsentAnswers] = useState<
    Record<string, ConsentDecision>
  >({});
  const [consentSubmitState, setConsentSubmitState] =
    useState<SaveState>("idle");
  const [consentValidationMessage, setConsentValidationMessage] = useState<
    string | null
  >(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const hasLoadedProfileRef = useRef(false);
  const isAvatarBusy = avatarState === "saving";

  const applyLoadedProfileData = useCallback(
    (data: PatientProfileCacheData) => {
      hasLoadedProfileRef.current = true;

      const castPatient = data.patient;
      setPatient(castPatient);
      setMedical(data.medical);
      setLoginEmail(data.loginEmail || "");
      setConsentForms(data.consentForms || []);
      setConsentAnswers(
        Object.fromEntries(
          (data.consentForms || []).map((form) => [
            form.consent_form_id,
            form.existing_decision,
          ]),
        ),
      );

      setPersonalForm({
        first_name: castPatient.first_name || "",
        last_name: castPatient.last_name || "",
        date_of_birth: castPatient.date_of_birth || "",
        gender: castPatient.gender || "",
        occupation: castPatient.occupation || "",
        religion: castPatient.religion || "",
      });

      setContactForm({
        phone: castPatient.phone || "",
        email: castPatient.email || "",
        address: castPatient.address || "",
        city: castPatient.city || "",
        province: castPatient.province || "",
        zip_code: castPatient.zip_code || "",
        facebook_link: castPatient.facebook_link || "",
      });

      setEmergencyForm({
        emergency_contact_name: castPatient.emergency_contact_name || "",
        emergency_contact_number: castPatient.emergency_contact_number || "",
        emergency_contact_rel: castPatient.emergency_contact_rel || "",
      });
    },
    [],
  );

  const syncProfileCache = useCallback(
    (overrides: Partial<PatientProfileCacheData>) => {
      const current = patientProfileCache?.data;
      if (!current) return;

      mergePatientProfileCache({
        ...current,
        ...overrides,
      });
      broadcastPatientProfileCacheInvalidation();
    },
    [],
  );

  const loadProfileData = useCallback(
    async ({ forceRefresh = false }: { forceRefresh?: boolean } = {}) => {
      const nowTs = Date.now();
      const hasFreshCache =
        !forceRefresh &&
        patientProfileCache &&
        nowTs - patientProfileCache.fetchedAt < PATIENT_PROFILE_CACHE_TTL_MS &&
        !isPatientProfileCacheInvalidatedAfter(patientProfileCache.fetchedAt);

      if (hasFreshCache && patientProfileCache) {
        applyLoadedProfileData(patientProfileCache.data);
        setError(null);
        setLoading(false);
        return;
      }

      const shouldShowLoading = !hasLoadedProfileRef.current;
      if (shouldShowLoading) {
        setLoading(true);
      }
      setError(null);

      try {
        if (!patientProfileInFlight) {
          patientProfileInFlight = (async () => {
            const result = await loadPatientProfileAction();
            if (!result.ok) {
              throw new Error(result.error || "Failed to load profile.");
            }

            return {
              patient: result.data.patient,
              medical: result.data.medical,
              loginEmail: result.data.loginEmail || "",
              consentForms: result.data.consentForms || [],
            };
          })();
        }

        const data = await patientProfileInFlight;
        mergePatientProfileCache(data);
        applyLoadedProfileData(data);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load profile.",
        );
      } finally {
        patientProfileInFlight = null;
        if (shouldShowLoading) {
          setLoading(false);
        }
      }
    },
    [applyLoadedProfileData],
  );

  useEffect(() => {
    if (patientProfileCache) {
      applyLoadedProfileData(patientProfileCache.data);
      setLoading(false);
    }

    void loadProfileData();
  }, [applyLoadedProfileData, loadProfileData]);

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key !== PATIENT_PROFILE_CACHE_INVALIDATED_KEY) {
        return;
      }

      patientProfileCache = null;
      patientProfileInFlight = null;
      void loadProfileData({ forceRefresh: true });
    };

    window.addEventListener("storage", handleStorageChange);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [loadProfileData]);

  const initials = useMemo(() => {
    const first = (personalForm.first_name || "").trim().charAt(0);
    const last = (personalForm.last_name || "").trim().charAt(0);
    return `${first}${last}`.toUpperCase() || "P";
  }, [personalForm.first_name, personalForm.last_name]);

  const fullName = useMemo(() => getFullName(personalForm), [personalForm]);
  const answeredConsentCount = useMemo(
    () =>
      consentForms.filter(
        (form) => consentAnswers[form.consent_form_id] !== null,
      ).length,
    [consentAnswers, consentForms],
  );
  const requiredConsentCount = useMemo(
    () => consentForms.filter((form) => form.is_required).length,
    [consentForms],
  );
  const allRequiredConsentsAnswered = useMemo(
    () =>
      consentForms
        .filter((form) => form.is_required)
        .every((form) => consentAnswers[form.consent_form_id] !== null),
    [consentAnswers, consentForms],
  );

  const occupationMissing = !personalForm.occupation.trim();
  const religionMissing = !personalForm.religion.trim();
  const showBasicInfoErrors = savePersonalState === "error";

  const setConsentDecision = (
    consentFormId: string,
    decision: Exclude<ConsentDecision, null>,
    checked: boolean,
  ) => {
    setConsentValidationMessage(null);
    setConsentAnswers((prev) => ({
      ...prev,
      [consentFormId]: checked ? decision : null,
    }));
  };

  const submitConsentResponses = async () => {
    if (!allRequiredConsentsAnswered) {
      const message =
        "Please answer all required consent forms before submitting.";
      setConsentValidationMessage(message);
      toast.error(message);
      return;
    }

    setConsentSubmitState("saving");
    setConsentValidationMessage(null);

    const responses = consentForms
      .map((form) => ({
        consent_form_id: form.consent_form_id,
        decision: consentAnswers[form.consent_form_id],
      }))
      .filter(
        (
          response,
        ): response is {
          consent_form_id: string;
          decision: Exclude<ConsentDecision, null>;
        } => response.decision !== null,
      );

    const result = await submitPatientConsentResponsesAction({ responses });
    if (!result.ok) {
      setConsentSubmitState("error");
      setConsentValidationMessage(result.error);
      toast.error(result.error || "Failed to submit consent responses.");
      return;
    }

    setConsentForms((prev) => {
      const next = prev.map((form) => ({
        ...form,
        existing_decision:
          consentAnswers[form.consent_form_id] || form.existing_decision,
        responded_at: new Date().toISOString(),
      }));

      syncProfileCache({ consentForms: next });
      return next;
    });
    setConsentSubmitState("saved");
    setConsentValidationMessage(result.data.message);
    toast.success(result.data.message || "Consent responses submitted.");
    setTimeout(() => setConsentSubmitState("idle"), 1200);
  };

  const savePatientFields = async (
    fields: Record<string, string | null>,
    setState: (value: SaveState) => void,
    successMessage: string,
  ) => {
    if (!patient?.patient_id) return;

    setState("saving");
    setSectionMessage(null);

    const result = await updatePatientProfileSectionAction({ fields });
    if (!result.ok) {
      setState("error");
      setSectionMessage(result.error);
      return;
    }

    const castPatient = result.data.patient;
    setPatient(castPatient);
    syncProfileCache({ patient: castPatient });
    setState("saved");
    setSectionMessage(successMessage);
    setTimeout(() => setState("idle"), 1200);
  };

  const onUploadAvatar = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !patient?.patient_id) return;

    setAvatarState("saving");
    setSectionMessage(null);

    const formData = new FormData();
    formData.append("file", file);
    const result = await uploadPatientProfilePhotoAction(formData);

    if (!result.ok) {
      setAvatarState("error");
      setSectionMessage(result.error);
      return;
    }

    setPatient(result.data.patient);
    syncProfileCache({ patient: result.data.patient });
    setAvatarState("saved");
    setSectionMessage("Profile photo updated.");
    setTimeout(() => setAvatarState("idle"), 1200);
  };

  const onDeleteAvatar = async () => {
    if (!patient?.patient_id || !patient.profile_photo_url || isAvatarBusy) {
      return;
    }

    setAvatarState("saving");
    setSectionMessage(null);

    const result = await deletePatientProfilePhotoAction();

    if (!result.ok) {
      setAvatarState("error");
      setSectionMessage(result.error);
      return;
    }

    setPatient(result.data.patient);
    syncProfileCache({ patient: result.data.patient });
    setAvatarState("saved");
    setSectionMessage("Profile photo removed.");
    setTimeout(() => setAvatarState("idle"), 1200);
  };

  const confirmDeleteAvatar = async () => {
    setIsDeleteAvatarModalOpen(false);
    await onDeleteAvatar();
  };

  const onChangePassword = async () => {
    setPasswordState("saving");
    setSectionMessage(null);

    const result = await changePatientPasswordAction({
      currentPassword: passwordForm.currentPassword,
      newPassword: passwordForm.newPassword,
      confirmPassword: passwordForm.confirmPassword,
    });

    if (!result.ok) {
      setPasswordState("error");
      setSectionMessage(result.error);
      return;
    }

    setPasswordForm({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });
    setPasswordState("saved");
    setSectionMessage(result.data.message);
    setTimeout(() => setPasswordState("idle"), 1200);
  };

  if (loading) {
    return (
      <div className="overflow-x-hidden">
        <MobilePageShell
          id="patient-profile-shell"
          className="relative min-h-screen overflow-x-hidden bg-[linear-gradient(160deg,#fffdf3_0%,#f8fbfb_35%,#edf5f5_100%)] p-4 sm:p-6 lg:p-8"
        >
          <div className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-[#ffcd08]/25 blur-3xl" />
          <div className="pointer-events-none absolute -right-20 top-24 h-56 w-56 rounded-full bg-[#045458]/20 blur-3xl" />

          <div className="relative mx-auto w-full min-w-0 max-w-6xl space-y-5 animate-pulse">
            <div>
              <div className="h-8 w-52 rounded bg-slate-200" />
              <div className="mt-2 h-4 w-full max-w-xl rounded bg-slate-100" />
            </div>

            <div className="rounded-3xl border border-[#c8dbdd]/80 bg-white/85 p-3 shadow-[0_18px_44px_-34px_rgba(2,38,40,0.45)] backdrop-blur">
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: 7 }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`h-8 rounded-xl ${idx === 0 ? "w-20 bg-[#045458]/30" : "w-16 bg-slate-100"}`}
                  />
                ))}
              </div>
            </div>

            <div className="h-10 w-full rounded-xl border border-[#c8dbdd] bg-[#ecf7f7]" />

            <section className="rounded-3xl border border-[#c8dbdd]/70 bg-white p-5 shadow-[0_12px_35px_-28px_rgba(4,84,88,0.5)] sm:p-6">
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                <div className="relative">
                  <div className="h-24 w-24 rounded-2xl border border-[#c8dbdd] bg-slate-200" />
                  <div className="absolute -bottom-2 -right-2 h-6 w-14 rounded-lg bg-[#ffcd08]/50" />
                </div>

                <div className="w-full space-y-2">
                  <div className="h-7 w-52 rounded bg-slate-200" />
                  <div className="h-4 w-44 rounded bg-slate-100" />
                  <div className="h-4 w-32 rounded bg-slate-100" />
                  <div className="h-4 w-40 rounded bg-slate-100" />
                </div>
              </div>
            </section>

            <section className="rounded-3xl border border-[#c8dbdd]/70 bg-white p-5 sm:p-6">
              <div className="h-6 w-40 rounded bg-slate-200" />
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-10 rounded-xl border border-slate-200 bg-slate-50"
                  />
                ))}
              </div>
              <div className="mt-4 h-10 w-40 rounded-xl bg-[#045458]/30" />
            </section>
          </div>
        </MobilePageShell>
      </div>
    );
  }

  if (error || !patient) {
    return (
      <div className="overflow-x-hidden">
        <MobilePageShell
          id="patient-profile-shell"
          className="mx-auto w-full max-w-3xl overflow-x-hidden p-4 sm:p-6 lg:p-8"
        >
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            {error || "Unable to load profile."}
          </div>
        </MobilePageShell>
      </div>
    );
  }

  return (
    <div className="overflow-x-hidden">
      <MobilePageShell
        id="patient-profile-shell"
        className="relative min-h-screen overflow-x-hidden bg-[linear-gradient(160deg,#fffdf3_0%,#f8fbfb_35%,#edf5f5_100%)] p-4 sm:p-6 lg:p-8"
      >
        <div className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-[#ffcd08]/25 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 top-24 h-56 w-56 rounded-full bg-[#045458]/20 blur-3xl" />

        <div className="relative mx-auto w-full min-w-0 max-w-6xl space-y-5">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-800 sm:text-3xl">
              My Profile
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Manage your profile, contact details, account security, and quick
              access links.
            </p>
          </div>

          <div className="rounded-3xl border border-[#c8dbdd]/80 bg-white/85 p-3 shadow-[0_18px_44px_-34px_rgba(2,38,40,0.45)] backdrop-blur">
            <div className="flex flex-wrap gap-2">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                    activeTab === tab.id
                      ? "bg-[#045458] text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {sectionMessage ? (
            <div className="rounded-xl border border-[#c8dbdd] bg-[#ecf7f7] p-3 text-sm text-[#045458]">
              {sectionMessage}
            </div>
          ) : null}

                {activeTab === "profile" ? (
                  <section className="rounded-3xl border border-[#c8dbdd]/70 bg-white p-5 shadow-[0_12px_35px_-28px_rgba(4,84,88,0.5)] sm:p-6">
                    <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                      <div className="relative">
                        <div className="h-24 w-24 overflow-hidden rounded-2xl border border-[#c8dbdd] bg-gradient-to-br from-[#045458] to-[#0a6b70] text-2xl font-black text-white">
                          {patient.profile_photo_url ? (
                            <img
                              src={patient.profile_photo_url}
                              alt={fullName || "Patient"}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center">
                              {initials}
                            </div>
                          )}
                        </div>
                        <div className="absolute -bottom-2 -right-2 flex gap-1">
                          <button
                            type="button"
                            onClick={() => avatarInputRef.current?.click()}
                            disabled={isAvatarBusy}
                            className={`rounded-lg px-2 py-1 text-[10px] font-bold text-slate-800 transition ${
                              isAvatarBusy
                                ? "cursor-not-allowed bg-[#ffcd08]/70"
                                : "bg-[#ffcd08] hover:bg-[#ffd640]"
                            }`}
                          >
                            Upload
                          </button>
                          {patient.profile_photo_url ? (
                            <button
                              type="button"
                              onClick={() => setIsDeleteAvatarModalOpen(true)}
                              disabled={isAvatarBusy}
                              className={`rounded-lg px-2 py-1 text-[10px] font-bold text-rose-700 transition ${
                                isAvatarBusy
                                  ? "cursor-not-allowed bg-rose-100"
                                  : "bg-rose-50 hover:bg-rose-100"
                              }`}
                            >
                              Remove
                            </button>
                          ) : null}
                        </div>
                        <input
                          ref={avatarInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={onUploadAvatar}
                          disabled={isAvatarBusy}
                        />
                      </div>

                      <div className="space-y-1">
                        <h2 className="text-xl font-black text-slate-800">
                          {fullName || "-"}
                        </h2>
                        <p className="text-sm text-slate-600">
                          Patient ID:{" "}
                          <span className="font-semibold">
                            {patient.display_id || "-"}
                          </span>
                        </p>
                        <p className="text-sm text-slate-600">
                          Age:{" "}
                          <span className="font-semibold">
                            {getAge(personalForm.date_of_birth)}
                          </span>
                        </p>
                        <p className="text-sm text-slate-600">
                          Avatar upload status:{" "}
                          <span className="font-semibold">{avatarState}</span>
                        </p>
                      </div>
                    </div>
                  </section>
                ) : null}

                {activeTab === "personal" ? (
                  <section className="rounded-3xl border border-[#c8dbdd]/70 bg-white p-5 sm:p-6">
                    <h3 className="text-lg font-black text-slate-800">
                      Basic Personal Info
                    </h3>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <input
                        value={personalForm.first_name}
                        onChange={(e) =>
                          setPersonalForm((prev) => ({
                            ...prev,
                            first_name: e.target.value,
                          }))
                        }
                        placeholder="First name"
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-500"
                      />
                      <input
                        value={personalForm.last_name}
                        onChange={(e) =>
                          setPersonalForm((prev) => ({
                            ...prev,
                            last_name: e.target.value,
                          }))
                        }
                        placeholder="Last name"
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-500"
                      />
                      <input
                        type="date"
                        value={personalForm.date_of_birth}
                        onChange={(e) =>
                          setPersonalForm((prev) => ({
                            ...prev,
                            date_of_birth: e.target.value,
                          }))
                        }
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-500"
                      />
                      <select
                        value={personalForm.gender}
                        onChange={(e) =>
                          setPersonalForm((prev) => ({
                            ...prev,
                            gender: e.target.value,
                          }))
                        }
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-500"
                      >
                        <option value="">Select gender</option>
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                        <option value="other">Other</option>
                        <option value="prefer_not_to_say">Prefer not to say</option>
                      </select>
                      <input
                        value={personalForm.occupation}
                        onChange={(e) =>
                          setPersonalForm((prev) => ({
                            ...prev,
                            occupation: e.target.value,
                          }))
                        }
                        placeholder="Occupation (required)"
                        className={`rounded-xl border bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-500 ${
                          showBasicInfoErrors && occupationMissing
                            ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-200"
                            : "border-slate-200"
                        }`}
                      />
                      <input
                        value={personalForm.religion}
                        onChange={(e) =>
                          setPersonalForm((prev) => ({
                            ...prev,
                            religion: e.target.value,
                          }))
                        }
                        placeholder="Religion (required)"
                        className={`rounded-xl border bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-500 ${
                          showBasicInfoErrors && religionMissing
                            ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-200"
                            : "border-slate-200"
                        }`}
                      />
                    </div>
                    <div className="mt-4">
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            !personalForm.occupation.trim() ||
                            !personalForm.religion.trim()
                          ) {
                            setSavePersonalState("error");
                            setSectionMessage(
                              "Occupation and religion are required.",
                            );
                            return;
                          }

                          void savePatientFields(
                            {
                              first_name: personalForm.first_name || null,
                              last_name: personalForm.last_name || null,
                              date_of_birth: personalForm.date_of_birth || null,
                              gender: personalForm.gender || null,
                              occupation: personalForm.occupation || null,
                              religion: personalForm.religion || null,
                            },
                            setSavePersonalState,
                            "Personal info updated.",
                          );
                        }}
                        className="rounded-xl bg-[#045458] px-4 py-2 text-sm font-bold text-white"
                      >
                        {savePersonalState === "saving"
                          ? "Saving..."
                          : "Save Basic Info"}
                      </button>
                    </div>
                  </section>
                ) : null}

                {activeTab === "contact" ? (
                  <section className="rounded-3xl border border-[#c8dbdd]/70 bg-white p-5 sm:p-6">
                    <h3 className="text-lg font-black text-slate-800">Contact Info</h3>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <input
                        value={contactForm.phone}
                        onChange={(e) =>
                          setContactForm((prev) => ({ ...prev, phone: e.target.value }))
                        }
                        placeholder="Mobile number"
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-500"
                      />
                      <input
                        value={contactForm.email}
                        onChange={(e) =>
                          setContactForm((prev) => ({ ...prev, email: e.target.value }))
                        }
                        placeholder="Contact email"
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-500"
                      />
                      <input
                        value={contactForm.address}
                        onChange={(e) =>
                          setContactForm((prev) => ({
                            ...prev,
                            address: e.target.value,
                          }))
                        }
                        placeholder="Address"
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-500 sm:col-span-2"
                      />
                      <input
                        value={contactForm.city}
                        onChange={(e) =>
                          setContactForm((prev) => ({ ...prev, city: e.target.value }))
                        }
                        placeholder="City"
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-500"
                      />
                      <input
                        value={contactForm.province}
                        onChange={(e) =>
                          setContactForm((prev) => ({
                            ...prev,
                            province: e.target.value,
                          }))
                        }
                        placeholder="Province"
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-500"
                      />
                      <input
                        value={contactForm.zip_code}
                        onChange={(e) =>
                          setContactForm((prev) => ({
                            ...prev,
                            zip_code: e.target.value,
                          }))
                        }
                        placeholder="ZIP code"
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-500"
                      />
                      <input
                        value={contactForm.facebook_link}
                        onChange={(e) =>
                          setContactForm((prev) => ({
                            ...prev,
                            facebook_link: e.target.value,
                          }))
                        }
                        placeholder="Facebook profile link"
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-500 sm:col-span-2"
                      />
                    </div>
                    <div className="mt-4">
                      <button
                        type="button"
                        onClick={() =>
                          void savePatientFields(
                            {
                              phone: contactForm.phone || null,
                              email: contactForm.email || null,
                              address: contactForm.address || null,
                              city: contactForm.city || null,
                              province: contactForm.province || null,
                              zip_code: contactForm.zip_code || null,
                              facebook_link: contactForm.facebook_link || null,
                            },
                            setSaveContactState,
                            "Contact info updated.",
                          )
                        }
                        className="rounded-xl bg-[#045458] px-4 py-2 text-sm font-bold text-white"
                      >
                        {saveContactState === "saving"
                          ? "Saving..."
                          : "Save Contact Info"}
                      </button>
                    </div>
                  </section>
                ) : null}

                {activeTab === "emergency" ? (
                  <section className="rounded-3xl border border-[#c8dbdd]/70 bg-white p-5 sm:p-6">
                    <h3 className="text-lg font-black text-slate-800">
                      Emergency Contact
                    </h3>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <input
                        value={emergencyForm.emergency_contact_name}
                        onChange={(e) =>
                          setEmergencyForm((prev) => ({
                            ...prev,
                            emergency_contact_name: e.target.value,
                          }))
                        }
                        placeholder="Emergency contact name"
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-500"
                      />
                      <input
                        value={emergencyForm.emergency_contact_rel}
                        onChange={(e) =>
                          setEmergencyForm((prev) => ({
                            ...prev,
                            emergency_contact_rel: e.target.value,
                          }))
                        }
                        placeholder="Relationship"
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-500"
                      />
                      <input
                        value={emergencyForm.emergency_contact_number}
                        onChange={(e) =>
                          setEmergencyForm((prev) => ({
                            ...prev,
                            emergency_contact_number: e.target.value,
                          }))
                        }
                        placeholder="Emergency contact number"
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-500"
                      />
                    </div>
                    <div className="mt-4">
                      <button
                        type="button"
                        onClick={() =>
                          void savePatientFields(
                            {
                              emergency_contact_name:
                                emergencyForm.emergency_contact_name || null,
                              emergency_contact_number:
                                emergencyForm.emergency_contact_number || null,
                              emergency_contact_rel:
                                emergencyForm.emergency_contact_rel || null,
                            },
                            setSaveEmergencyState,
                            "Emergency contact updated.",
                          )
                        }
                        className="rounded-xl bg-[#045458] px-4 py-2 text-sm font-bold text-white"
                      >
                        {saveEmergencyState === "saving"
                          ? "Saving..."
                          : "Save Emergency Contact"}
                      </button>
                    </div>
                  </section>
                ) : null}

                {activeTab === "medical" ? (
                  <section className="rounded-3xl border border-[#c8dbdd]/70 bg-white p-5 sm:p-6">
                    <h3 className="text-lg font-black text-slate-800">
                      Medical Snapshot
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      Read-only overview from your medical history record.
                    </p>

                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <div className="rounded-xl border border-slate-200 p-3">
                        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                          Blood Type
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-800">
                          {medical?.blood_type || "Not provided"}
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-200 p-3">
                        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                          Allergies
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-800">
                          {medical?.allergies?.length
                            ? medical.allergies.join(", ")
                            : "No recorded allergies"}
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-200 p-3 sm:col-span-2">
                        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                          Current Medications
                        </p>
                        <p className="mt-1 text-sm text-slate-700">
                          {medical?.current_medications || "No medications recorded."}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {medical?.has_diabetes ? (
                        <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">
                          Diabetes
                        </span>
                      ) : null}
                      {medical?.has_hypertension ? (
                        <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">
                          Hypertension
                        </span>
                      ) : null}
                      {medical?.has_heart_disease ? (
                        <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">
                          Heart Disease
                        </span>
                      ) : null}
                      {medical?.has_bleeding_disorder ? (
                        <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">
                          Bleeding Disorder
                        </span>
                      ) : null}
                      {medical?.has_allergies ? (
                        <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">
                          Allergies
                        </span>
                      ) : null}
                      {medical?.is_pregnant ? (
                        <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
                          Pregnant
                        </span>
                      ) : null}
                      {!medical?.has_diabetes &&
                      !medical?.has_hypertension &&
                      !medical?.has_heart_disease &&
                      !medical?.has_bleeding_disorder &&
                      !medical?.has_allergies &&
                      !medical?.is_pregnant ? (
                        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                          No flagged conditions
                        </span>
                      ) : null}
                    </div>

                    <p className="mt-4 text-xs text-slate-500">
                      Last updated:{" "}
                      {medical?.updated_at
                        ? new Date(medical.updated_at).toLocaleString()
                        : "Never"}
                    </p>
                  </section>
                ) : null}

                {activeTab === "security" ? (
                  <section className="rounded-3xl border border-[#c8dbdd]/70 bg-white p-5 sm:p-6">
                    <h3 className="text-lg font-black text-slate-800">
                      Account & Security
                    </h3>
                    <div className="mt-4 rounded-xl border border-slate-200 p-3">
                      <p className="text-xs font-bold uppercase tracking-wide text-slate-700">
                        Login Email
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-800">
                        {loginEmail || "Not available"}
                      </p>
                    </div>

                    <div className="mt-4 grid gap-3">
                      <div className="relative">
                        <input
                          type={passwordVisibility.currentPassword ? "text" : "password"}
                          value={passwordForm.currentPassword}
                          onChange={(e) =>
                            setPasswordForm((prev) => ({
                              ...prev,
                              currentPassword: e.target.value,
                            }))
                          }
                          placeholder="Current password"
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 pr-10 text-sm text-slate-800 placeholder:text-slate-500"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setPasswordVisibility((prev) => ({
                              ...prev,
                              currentPassword: !prev.currentPassword,
                            }))
                          }
                          className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-700"
                          aria-label={
                            passwordVisibility.currentPassword
                              ? "Hide current password"
                              : "Show current password"
                          }
                        >
                          {passwordVisibility.currentPassword ? <FaEyeSlash /> : <FaEye />}
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          type={passwordVisibility.newPassword ? "text" : "password"}
                          value={passwordForm.newPassword}
                          onChange={(e) =>
                            setPasswordForm((prev) => ({
                              ...prev,
                              newPassword: e.target.value,
                            }))
                          }
                          placeholder="New password"
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 pr-10 text-sm text-slate-800 placeholder:text-slate-500"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setPasswordVisibility((prev) => ({
                              ...prev,
                              newPassword: !prev.newPassword,
                            }))
                          }
                          className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-700"
                          aria-label={
                            passwordVisibility.newPassword
                              ? "Hide new password"
                              : "Show new password"
                          }
                        >
                          {passwordVisibility.newPassword ? <FaEyeSlash /> : <FaEye />}
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          type={passwordVisibility.confirmPassword ? "text" : "password"}
                          value={passwordForm.confirmPassword}
                          onChange={(e) =>
                            setPasswordForm((prev) => ({
                              ...prev,
                              confirmPassword: e.target.value,
                            }))
                          }
                          placeholder="Confirm new password"
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 pr-10 text-sm text-slate-800 placeholder:text-slate-500"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setPasswordVisibility((prev) => ({
                              ...prev,
                              confirmPassword: !prev.confirmPassword,
                            }))
                          }
                          className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-700"
                          aria-label={
                            passwordVisibility.confirmPassword
                              ? "Hide confirm password"
                              : "Show confirm password"
                          }
                        >
                          {passwordVisibility.confirmPassword ? <FaEyeSlash /> : <FaEye />}
                        </button>
                      </div>
                    </div>

                    <div className="mt-4">
                      <button
                        type="button"
                        onClick={() => void onChangePassword()}
                        className="rounded-xl bg-[#045458] px-4 py-2 text-sm font-bold text-white"
                      >
                        {passwordState === "saving" ? "Updating..." : "Change Password"}
                      </button>
                    </div>
                  </section>
                ) : null}

                {activeTab === "privacy" ? (
                  <section className="rounded-3xl border border-[#c8dbdd]/70 bg-white p-5 sm:p-6">
                    <h3 className="text-lg font-black text-slate-800">
                      Privacy & Consent
                    </h3>
                    <div className="mt-4 rounded-xl border border-slate-200 p-3">
                      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                        Data Privacy Consent
                      </p>
                      <p className="mt-1 text-sm font-semibold text-emerald-700">
                        Accepted
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Account created on{" "}
                        {patient.created_at
                          ? new Date(patient.created_at).toLocaleDateString()
                          : "-"}
                      </p>
                    </div>

                    <div className="mt-5 rounded-xl border border-[#c8dbdd] bg-[#f6fbfb] px-4 py-3">
                      <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#045458]/80">
                        Mock Consent Forms
                      </p>
                      <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                        These forms are now loaded from the database. Required forms
                        must be answered before submission.
                      </p>
                      <p className="mt-2 text-xs font-semibold text-slate-700">
                        Answered: {answeredConsentCount}/{consentForms.length}
                        {requiredConsentCount > 0
                          ? ` · Required: ${requiredConsentCount}`
                          : ""}
                      </p>
                    </div>

                    <div className="mt-4 grid gap-4 lg:grid-cols-2">
                      {consentForms.map((form) => (
                        <article
                          key={form.consent_form_id}
                          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h4 className="text-sm font-black text-slate-800 sm:text-base">
                              {form.title}
                            </h4>
                            <span
                              className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
                                form.is_required
                                  ? "bg-rose-50 text-rose-700"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {form.is_required ? "Required" : "Optional"}
                            </span>
                          </div>

                          <p className="mt-2 text-xs font-semibold text-[#045458] sm:text-sm">
                            Version: {form.version.version_label}
                          </p>
                          <p className="mt-2 text-xs text-slate-600 sm:text-sm">
                            {form.description || "No description provided."}
                          </p>

                          <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50 p-3">
                            <p className="line-clamp-4 text-xs text-slate-600">
                              {form.version.content_markdown}
                            </p>
                          </div>

                          <div className="mt-4 flex gap-2">
                            <label className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                              <input
                                type="checkbox"
                                checked={consentAnswers[form.consent_form_id] === "accepted"}
                                onChange={(event) =>
                                  setConsentDecision(
                                    form.consent_form_id,
                                    "accepted",
                                    event.target.checked,
                                  )
                                }
                                className="h-3.5 w-3.5 rounded border-emerald-300 text-emerald-600"
                              />
                              Accept
                            </label>

                            <label className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                              <input
                                type="checkbox"
                                checked={consentAnswers[form.consent_form_id] === "declined"}
                                onChange={(event) =>
                                  setConsentDecision(
                                    form.consent_form_id,
                                    "declined",
                                    event.target.checked,
                                  )
                                }
                                className="h-3.5 w-3.5 rounded border-rose-300 text-rose-600"
                              />
                              Decline
                            </label>
                          </div>

                          <p className="mt-3 text-[11px] text-slate-500">
                            {form.responded_at
                              ? `Responded on ${new Date(form.responded_at).toLocaleString()}`
                              : "Not yet responded"}
                          </p>
                        </article>
                      ))}
                    </div>

                    {consentValidationMessage ? (
                      <p className="mt-4 text-sm text-rose-600">{consentValidationMessage}</p>
                    ) : null}

                    <div className="mt-5">
                      <button
                        type="button"
                        onClick={() => void submitConsentResponses()}
                        disabled={consentSubmitState === "saving" || consentForms.length === 0}
                        className="rounded-xl bg-[#045458] px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {consentSubmitState === "saving"
                          ? "Submitting..."
                          : "Submit Consent Responses"}
                      </button>
                    </div>
                  </section>
                ) : null}
              </div>
            </MobilePageShell>
            {isDeleteAvatarModalOpen ? (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
                <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
                  <h3 className="text-base font-black text-slate-900">
                    Remove profile photo?
                  </h3>
                  <p className="mt-2 text-sm text-slate-600">
                    This will remove your current profile photo from the
                    account.
                  </p>
                  <div className="mt-4 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsDeleteAvatarModalOpen(false)}
                      disabled={isAvatarBusy}
                      className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void confirmDeleteAvatar()}
                      disabled={isAvatarBusy}
                      className="inline-flex h-9 items-center justify-center rounded-lg bg-rose-600 px-4 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        );
}
