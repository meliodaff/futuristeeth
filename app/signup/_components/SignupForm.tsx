"use client";

import { useState, useEffect } from "react";
import {
  sendOtpEmailAction,
  verifyOtpAction,
  createPatientAccountAction,
  SignupFormData,
} from "@/app/actions/signup";
import {
  getProvinces,
  getCitiesByProvince,
  getZipCodeByCity,
  getProvinceByCity,
} from "@/lib/data/philippines";
import { IoEye, IoEyeOff } from "react-icons/io5";

interface SignupFormProps {
  onSuccess?: () => void;
}

type Step = "details" | "otp" | "success";

interface FormState extends SignupFormData {
  confirmPassword: string;
}

export default function SignupForm({ onSuccess }: SignupFormProps) {
  const [currentStep, setCurrentStep] = useState<Step>("details");
  const [formData, setFormData] = useState<FormState>({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    dateOfBirth: "",
    gender: "",
    address: "",
    city: "",
    province: "",
    zipCode: "",
  });

  const [provinces, setProvinces] = useState<string[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [otpCode, setOtpCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [otpTimeLeft, setOtpTimeLeft] = useState(3600);
  const [canResendOtp, setCanResendOtp] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [otpCountdownInterval, setOtpCountdownInterval] = useState<NodeJS.Timeout | null>(
    null
  );

  // Initialize provinces on mount
  useEffect(() => {
    setProvinces(getProvinces());
  }, []);

  // OTP countdown timer
  useEffect(() => {
    if (currentStep === "otp" && otpTimeLeft > 0 && !otpCountdownInterval) {
      const interval = setInterval(() => {
        setOtpTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      setOtpCountdownInterval(interval);

      return () => clearInterval(interval);
    }

    return () => {
      if (otpCountdownInterval) {
        clearInterval(otpCountdownInterval);
      }
    };
  }, [currentStep, otpCountdownInterval]);

  // Resend cooldown timer (30 seconds)
  useEffect(() => {
    if (resendCooldown > 0 && currentStep === "otp") {
      const interval = setInterval(() => {
        setResendCooldown((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            setCanResendOtp(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [resendCooldown, currentStep]);

  const formatTimeLeft = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${secs.toString().padStart(2, "0")}`;
  };

  const validateDetailsForm = (): boolean => {
    setError("");

    if (
      !formData.firstName ||
      !formData.lastName ||
      !formData.email ||
      !formData.phone ||
      !formData.password ||
      !formData.confirmPassword ||
      !formData.dateOfBirth ||
      !formData.gender ||
      !formData.address ||
      !formData.city ||
      !formData.province ||
      !formData.zipCode
    ) {
      setError("All fields are required");
      return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
      setError("Invalid email format");
      return false;
    }

    // Philippine mobile number: digits only, exactly 10 digits, must start with 9
    if (!/^\d+$/.test(formData.phone)) {
      setError("Phone number must contain digits only");
      return false;
    }

    if (!formData.phone.startsWith("9")) {
      setError("Phone number must start with 9 (e.g. 9171234567)");
      return false;
    }

    if (formData.phone.length !== 10) {
      setError("Phone number must be exactly 10 digits (e.g. 9171234567)");
      return false;
    }

    if (formData.password.length < 8) {
      setError("Password must be at least 8 characters");
      return false;
    }

    if (!/[A-Z]/.test(formData.password)) {
      setError("Password must contain at least one uppercase letter");
      return false;
    }

    if (!/[a-z]/.test(formData.password)) {
      setError("Password must contain at least one lowercase letter");
      return false;
    }

    if (!/[0-9]/.test(formData.password)) {
      setError("Password must contain at least one number");
      return false;
    }

    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match");
      return false;
    }

    return true;
  };

  const handleSendOtp = async () => {
    if (!validateDetailsForm()) return;

    setIsLoading(true);
    setError("");

    try {
      const result = await sendOtpEmailAction(formData.email);

      if (result.error) {
        setError(result.error);
        setIsLoading(false);
        return;
      }

      setCurrentStep("otp");
      setOtpTimeLeft(3600);
      setCanResendOtp(false);
      setResendCooldown(30);
    } catch (err) {
      setError("Failed to send OTP. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otpCode.length !== 6) {
      setError("OTP must be 6 digits");
      return;
    }

    if (otpTimeLeft <= 0) {
      setError("OTP expired. Please request a new one.");
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      const result = await verifyOtpAction(formData.email, otpCode);

      if (result.error) {
        setError(result.error);
        setIsLoading(false);
        return;
      }

      // OTP verified — submit with full +63 prefix
      const submitData = {
        ...formData,
        phone: `+63${formData.phone}`,
      };

      const createResult = await createPatientAccountAction(submitData, formData.email);

      if (createResult.error) {
        setError(createResult.error);
        setIsLoading(false);
        return;
      }

      setCurrentStep("success");

      if (onSuccess) {
        setTimeout(onSuccess, 2000);
      }
    } catch (err) {
      setError("Failed to verify OTP. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!canResendOtp || isLoading) return;

    setIsLoading(true);
    setError("");

    try {
      const result = await sendOtpEmailAction(formData.email);

      if (result.error) {
        setError(result.error);
        setIsLoading(false);
        return;
      }

      setOtpCode("");
      setOtpTimeLeft(3600);
      setCanResendOtp(false);
      setResendCooldown(30);
    } catch (err) {
      setError("Failed to resend OTP. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;

    // Handle province change - update cities list
    if (name === "province") {
      const cityList = getCitiesByProvince(value);
      setCities(cityList);
      setFormData((prev) => ({
        ...prev,
        [name]: value,
        city: "",
        zipCode: "",
      }));
      return;
    }

    // Handle city change - auto-populate zip code
    if (name === "city") {
      const zipCode = getZipCodeByCity(value);
      const province = getProvinceByCity(value);
      setFormData((prev) => ({
        ...prev,
        city: value,
        zipCode: zipCode || "",
        province: province || prev.province,
      }));
      return;
    }

    // Handle phone - strip non-digits, max 10 characters
    if (name === "phone") {
      const digits = value.replace(/\D/g, "").slice(0, 10);
      setFormData((prev) => ({ ...prev, phone: digits }));
      return;
    }

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  return (
    <div>
      <style>{`
        /* Placeholder - lighter grey, not bold */
        input::placeholder,
        select::placeholder {
          color: #9ca3af !important;
          opacity: 1 !important;
        }

        /* Firefox placeholder */
        input::-moz-placeholder,
        select::-moz-placeholder {
          color: #9ca3af !important;
          opacity: 1 !important;
        }

        /* Input text color when typing - solid black */
        input,
        select {
          color: #000 !important;
        }

        /* Autofill text color fix (Chrome/Safari) */
        input:-webkit-autofill,
        input:-webkit-autofill:hover,
        input:-webkit-autofill:focus {
          -webkit-text-fill-color: #000 !important;
          box-shadow: 0 0 0px 1000px #fff inset !important;
        }
      `}</style>

      {/* Step 1: Patient Details */}
      {currentStep === "details" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendOtp();
          }}
          className="space-y-4"
          autoComplete="off"
        >
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          {/* Name Fields */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                First Name *
              </label>
              <input
                type="text"
                name="firstName"
                value={formData.firstName}
                onChange={handleInputChange}
                placeholder="First Name"
                autoComplete="off"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
                onChange={handleInputChange}
                placeholder="Last Name"
                autoComplete="off"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
              onChange={handleInputChange}
              placeholder="Email Address"
              autoComplete="off"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              disabled={isLoading}
            />
          </div>

          {/* Phone */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Phone Number *
            </label>
            <div className="flex">
              {/* +63 prefix badge */}
              <span className="inline-flex items-center px-3 py-2 border border-r-0 border-gray-300 rounded-l-lg bg-gray-100 text-black font-semibold text-sm select-none">
                +63
              </span>
              <input
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleInputChange}
                placeholder="9171234567"
                autoComplete="off"
                maxLength={10}
                inputMode="numeric"
                className="w-full px-3 py-2 border border-gray-300 rounded-r-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                disabled={isLoading}
              />
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Enter 10-digit mobile number starting with 9 (e.g. 9171234567)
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
                onChange={handleInputChange}
                placeholder="Password"
                autoComplete="new-password"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                disabled={isLoading}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2.5 text-gray-500"
              >
                {showPassword ? <IoEyeOff size={20} /> : <IoEye size={20} />}
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Must contain uppercase, lowercase, and numbers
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
                onChange={handleInputChange}
                placeholder="Confirm Password"
                autoComplete="new-password"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                disabled={isLoading}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-2.5 text-gray-500"
              >
                {showConfirmPassword ? (
                  <IoEyeOff size={20} />
                ) : (
                  <IoEye size={20} />
                )}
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
              onChange={handleInputChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
              onChange={handleInputChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
              onChange={handleInputChange}
              placeholder="Street address"
              autoComplete="off"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              disabled={isLoading}
            />
          </div>

          {/* Province and City */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Province *
              </label>
              <select
                name="province"
                value={formData.province}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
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

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Zip Code * <span className="text-xs text-gray-500">(Auto-filled)</span>
            </label>
            <input
              type="text"
              name="zipCode"
              value={formData.zipCode}
              onChange={handleInputChange}
              placeholder="-- Auto-filled from city selection --"
              readOnly
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-gray-100 cursor-not-allowed"
            />
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-400 text-white font-semibold py-2.5 rounded-lg transition-colors"
          >
            {isLoading ? "Sending OTP..." : "Send OTP"}
          </button>
        </form>
      )}

      {/* Step 2: OTP Verification */}
      {currentStep === "otp" && (
        <div className="space-y-4">
          <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-lg">
            <p className="text-sm text-emerald-800">
              OTP sent to <strong>{formData.email}</strong>
            </p>
            <p className="text-xs text-emerald-700 mt-1">
              Valid for{" "}
              <strong>
                {formatTimeLeft(otpTimeLeft)} {otpTimeLeft === 0 ? "(Expired)" : ""}
              </strong>
            </p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          {/* OTP Input */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Enter OTP Code (6 digits) *
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otpCode}
              onChange={(e) => {
                const value = e.target.value.replace(/\D/g, "").slice(0, 6);
                setOtpCode(value);
              }}
              placeholder="000000"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-center text-2xl tracking-widest font-mono"
              disabled={isLoading || otpTimeLeft === 0}
            />
          </div>

          {/* Verify Button */}
          <button
            onClick={handleVerifyOtp}
            disabled={isLoading || otpCode.length !== 6 || otpTimeLeft === 0}
            className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-400 text-white font-semibold py-2.5 rounded-lg transition-colors"
          >
            {isLoading ? "Verifying..." : "Verify OTP"}
          </button>

          {/* Resend Button */}
          <button
            onClick={handleResendOtp}
            disabled={!canResendOtp || isLoading}
            className="w-full border border-emerald-600 text-emerald-600 hover:bg-emerald-50 disabled:border-gray-400 disabled:text-gray-400 font-semibold py-2.5 rounded-lg transition-colors"
          >
            {canResendOtp ? "Resend OTP" : `Resend in ${resendCooldown}s`}
          </button>

          {/* Back Button */}
          <button
            onClick={() => {
              setCurrentStep("details");
              setError("");
              setOtpCode("");
            }}
            disabled={isLoading}
            className="w-full text-emerald-700 hover:text-emerald-800 font-semibold py-2.5 rounded-lg transition-colors disabled:text-gray-400"
          >
            Back to Details
          </button>
        </div>
      )}

      {/* Step 3: Success */}
      {currentStep === "success" && (
        <div className="text-center space-y-4">
          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto">
            <svg
              className="w-8 h-8 text-emerald-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>

          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-1">
              Account Created Successfully!
            </h3>
            <p className="text-gray-600 text-sm">
              Your patient account has been created. Please check your email
              for confirmation details.
            </p>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-lg text-sm text-emerald-800">
            <p>Redirecting to login page in a moment...</p>
          </div>
        </div>
      )}
    </div>
  );
}