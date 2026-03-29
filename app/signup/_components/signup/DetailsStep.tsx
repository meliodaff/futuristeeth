"use client";

import { useState, useEffect } from "react";
import { IoEye, IoEyeOff } from "react-icons/io5";
import { FaFacebook } from "react-icons/fa";
import {
  getProvinces,
  getCitiesByProvince,
  getZipCodeByCity,
  getProvinceByCity,
} from "@/lib/data/philippines";
import { FormState } from "./types";
import ErrorAlert from "./ErrorAlert";

interface DetailsStepProps {
  formData: FormState;
  isLoading: boolean;
  error: string;
  onInputChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  onSubmit: () => void;
}

export default function DetailsStep({
  formData,
  isLoading,
  error,
  onInputChange,
  onSubmit,
}: DetailsStepProps) {
  const [provinces, setProvinces] = useState<string[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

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

  const inputClass =
    "w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-gray-100";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="space-y-4"
      autoComplete="off"
    >
      <ErrorAlert error={error} />

      {/* Name */}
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
            className={inputClass}
            disabled={isLoading}
          />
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
            className={inputClass}
            disabled={isLoading}
          />
        </div>
      </div>

      {/* Email */}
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
          className={inputClass}
          disabled={isLoading}
        />
      </div>

      {/* Phone */}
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
          className={inputClass}
          disabled={isLoading}
        />
        <p className="text-xs text-gray-500 mt-1">
          Enter 11-digit Philippine mobile number starting with 09<br />
          (e.g. 09171234567 or 09712345678)
        </p>
      </div>

      {/* Password */}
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
            placeholder="Password"
            autoComplete="new-password"
            className={inputClass}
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
        <p className="text-xs text-gray-500 mt-1">
          Must contain uppercase, lowercase, and numbers (minimum 8 characters)
        </p>
      </div>

      {/* Confirm Password */}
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
            className={inputClass}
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
      </div>

      {/* Date of Birth */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Date of Birth *
        </label>
        <input
          type="date"
          name="dateOfBirth"
          value={formData.dateOfBirth}
          onChange={onInputChange}
          className={inputClass}
          disabled={isLoading}
        />
      </div>

      {/* Gender */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Gender *
        </label>
        <select
          name="gender"
          value={formData.gender}
          onChange={onInputChange}
          className={inputClass}
          disabled={isLoading}
        >
          <option value="">-- Select Gender --</option>
          <option value="male">Male</option>
          <option value="female">Female</option>
          <option value="other">Other</option>
          <option value="prefer_not_to_say">Prefer not to say</option>
        </select>
      </div>

      {/* Address */}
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
          className={inputClass}
          disabled={isLoading}
        />
      </div>

      {/* Province & City */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Province *
          </label>
          <select
            name="province"
            value={formData.province}
            onChange={onInputChange}
            className={inputClass}
            disabled={isLoading}
          >
            <option value="">-- Select Province --</option>
            {provinces.map((prov) => (
              <option key={prov} value={prov}>
                {prov}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            City *
          </label>
          <select
            name="city"
            value={formData.city}
            onChange={onInputChange}
            className={inputClass}
            disabled={isLoading || !formData.province}
          >
            <option value="">-- Select City --</option>
            {cities.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Zip Code */}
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

      {/* Facebook Link */}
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
            className={`${inputClass} pl-9`}
            disabled={isLoading}
          />
        </div>
        <p className="text-xs text-gray-500 mt-1">
          Must be a valid Facebook URL (e.g. https://www.facebook.com/yourname)
        </p>
      </div>

      {/* Submit */}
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