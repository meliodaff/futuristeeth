"use client";

import { useState, useEffect } from "react";
import { IoEye, IoEyeOff } from "react-icons/io5";
import { FaFacebook } from "react-icons/fa";
import { getProvinces, getCitiesByProvince } from "@/lib/data/philippines";
import { FormState } from "./types";
import ErrorAlert from "./ErrorAlert";
import PasswordValidation from "./PasswordValidation";
import { FieldErrors } from "./SignupForm";

interface DetailsStepProps {
  formData: FormState;
  isLoading: boolean;
  error: string;
  fieldErrors: FieldErrors;
  onInputChange: (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => void;
  onSubmit: () => void;
}

/** Small red error message shown directly under an invalid field */
function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1 text-xs text-red-500 flex items-center gap-1">
      <svg
        className="w-3 h-3 flex-shrink-0"
        viewBox="0 0 20 20"
        fill="currentColor"
      >
        <path
          fillRule="evenodd"
          d="M10 18a8 8 0 100-16 8 8 0 000 16zm-.75-11.25a.75.75 0 011.5
             0v4.5a.75.75 0 01-1.5 0v-4.5zm.75 7.5a.75.75 0 100-1.5.75.75 0 000 1.5z"
          clipRule="evenodd"
        />
      </svg>
      {message}
    </p>
  );
}

