"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import CreateStaffAccountCard from "./CreateStaffAccountCard";

type DoctorSettingsProfile = {
  email: string;
  role: "doctor" | "receptionist" | "patient";
  userDisplayId: string;
  staffDisplayId: string;
  firstName: string;
  lastName: string;
  phone: string;
  specialization: string;
  licenseNumber: string;
  scheduleLabel: string;
  availableDays: string[];
  profilePhotoUrl: string | null;
};

type SettingsPreferences = {
  emailNotifications: boolean;
  appointmentReminders: boolean;
  compactTables: boolean;
};

const PREFERENCES_STORAGE_KEY = "doctor-settings-preferences";
const DOCTOR_SETTINGS_CACHE_TTL_MS = 60_000;
const DOCTOR_SETTINGS_CACHE_INVALIDATED_KEY =
  "doctor-settings-cache-invalidated";

const doctorSettingsCache = new Map<
  string,
  {
    data: DoctorSettingsProfile;
    fetchedAt: number;
  }
>();
const doctorSettingsRequestInFlight = new Map<
  string,
  Promise<DoctorSettingsProfile>
>();

function mergeDoctorSettingsCache(
  cacheKey: string,
  data: DoctorSettingsProfile,
) {
  doctorSettingsCache.set(cacheKey, {
    data,
    fetchedAt: Date.now(),
  });
}

function isDoctorSettingsCacheInvalidatedAfter(fetchedAt: number) {
  if (typeof window === "undefined") {
    return false;
  }

  const raw = localStorage.getItem(DOCTOR_SETTINGS_CACHE_INVALIDATED_KEY);
  const ts = raw ? Number(raw) : 0;
  return Number.isFinite(ts) && ts > fetchedAt;
}

function notifyDoctorSettingsCacheInvalidated() {
  if (typeof window !== "undefined") {
    localStorage.setItem(
      DOCTOR_SETTINGS_CACHE_INVALIDATED_KEY,
      Date.now().toString(),
    );
  }
}

async function fetchDoctorSettingsProfile(): Promise<DoctorSettingsProfile> {
  const response = await fetch("/api/doctor/settings", {
    method: "GET",
    cache: "no-store",
  });

  const payload = (await response.json()) as {
    success?: boolean;
    data?: DoctorSettingsProfile;
    error?: string;
  };

  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.error || "Failed to fetch doctor settings.");
  }

  return payload.data;
}

