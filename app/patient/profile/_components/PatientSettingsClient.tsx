"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";

type PatientSettingsProfile = {
  userDisplayId: string;
  patientDisplayId: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  dateOfBirth: string;
  gender: string;
  address: string;
  city: string;
  province: string;
  zipCode: string;
  facebookLink: string;
};

type SettingsPreferences = {
  emailNotifications: boolean;
  appointmentReminders: boolean;
  smsReminders: boolean;
};

const PREFERENCES_STORAGE_KEY = "patient-settings-preferences";

export default function PatientSettingsClient({
  initialProfile,
}: {
  initialProfile: PatientSettingsProfile;
}) {
  const [firstName, setFirstName] = useState(initialProfile.firstName);
  const [lastName, setLastName] = useState(initialProfile.lastName);
  const [phone, setPhone] = useState(initialProfile.phone);
  const [dateOfBirth, setDateOfBirth] = useState(initialProfile.dateOfBirth);
  const [gender, setGender] = useState(initialProfile.gender);
  const [address, setAddress] = useState(initialProfile.address);
  const [city, setCity] = useState(initialProfile.city);
  const [province, setProvince] = useState(initialProfile.province);
  const [zipCode, setZipCode] = useState(initialProfile.zipCode);
  const [facebookLink, setFacebookLink] = useState(initialProfile.facebookLink);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const [preferences, setPreferences] = useState<SettingsPreferences>({
    emailNotifications: true,
    appointmentReminders: true,
    smsReminders: false,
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

  async function handleSaveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!firstName.trim() || !lastName.trim()) {
      toast.error("First name and last name are required");
      return;
    }

    if (phone.trim() && !/^\d{1,15}$/.test(phone.trim())) {
      toast.error("Phone must be numeric and up to 15 digits");
      return;
    }

    if (zipCode.trim() && !/^\d{4,10}$/.test(zipCode.trim())) {
      toast.error("Zip code must be numeric");
      return;
    }

    setIsSavingProfile(true);

    try {
      const response = await fetch("/api/patient/settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phone: phone.trim(),
          dateOfBirth: dateOfBirth || null,
          gender: gender.trim(),
          address: address.trim(),
          city: city.trim(),
          province: province.trim(),
          zipCode: zipCode.trim(),
          facebookLink: facebookLink.trim(),
        }),
      });

      const payload = await response.json();

      if (!response.ok || !payload?.success) {
        toast.error(payload?.error || "Failed to update profile");
        return;
      }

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
      const response = await fetch("/api/patient/settings", {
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
            Account Overview
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Review your account identity and registered contact email.
          </p>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              User ID
            </p>
            <p className="text-sm sm:text-base font-medium text-slate-900 mt-1">
              {initialProfile.userDisplayId}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Patient ID
            </p>
            <p className="text-sm sm:text-base font-medium text-slate-900 mt-1">
              {initialProfile.patientDisplayId}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 sm:col-span-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Email
            </p>
            <p className="text-sm sm:text-base font-medium text-slate-900 mt-1 break-all">
              {initialProfile.email}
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
            Update your personal and contact information.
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Phone
              </label>
              <input
                value={phone}
                onChange={(event) =>
                  setPhone(event.target.value.replace(/\D/g, "").slice(0, 15))
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-200 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Date of Birth
              </label>
              <input
                type="date"
                value={dateOfBirth ? dateOfBirth.slice(0, 10) : ""}
                onChange={(event) => setDateOfBirth(event.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-200 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Gender
              </label>
              <select
                value={gender.toLowerCase()}
                onChange={(event) => setGender(event.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-200 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              >
                <option value="">Select gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Address
            </label>
            <input
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-200 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                City
              </label>
              <input
                value={city}
                onChange={(event) => setCity(event.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-200 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Province
              </label>
              <input
                value={province}
                onChange={(event) => setProvince(event.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-200 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Zip Code
              </label>
              <input
                value={zipCode}
                onChange={(event) =>
                  setZipCode(event.target.value.replace(/\D/g, "").slice(0, 10))
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-200 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Facebook Link
            </label>
            <input
              value={facebookLink}
              onChange={(event) => setFacebookLink(event.target.value)}
              placeholder="https://facebook.com/your.profile"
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
              className="inline-flex h-10 items-center justify-center rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-70"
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
            Personalize notification behavior on this device.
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
            onClick={() => togglePreference("smsReminders")}
            className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm sm:col-span-2"
          >
            <span className="font-medium text-slate-700">SMS Reminders</span>
            <span className="text-slate-900 font-semibold">
              {preferences.smsReminders ? "On" : "Off"}
            </span>
          </button>
        </div>
      </section>
    </div>
  );
}