export default function DetailsStep({
  formData,
  isLoading,
  error,
  fieldErrors = {}, // ← FIX 1: default to empty object so it's never undefined
  onInputChange,
  onSubmit,
}: DetailsStepProps) {
  const [provinces, setProvinces] = useState<string[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);
  const todayIso = new Date().toISOString().split("T")[0];

  useEffect(() => {
    setProvinces(getProvinces());
  }, []);

  useEffect(() => {
    if (formData.province) {
      setCities(getCitiesByProvince(formData.province));
    } else {
      setCities([]);
    }
  }, [formData.province]);

  /**
   * Returns the full className for an input/select.
   * Red border + light red background when the field has an error,
   * otherwise the original emerald-focus style.
   */
  const inputClass = (field?: keyof FormState) => {
    // ← FIX 2: guard fieldErrors against null/undefined before accessing it
    const hasError = field && fieldErrors != null && !!fieldErrors[field];
    return [
      "w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 disabled:bg-gray-100 transition-colors",
      hasError
        ? "border-red-400 bg-red-50 focus:ring-red-300"
        : "border-gray-300 focus:ring-blue-500",
    ].join(" ");
  };

  // ← FIX 3: guard with ?? {} so Object.keys never receives undefined/null
  const errorCount = Object.keys(fieldErrors ?? {}).length;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="space-y-4 pb-8"
      autoComplete="off"
    >
      {/* Global server / network error */}
      <ErrorAlert error={error} />

      {/* ── Name ──────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            First Name *
          </label>
          <input
            type="text"
            name="firstName"
            value={formData.firstName}
            onChange={onInputChange}
            placeholder="First Name"
            className={inputClass("firstName")}
            disabled={isLoading}
          />
          <FieldError message={fieldErrors.firstName} />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Last Name *
          </label>
          <input
            type="text"
            name="lastName"
            value={formData.lastName}
            onChange={onInputChange}
            placeholder="Last Name"
            className={inputClass("lastName")}
            disabled={isLoading}
          />
          <FieldError message={fieldErrors.lastName} />
        </div>
      </div>

      {/* ── Email ─────────────────────────────────────────────────────────── */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Email *
        </label>
        <input
          type="email"
          name="email"
          value={formData.email}
          onChange={onInputChange}
          placeholder="Email Address"
          className={inputClass("email")}
          disabled={isLoading}
        />
        <FieldError message={fieldErrors.email} />
      </div>

      {/* ── Phone ─────────────────────────────────────────────────────────── */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Phone Number *
        </label>
        <input
          type="tel"
          name="phone"
          value={formData.phone}
          onChange={onInputChange}
          placeholder="09712345678"
          maxLength={11}
          inputMode="numeric"
          className={inputClass("phone")}
          disabled={isLoading}
        />
        {fieldErrors.phone ? (
          <FieldError message={fieldErrors.phone} />
        ) : (
          <p className="text-xs text-gray-500 mt-1">
            Enter 11-digit Philippine mobile number starting with 09
            <br />
            (e.g. 09171234567 or 09712345678)
          </p>
        )}
      </div>

      {/* ── Password ──────────────────────────────────────────────────────── */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Password *
        </label>
        <div className="relative">
          <input
            type={showPassword ? "text" : "password"}
            name="password"
            value={formData.password}
            onChange={onInputChange}
            onFocus={() => setIsPasswordFocused(true)}
            onBlur={() => setIsPasswordFocused(false)}
            placeholder="Password"
            autoComplete="new-password"
            className={inputClass("password")}
            disabled={isLoading}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-2.5 text-gray-500 hover:text-gray-700"
            disabled={isLoading}
          >
            {showPassword ? <IoEyeOff size={20} /> : <IoEye size={20} />}
          </button>
        </div>
        {fieldErrors.password ? (
          <FieldError message={fieldErrors.password} />
        ) : isPasswordFocused ? (
          <div className="password-validation-enter">
            <PasswordValidation password={formData.password} />
          </div>
        ) : null}
      </div>

      {/* ── Confirm Password ──────────────────────────────────────────────── */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Confirm Password *
        </label>
        <div className="relative">
          <input
            type={showConfirmPassword ? "text" : "password"}
            name="confirmPassword"
            value={formData.confirmPassword}
            onChange={onInputChange}
            placeholder="Confirm Password"
            autoComplete="new-password"
            className={inputClass("confirmPassword")}
            disabled={isLoading}
          />
          <button
            type="button"
            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
            className="absolute right-3 top-2.5 text-gray-500 hover:text-gray-700"
            disabled={isLoading}
          >
            {showConfirmPassword ? <IoEyeOff size={20} /> : <IoEye size={20} />}
          </button>
        </div>
        <FieldError message={fieldErrors.confirmPassword} />
      </div>

      {/* ── Date of Birth ─────────────────────────────────────────────────── */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Date of Birth *
        </label>
        <input
          type="date"
          name="dateOfBirth"
          value={formData.dateOfBirth}
          onChange={onInputChange}
          max={todayIso}
          className={inputClass("dateOfBirth")}
          disabled={isLoading}
        />
        <FieldError message={fieldErrors.dateOfBirth} />
      </div>

      {/* ── Gender ────────────────────────────────────────────────────────── */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Gender *
        </label>
        <select
          name="gender"
          value={formData.gender}
          onChange={onInputChange}
          className={inputClass("gender")}
          disabled={isLoading}
        >
          <option value="">-- Select Gender --</option>
          <option value="male">Male</option>
          <option value="female">Female</option>
          <option value="other">Other</option>
          <option value="prefer_not_to_say">Prefer not to say</option>
        </select>
        <FieldError message={fieldErrors.gender} />
      </div>

      {/* ── Address ───────────────────────────────────────────────────────── */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Address *
        </label>
        <input
          type="text"
          name="address"
          value={formData.address}
          onChange={onInputChange}
          placeholder="Street address"
          className={inputClass("address")}
          disabled={isLoading}
        />
        <FieldError message={fieldErrors.address} />
      </div>

      {/* ── Province & City ───────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Province *
          </label>
          <select
            name="province"
            value={formData.province}
            onChange={onInputChange}
            className={inputClass("province")}
            disabled={isLoading}
          >
            <option value="">-- Select Province --</option>
            {provinces.map((prov) => (
              <option key={prov} value={prov}>
                {prov}
              </option>
            ))}
          </select>
          <FieldError message={fieldErrors.province} />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            City *
          </label>
          <select
            name="city"
            value={formData.city}
            onChange={onInputChange}
            className={inputClass("city")}
            disabled={isLoading || !formData.province}
          >
            <option value="">-- Select City --</option>
            {cities.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
          <FieldError message={fieldErrors.city} />
        </div>
      </div>

      {/* ── Zip Code (read-only) ──────────────────────────────────────────── */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Zip Code *{" "}
          <span className="text-xs text-gray-500">(Auto-filled)</span>
        </label>
        <input
          type="text"
          name="zipCode"
          value={formData.zipCode}
          readOnly
          className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100 cursor-not-allowed focus:outline-none"
          placeholder="-- Auto-filled from city selection --"
        />
      </div>

      {/* ── Facebook Link  ──────────────────────────────────────── */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Facebook Profile Link{" "}
          <span className="text-xs text-gray-500">(Optional)</span>
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <FaFacebook size={18} className="text-blue-600" />
          </div>
          <input
            type="url"
            name="facebookLink"
            value={formData.facebookLink}
            onChange={onInputChange}
            placeholder="https://www.facebook.com/yourprofile"
            className={`${inputClass("facebookLink")} pl-9`}
            disabled={isLoading}
          />
        </div>
        {fieldErrors.facebookLink ? (
          <FieldError message={fieldErrors.facebookLink} />
        ) : (
          <p className="text-xs text-gray-500 mt-1">
            Must be a valid Facebook URL (e.g.
            https://www.facebook.com/yourname)
          </p>
        )}
      </div>

      {/* ── Submit ────────────────────────────────────────────────────────── */}
      <button
        type="submit"
        disabled={isLoading}
        className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-400 text-white font-semibold py-2.5 rounded-lg transition-colors mt-2"
      >
        {isLoading ? "Sending OTP..." : "Send OTP"}
      </button>
    </form>
  );
}