export default function DoctorSettingsClient({
  initialProfile,
  isAdminDoctor,
}: {
  initialProfile: DoctorSettingsProfile;
  isAdminDoctor: boolean;
}) {
  const cacheKey = useMemo(
    () => `doctor-settings|${initialProfile.userDisplayId}`,
    [initialProfile.userDisplayId],
  );

  const [profile, setProfile] =
    useState<DoctorSettingsProfile>(initialProfile);
  const [firstName, setFirstName] = useState(initialProfile.firstName);
  const [lastName, setLastName] = useState(initialProfile.lastName);
  const [phone, setPhone] = useState(initialProfile.phone);
  const [isRefreshingProfile, setIsRefreshingProfile] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isDeletingPhoto, setIsDeletingPhoto] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const [preferences, setPreferences] = useState<SettingsPreferences>({
    emailNotifications: true,
    appointmentReminders: true,
    compactTables: false,
  });

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<SettingsPreferences>;
      setPreferences((prev) => ({ ...prev, ...parsed }));
    } catch {
      // Ignore invalid local storage values.
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify(preferences),
    );
  }, [preferences]);

  useEffect(() => {
    // Keep SSR snapshot as hydration source of truth before cache reads.
    mergeDoctorSettingsCache(cacheKey, initialProfile);
  }, [cacheKey, initialProfile]);

  const applyProfile = useCallback((nextProfile: DoctorSettingsProfile) => {
    setProfile(nextProfile);
    setFirstName(nextProfile.firstName);
    setLastName(nextProfile.lastName);
    setPhone(nextProfile.phone);
  }, []);

  const loadProfile = useCallback(
    async (options?: { forceRefresh?: boolean }) => {
      const forceRefresh = options?.forceRefresh === true;
      const cached = doctorSettingsCache.get(cacheKey);
      const hasFreshCache =
        !forceRefresh &&
        !!cached &&
        Date.now() - cached.fetchedAt < DOCTOR_SETTINGS_CACHE_TTL_MS &&
        !isDoctorSettingsCacheInvalidatedAfter(cached.fetchedAt);

      if (hasFreshCache && cached) {
        applyProfile(cached.data);
        return;
      }

      try {
        setIsRefreshingProfile(true);

        if (!doctorSettingsRequestInFlight.has(cacheKey)) {
          const request = fetchDoctorSettingsProfile().finally(() => {
            doctorSettingsRequestInFlight.delete(cacheKey);
          });

          doctorSettingsRequestInFlight.set(cacheKey, request);
        }

        const nextProfile = await doctorSettingsRequestInFlight.get(cacheKey)!;
        mergeDoctorSettingsCache(cacheKey, nextProfile);
        applyProfile(nextProfile);
      } catch {
        // Keep existing profile view if refresh fails.
      } finally {
        setIsRefreshingProfile(false);
      }
    },
    [applyProfile, cacheKey],
  );

  const renderOverviewValue = (value: string) => {
    if (!isRefreshingProfile) {
      return <>{value}</>;
    }

    return (
      <span className="block h-5 w-28 animate-pulse rounded bg-slate-200" />
    );
  };

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key !== DOCTOR_SETTINGS_CACHE_INVALIDATED_KEY) {
        return;
      }

      doctorSettingsCache.delete(cacheKey);
      doctorSettingsRequestInFlight.delete(cacheKey);
      void loadProfile({ forceRefresh: true });
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [cacheKey, loadProfile]);

  const availableDaysLabel = useMemo(() => {
    if (profile.availableDays.length === 0) {
      return "No days set";
    }
    return profile.availableDays.join(", ");
  }, [profile.availableDays]);

  async function handleSaveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!firstName.trim() || !lastName.trim()) {
      toast.error("First name and last name are required");
      return;
    }

    if (!/^\d{11}$/.test(phone.trim())) {
      toast.error("Phone must be exactly 11 digits");
      return;
    }

    setIsSavingProfile(true);

    try {
      const response = await fetch("/api/doctor/settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phone: phone.trim(),
        }),
      });

      const payload = await response.json();

      if (!response.ok || !payload?.success) {
        toast.error(payload?.error || "Failed to update profile");
        return;
      }

      const nextProfile: DoctorSettingsProfile = {
        ...profile,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
      };

      mergeDoctorSettingsCache(cacheKey, nextProfile);
      applyProfile(nextProfile);
      notifyDoctorSettingsCacheInvalidated();
      toast.success(payload?.message || "Profile updated successfully");
    } catch {
      toast.error("Unexpected error while saving profile");
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function handleChangePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.error("Please fill out all password fields");
      return;
    }

    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters");
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error("New password and confirmation do not match");
      return;
    }

    if (newPassword === currentPassword) {
      toast.error("New password must be different from current password");
      return;
    }

    setIsChangingPassword(true);

    try {
      const response = await fetch("/api/doctor/settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      const payload = await response.json();

      if (!response.ok || !payload?.success) {
        toast.error(payload?.error || "Failed to update password");
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success(payload?.message || "Password updated successfully");
    } catch {
      toast.error("Unexpected error while changing password");
    } finally {
      setIsChangingPassword(false);
    }
  }

  async function handleUploadProfilePhoto(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    if (isUploadingPhoto) {
      event.target.value = "";
      return;
    }

    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Only image files are allowed");
      event.target.value = "";
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    setIsUploadingPhoto(true);

    try {
      const response = await fetch("/api/doctor/settings", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json()) as {
        success?: boolean;
        message?: string;
        error?: string;
        data?: {
          profilePhotoUrl?: string | null;
        };
      };

      if (!response.ok || !payload?.success) {
        toast.error(payload?.error || "Failed to upload profile photo");
        return;
      }

      const nextProfile: DoctorSettingsProfile = {
        ...profile,
        profilePhotoUrl: payload.data?.profilePhotoUrl || null,
      };

      mergeDoctorSettingsCache(cacheKey, nextProfile);
      applyProfile(nextProfile);
      notifyDoctorSettingsCacheInvalidated();
      toast.success(payload?.message || "Profile photo updated successfully");
    } catch {
      toast.error("Unexpected error while uploading photo");
    } finally {
      setIsUploadingPhoto(false);
      event.target.value = "";
    }
  }

  async function handleDeleteProfilePhoto() {
    if (!profile.profilePhotoUrl || isDeletingPhoto || isUploadingPhoto) {
      return;
    }

    setIsDeletingPhoto(true);

    try {
      const response = await fetch("/api/doctor/settings", {
        method: "DELETE",
      });

      const payload = (await response.json()) as {
        success?: boolean;
        message?: string;
        error?: string;
        data?: {
          profilePhotoUrl?: string | null;
        };
      };

      if (!response.ok || !payload?.success) {
        toast.error(payload?.error || "Failed to remove profile photo");
        return;
      }

      const nextProfile: DoctorSettingsProfile = {
        ...profile,
        profilePhotoUrl: payload.data?.profilePhotoUrl || null,
      };

      mergeDoctorSettingsCache(cacheKey, nextProfile);
      applyProfile(nextProfile);
      notifyDoctorSettingsCacheInvalidated();
      toast.success(payload?.message || "Profile photo removed successfully");
    } catch {
      toast.error("Unexpected error while removing photo");
    } finally {
      setIsDeletingPhoto(false);
    }
  }

  async function confirmDeleteProfilePhoto() {
    setIsDeleteModalOpen(false);
    await handleDeleteProfilePhoto();
  }

  function togglePreference(key: keyof SettingsPreferences) {
    setPreferences((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3 sm:px-6">
          <h2 className="text-base sm:text-lg font-semibold text-slate-900">
            Profile Photo
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Upload a clear profile picture for your dashboard header.
          </p>
        </div>

        <div className="p-4 sm:p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="h-16 w-16 overflow-hidden rounded-full border border-slate-200 bg-slate-100">
              {profile.profilePhotoUrl ? (
                <img
                  src={profile.profilePhotoUrl}
                  alt="Doctor profile"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-lg font-semibold text-slate-500">
                  {String(profile.firstName || "D")
                    .charAt(0)
                    .toUpperCase()}
                </div>
              )}
            </div>

            <div>
              <p className="text-sm font-medium text-slate-900">
                {profile.firstName || "Doctor"} {profile.lastName || ""}
              </p>
              <p className="text-xs text-slate-500">JPG, PNG, or WEBP</p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <label
              htmlFor={
                isUploadingPhoto || isDeletingPhoto
                  ? undefined
                  : "doctor-profile-photo-input"
              }
              className={`inline-flex h-10 items-center justify-center rounded-lg px-4 text-sm font-medium text-white transition-colors ${
                isUploadingPhoto || isDeletingPhoto
                  ? "cursor-not-allowed bg-blue-400 opacity-70 pointer-events-none"
                  : "cursor-pointer bg-blue-600 hover:bg-blue-700"
              }`}
            >
              {isUploadingPhoto ? "Uploading..." : "Upload Photo"}
            </label>
            <button
              type="button"
              onClick={() => setIsDeleteModalOpen(true)}
              disabled={
                !profile.profilePhotoUrl || isDeletingPhoto || isUploadingPhoto
              }
              className={`inline-flex h-10 items-center justify-center rounded-lg px-4 text-sm font-medium transition-colors ${
                !profile.profilePhotoUrl || isDeletingPhoto || isUploadingPhoto
                  ? "cursor-not-allowed bg-rose-100 text-rose-300"
                  : "bg-rose-50 text-rose-700 hover:bg-rose-100"
              }`}
            >
              {isDeletingPhoto ? "Removing..." : "Remove Photo"}
            </button>
            <input
              id="doctor-profile-photo-input"
              type="file"
              accept="image/*"
              onChange={handleUploadProfilePhoto}
              disabled={isUploadingPhoto || isDeletingPhoto}
              className="hidden"
            />
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3 sm:px-6">
          <h2 className="text-base sm:text-lg font-semibold text-slate-900">
            Account Overview
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Basic information and professional details for your account.
          </p>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Email
            </p>
            <p className="text-sm sm:text-base font-medium text-slate-900 mt-1 break-all">
              {renderOverviewValue(profile.email)}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Role
            </p>
            <p className="text-sm sm:text-base font-medium text-slate-900 mt-1 capitalize">
              {renderOverviewValue(profile.role)}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              User ID
            </p>
            <p className="text-sm sm:text-base font-medium text-slate-900 mt-1">
              {renderOverviewValue(profile.userDisplayId)}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Doctor ID
            </p>
            <p className="text-sm sm:text-base font-medium text-slate-900 mt-1">
              {renderOverviewValue(profile.staffDisplayId)}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Specialization
            </p>
            <p className="text-sm sm:text-base font-medium text-slate-900 mt-1">
              {renderOverviewValue(profile.specialization)}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              License Number
            </p>
            <p className="text-sm sm:text-base font-medium text-slate-900 mt-1">
              {renderOverviewValue(profile.licenseNumber)}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Clinic Schedule
            </p>
            <p className="text-sm sm:text-base font-medium text-slate-900 mt-1">
              {renderOverviewValue(profile.scheduleLabel)}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Available Days
            </p>
            <p className="text-sm sm:text-base font-medium text-slate-900 mt-1">
              {renderOverviewValue(availableDaysLabel)}
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3 sm:px-6">
          <h2 className="text-base sm:text-lg font-semibold text-slate-900">
            Profile Settings
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Update your personal profile information.
          </p>
        </div>

        <form onSubmit={handleSaveProfile} className="p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                First Name
              </label>
              <input
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-200 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Last Name
              </label>
              <input
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-200 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Phone (11 digits)
            </label>
            <input
              value={phone}
              onChange={(event) =>
                setPhone(event.target.value.replace(/\D/g, "").slice(0, 11))
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-200 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSavingProfile}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isSavingProfile ? "Saving..." : "Save Profile"}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3 sm:px-6">
          <h2 className="text-base sm:text-lg font-semibold text-slate-900">
            Security
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Change your account password securely.
          </p>
        </div>

        <form
          onSubmit={handleChangePassword}
          className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-2 gap-4"
        >
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Current Password
            </label>
            <input
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-200 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              New Password
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-200 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Confirm New Password
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-200 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
            />
          </div>

          <div className="flex items-end justify-end">
            <button
              type="submit"
              disabled={isChangingPassword}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isChangingPassword ? "Updating..." : "Update Password"}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3 sm:px-6">
          <h2 className="text-base sm:text-lg font-semibold text-slate-900">
            Preferences
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Personalize your dashboard behavior on this device.
          </p>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => togglePreference("emailNotifications")}
            className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm"
          >
            <span className="font-medium text-slate-700">
              Email Notifications
            </span>
            <span className="text-slate-900 font-semibold">
              {preferences.emailNotifications ? "On" : "Off"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => togglePreference("appointmentReminders")}
            className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm"
          >
            <span className="font-medium text-slate-700">
              Appointment Reminders
            </span>
            <span className="text-slate-900 font-semibold">
              {preferences.appointmentReminders ? "On" : "Off"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => togglePreference("compactTables")}
            className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm sm:col-span-2"
          >
            <span className="font-medium text-slate-700">
              Compact Table Density
            </span>
            <span className="text-slate-900 font-semibold">
              {preferences.compactTables ? "On" : "Off"}
            </span>
          </button>
        </div>
      </section>

      {isAdminDoctor ? (
        <section className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="border-b border-slate-200 px-4 py-3 sm:px-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-slate-900">
                Admin Actions
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Create additional staff accounts directly from settings.
              </p>
            </div>
            <CreateStaffAccountCard />
          </div>
        </section>
      ) : null}
      {isDeleteModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              Remove profile photo?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              This will remove your current profile photo from the account.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                disabled={isDeletingPhoto}
                className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmDeleteProfilePhoto()}
                disabled={isDeletingPhoto}
                className="inline-flex h-9 items-center justify-center rounded-lg bg-rose-600 px-4 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isDeletingPhoto ? "Removing..." : "Remove"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
