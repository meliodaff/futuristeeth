"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";

type StaffRole = "doctor" | "receptionist";
type FieldErrors = Partial<
  Record<
    | "firstName"
    | "lastName"
    | "email"
    | "phone"
    | "password"
    | "specialization"
    | "licenseNumber"
    | "scheduleStart"
    | "scheduleEnd"
    | "availableDays",
    string
  >
>;

const DAY_OPTIONS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

const DEFAULT_DOCTOR_DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
];

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export default function CreateStaffAccountCard() {
  const router = useRouter();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<StaffRole>("receptionist");
  const [specialization, setSpecialization] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [scheduleStart, setScheduleStart] = useState("09:00");
  const [scheduleEnd, setScheduleEnd] = useState("17:00");
  const [availableDays, setAvailableDays] =
    useState<string[]>(DEFAULT_DOCTOR_DAYS);
  const [hireDate, setHireDate] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const roleDescription = useMemo(() => {
    return role === "doctor"
      ? "New doctor users can access doctor modules but cannot create users unless promoted to admin doctor."
      : "New receptionist users can access receptionist modules only.";
  }, [role]);

  const inputClass = (fieldName?: keyof FieldErrors) => {
    const hasError = fieldName ? Boolean(fieldErrors[fieldName]) : false;

    return `w-full rounded-lg border px-3 py-2.5 text-sm outline-none transition-all duration-200 ${
      hasError
        ? "border-red-300 bg-red-50 text-red-900 placeholder:text-red-300 focus:border-red-500 focus:ring-4 focus:ring-red-500/10"
        : "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
    }`;
  };

  function validateForm() {
    const nextErrors: FieldErrors = {};

    if (!firstName.trim()) {
      nextErrors.firstName = "First name is required";
    }

    if (!lastName.trim()) {
      nextErrors.lastName = "Last name is required";
    }

    if (!email.trim()) {
      nextErrors.email = "Email is required";
    } else if (!isValidEmail(email.trim())) {
      nextErrors.email = "Enter a valid email address";
    }

    if (!password.trim()) {
      nextErrors.password = "Temporary password is required";
    } else if (password.trim().length < 8) {
      nextErrors.password = "Password must be at least 8 characters";
    }

    if (role === "doctor") {
      if (!/^\d{11}$/.test(phone.trim())) {
        nextErrors.phone = "Doctor phone must be exactly 11 digits";
      }

      if (!specialization.trim()) {
        nextErrors.specialization = "Specialization is required for doctors";
      }

      if (!licenseNumber.trim()) {
        nextErrors.licenseNumber = "License number is required for doctors";
      }

      if (!scheduleStart) {
        nextErrors.scheduleStart = "Schedule start is required";
      }

      if (!scheduleEnd) {
        nextErrors.scheduleEnd = "Schedule end is required";
      }

      if (scheduleStart && scheduleEnd && scheduleStart >= scheduleEnd) {
        nextErrors.scheduleEnd =
          "Schedule end must be later than schedule start";
      }

      if (availableDays.length === 0) {
        nextErrors.availableDays = "Select at least one available day";
      }
    } else if (phone.trim() && !/^\d{1,11}$/.test(phone.trim())) {
      nextErrors.phone = "Phone must contain numbers only (max 11 digits)";
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function clearFieldError(fieldName: keyof FieldErrors) {
    if (!fieldErrors[fieldName]) return;
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[fieldName];
      return next;
    });
  }

  function resetForm() {
    setFirstName("");
    setLastName("");
    setEmail("");
    setPhone("");
    setPassword("");
    setSpecialization("");
    setLicenseNumber("");
    setScheduleStart("09:00");
    setScheduleEnd("17:00");
    setAvailableDays(DEFAULT_DOCTOR_DAYS);
    setHireDate("");
    setRole("receptionist");
    setFieldErrors({});
    setError(null);
    setSuccess(null);
  }

  function handlePhoneChange(rawValue: string) {
    const numbersOnly = rawValue.replace(/\D/g, "").slice(0, 11);
    setPhone(numbersOnly);
    clearFieldError("phone");
  }

  function toggleAvailableDay(day: string) {
    setAvailableDays((prev) => {
      const exists = prev.includes(day);
      const next = exists
        ? prev.filter((value) => value !== day)
        : [...prev, day];
      return next;
    });
    clearFieldError("availableDays");
  }

  function closeModal() {
    if (isSubmitting) return;
    setIsModalOpen(false);
    resetForm();
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          firstName,
          lastName,
          email,
          phone,
          password,
          role,
          specialization,
          licenseNumber,
          scheduleStart,
          scheduleEnd,
          availableDays,
          hireDate,
        }),
      });

      const payload = await response.json();

      if (!response.ok || !payload?.success) {
        const message = payload?.error || "Failed to create account";
        setError(message);
        toast.error(message);
        return;
      }

      const message = payload?.message || "Account created";
      setSuccess(message);
      toast.success(message);
      router.refresh();
      resetForm();
      setIsModalOpen(false);
    } catch {
      const message = "Unexpected error while creating account";
      setError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsModalOpen(true)}
        className="cursor-pointer inline-flex h-10 items-center justify-center rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700"
      >
        Create Account
      </button>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 transition-all backdrop-blur-sm">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50/50 px-4 py-4 sm:px-6">
              <div>
                <h3 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                  Create Staff Account
                </h3>
                <p className="text-sm text-slate-600 mt-1">{roleDescription}</p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                disabled={isSubmitting}
                aria-label="Close modal"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 shadow-sm transition-all hover:bg-slate-50 hover:text-slate-700 focus:ring-2 focus:ring-slate-200 disabled:opacity-60"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>

            <form
              className="max-h-[calc(90vh-80px)] overflow-y-auto"
              onSubmit={handleSubmit}
              noValidate
            >
              <div className="space-y-6 px-4 py-5 sm:px-6">
                <section className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 sm:p-5">
                  <h4 className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-800">
                    Account Details
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        First Name
                      </label>
                      <input
                        value={firstName}
                        onChange={(e) => {
                          setFirstName(e.target.value);
                          clearFieldError("firstName");
                        }}
                        placeholder="e.g. John"
                        className={inputClass("firstName")}
                      />
                      {fieldErrors.firstName ? (
                        <p className="mt-1.5 text-xs font-medium text-red-600">
                          {fieldErrors.firstName}
                        </p>
                      ) : null}
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        Last Name
                      </label>
                      <input
                        value={lastName}
                        onChange={(e) => {
                          setLastName(e.target.value);
                          clearFieldError("lastName");
                        }}
                        placeholder="e.g. Doe"
                        className={inputClass("lastName")}
                      />
                      {fieldErrors.lastName ? (
                        <p className="mt-1.5 text-xs font-medium text-red-600">
                          {fieldErrors.lastName}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        Email Address
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          clearFieldError("email");
                        }}
                        placeholder="john.doe@example.com"
                        className={inputClass("email")}
                      />
                      {fieldErrors.email ? (
                        <p className="mt-1.5 text-xs font-medium text-red-600">
                          {fieldErrors.email}
                        </p>
                      ) : null}
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        Temporary Password
                      </label>
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          clearFieldError("password");
                        }}
                        placeholder="Min. 8 characters"
                        className={inputClass("password")}
                      />
                      {fieldErrors.password ? (
                        <p className="mt-1.5 text-xs font-medium text-red-600">
                          {fieldErrors.password}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        Phone Number{" "}
                        {role !== "doctor" && (
                          <span className="font-normal text-slate-400">
                            (optional)
                          </span>
                        )}
                      </label>
                      <input
                        type="tel"
                        value={phone}
                        inputMode="numeric"
                        maxLength={11}
                        onChange={(e) => handlePhoneChange(e.target.value)}
                        placeholder="e.g. 09123456789"
                        className={inputClass("phone")}
                      />
                      {fieldErrors.phone ? (
                        <p className="mt-1.5 text-xs font-medium text-red-600">
                          {fieldErrors.phone}
                        </p>
                      ) : null}
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        Account Role
                      </label>
                      <select
                        value={role}
                        onChange={(e) => {
                          const nextRole = e.target.value as StaffRole;
                          setRole(nextRole);
                          if (nextRole === "receptionist") {
                            setFieldErrors((prev) => {
                              const next = { ...prev };
                              delete next.specialization;
                              delete next.licenseNumber;
                              delete next.scheduleStart;
                              delete next.scheduleEnd;
                              delete next.availableDays;
                              delete next.phone;
                              return next;
                            });
                          }
                          if (
                            nextRole === "doctor" &&
                            availableDays.length === 0
                          ) {
                            setAvailableDays(DEFAULT_DOCTOR_DAYS);
                          }
                        }}
                        className={inputClass()}
                      >
                        <option value="receptionist">Receptionist</option>
                        <option value="doctor">Doctor</option>
                      </select>
                    </div>
                  </div>
                </section>

                {role === "doctor" ? (
                  <section className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 sm:p-5">
                    <h4 className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-800">
                      Doctor Configuration
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          Specialization
                        </label>
                        <input
                          value={specialization}
                          onChange={(e) => {
                            setSpecialization(e.target.value);
                            clearFieldError("specialization");
                          }}
                          placeholder="e.g. Orthodontist"
                          className={inputClass("specialization")}
                        />
                        {fieldErrors.specialization ? (
                          <p className="mt-1.5 text-xs font-medium text-red-600">
                            {fieldErrors.specialization}
                          </p>
                        ) : null}
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          License Number
                        </label>
                        <input
                          value={licenseNumber}
                          onChange={(e) => {
                            setLicenseNumber(e.target.value);
                            clearFieldError("licenseNumber");
                          }}
                          placeholder="e.g. PR-12345"
                          className={inputClass("licenseNumber")}
                        />
                        {fieldErrors.licenseNumber ? (
                          <p className="mt-1.5 text-xs font-medium text-red-600">
                            {fieldErrors.licenseNumber}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          Schedule Start
                        </label>
                        <input
                          type="time"
                          value={scheduleStart}
                          onChange={(e) => {
                            setScheduleStart(e.target.value);
                            clearFieldError("scheduleStart");
                            clearFieldError("scheduleEnd");
                          }}
                          className={inputClass("scheduleStart")}
                        />
                        {fieldErrors.scheduleStart ? (
                          <p className="mt-1.5 text-xs font-medium text-red-600">
                            {fieldErrors.scheduleStart}
                          </p>
                        ) : null}
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          Schedule End
                        </label>
                        <input
                          type="time"
                          value={scheduleEnd}
                          onChange={(e) => {
                            setScheduleEnd(e.target.value);
                            clearFieldError("scheduleEnd");
                          }}
                          className={inputClass("scheduleEnd")}
                        />
                        {fieldErrors.scheduleEnd ? (
                          <p className="mt-1.5 text-xs font-medium text-red-600">
                            {fieldErrors.scheduleEnd}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-5">
                      <p className="mb-2.5 text-xs font-semibold text-slate-700">
                        Available Working Days
                      </p>
                      <div className="flex flex-wrap gap-2.5">
                        {DAY_OPTIONS.map((day) => {
                          const selected = availableDays.includes(day);
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() => toggleAvailableDay(day)}
                              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all duration-200 ${
                                selected
                                  ? "border-blue-600 bg-blue-600 text-white shadow-sm hover:bg-blue-700 ring-2 ring-blue-600/20"
                                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                              }`}
                            >
                              {day}
                            </button>
                          );
                        })}
                      </div>
                      {fieldErrors.availableDays ? (
                        <p className="mt-2 text-xs font-medium text-red-600">
                          {fieldErrors.availableDays}
                        </p>
                      ) : null}
                    </div>
                  </section>
                ) : (
                  <section className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 sm:p-5">
                    <h4 className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-800">
                      Receptionist Configuration
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          Hire Date
                        </label>
                        <input
                          type="date"
                          value={hireDate}
                          onChange={(e) => setHireDate(e.target.value)}
                          className={inputClass()}
                        />
                      </div>
                    </div>
                  </section>
                )}

                {error ? (
                  <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
                    {error}
                  </p>
                ) : null}

                {success ? (
                  <p className="rounded-lg bg-slate-100 border border-slate-300 px-3 py-2 text-sm text-slate-800">
                    {success}
                  </p>
                ) : null}
              </div>

              <div className="sticky bottom-0 flex justify-end gap-3 border-t border-slate-200 bg-slate-50/80 backdrop-blur-md px-4 py-4 sm:px-6">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={isSubmitting}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-all hover:bg-slate-50 hover:text-slate-900 focus:ring-2 focus:ring-slate-200 disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-blue-700 focus:ring-4 focus:ring-blue-600/20 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting ? "Creating..." : "Create Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
