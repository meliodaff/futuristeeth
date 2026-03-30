"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  sendOtpEmailAction,
  verifyOtpAction,
  createPatientAccountAction,
} from "@/app/actions/signup";
import { getZipCodeByCity, getProvinceByCity } from "@/lib/data/philippines";

import { Step, ErrorType, FormState, INITIAL_FORM_STATE } from "./types";
import { signupInputStyles } from "./styles";
import DetailsStep from "./DetailsStep";
import OtpStep from "./OtpStep";
import SuccessStep from "./SuccessStep";

interface SignupFormProps {
  onSuccess?: () => void;
}

export default function SignupForm({ onSuccess }: SignupFormProps) {
  const [currentStep, setCurrentStep] = useState<Step>("details");
  const [formData, setFormData] = useState<FormState>(INITIAL_FORM_STATE);

  const [otpCode, setOtpCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [errorType, setErrorType] = useState<ErrorType>("");

  const [otpTimeLeft, setOtpTimeLeft] = useState(3600);
  const [canResendOtp, setCanResendOtp] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const otpIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const resendIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // OTP countdown timer
  useEffect(() => {
    if (currentStep !== "otp") return;

    otpIntervalRef.current = setInterval(() => {
      setOtpTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(otpIntervalRef.current!);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (otpIntervalRef.current) clearInterval(otpIntervalRef.current);
    };
  }, [currentStep]);

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0 || currentStep !== "otp") return;

    resendIntervalRef.current = setInterval(() => {
      setResendCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(resendIntervalRef.current!);
          setCanResendOtp(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (resendIntervalRef.current) clearInterval(resendIntervalRef.current);
    };
  }, [resendCooldown, currentStep]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (otpIntervalRef.current) clearInterval(otpIntervalRef.current);
      if (resendIntervalRef.current) clearInterval(resendIntervalRef.current);
    };
  }, []);

  const clearError = useCallback(() => {
    setError("");
    setErrorType("");
  }, []);

  const setAccountError = useCallback((msg: string) => {
    setError(msg);
    setErrorType("account");
  }, []);

  // ─── Form Validation ─────────────────────────────────────────────────────
  const validateForm = useCallback((): boolean => {
    clearError();

    if (!formData.firstName?.trim()) {
      setError("First name is required");
      return false;
    }
    if (!formData.lastName?.trim()) {
      setError("Last name is required");
      return false;
    }
    if (!formData.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      setError("Please enter a valid email address");
      return false;
    }

    // Phone validation — supports all PH prefixes including 0971
    if (!formData.phone) {
      setError("Phone number is required");
      return false;
    }
    if (!/^\d{11}$/.test(formData.phone)) {
      setError("Phone number must be exactly 11 digits (e.g. 09171234567)");
      return false;
    }
    if (!formData.phone.startsWith("09")) {
      setError("Mobile number must start with 09");
      return false;
    }
    const validPrefixes = ["090","091","092","093","094","095","096","097","098","099"];
    if (!validPrefixes.includes(formData.phone.substring(0, 3))) {
      setError("Please enter a valid Philippine mobile number");
      return false;
    }

    // Password validation
    if (!formData.password || formData.password.length < 8) {
      setError("Password must be at least 8 characters long");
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

    // Age validation (18+)
    if (!formData.dateOfBirth) {
      setError("Date of birth is required");
      return false;
    }
    const birthDate = new Date(formData.dateOfBirth);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    if (today < new Date(birthDate.setFullYear(today.getFullYear()))) age--;
    if (age < 18) {
      setError("You must be at least 18 years old to register");
      return false;
    }

    if (!formData.gender || formData.gender === "-- Select Gender --") {
      setError("Please select your gender");
      return false;
    }
    if (!formData.address?.trim()) {
      setError("Street address is required");
      return false;
    }
    if (!formData.province || formData.province === "-- Select Province --") {
      setError("Please select your province");
      return false;
    }
    if (!formData.city || formData.city === "-- Select City --") {
      setError("Please select your city");
      return false;
    }

    // Facebook link validation (optional field)
    if (formData.facebookLink && formData.facebookLink.trim() !== "") {
      const fbUrl = formData.facebookLink.trim();

      // Must be a valid URL
      try {
        const url = new URL(fbUrl);

        // Must use http or https
        if (url.protocol !== "http:" && url.protocol !== "https:") {
          setError("Facebook link must start with http:// or https://");
          return false;
        }

        // Must be a facebook.com domain
        const validFbDomains = ["facebook.com", "www.facebook.com", "m.facebook.com", "fb.com", "www.fb.com"];
        if (!validFbDomains.includes(url.hostname)) {
          setError("Please enter a valid Facebook profile URL (e.g. https://www.facebook.com/yourname)");
          return false;
        }

        // Must have a path beyond just "/"
        if (url.pathname === "/" || url.pathname === "") {
          setError("Facebook link must point to a specific profile, not just the homepage");
          return false;
        }
      } catch {
        setError("Please enter a valid Facebook URL (e.g. https://www.facebook.com/yourname)");
        return false;
      }
    }

    return true;
  }, [formData, clearError]);

  // ─── Input Handler ───────────────────────────────────────────────────────
  const handleInputChange = useCallback((
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;

    if (name === "phone") {
      const cleaned = value.replace(/\D/g, "").slice(0, 11);
      setFormData((prev) => ({ ...prev, phone: cleaned }));
      return;
    }

    if (name === "province") {
      setFormData((prev) => ({ ...prev, province: value, city: "", zipCode: "" }));
      return;
    }

    if (name === "city") {
      setFormData((prev) => ({
        ...prev,
        city: value,
        zipCode: getZipCodeByCity(value) || "",
        province: getProvinceByCity(value) || prev.province,
      }));
      return;
    }

    setFormData((prev) => ({ ...prev, [name]: value }));
  }, []);

  const resetOtpState = useCallback(() => {
    setOtpTimeLeft(3600);
    setCanResendOtp(false);
    setResendCooldown(30);
  }, []);

  // ─── Send OTP ────────────────────────────────────────────────────────────
  const handleSendOtp = useCallback(async () => {
    if (!validateForm()) return;

    setIsLoading(true);
    clearError();

    try {
      const result = await sendOtpEmailAction(formData.email);
      if (result.error) {
        setError(result.error);
        return;
      }
      setCurrentStep("otp");
      resetOtpState();
    } catch {
      setError("Failed to send OTP. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, [formData.email, validateForm, clearError, resetOtpState]);

  // ─── Verify OTP & Create Account ─────────────────────────────────────────
  const handleVerifyOtp = useCallback(async () => {
    if (otpCode.length !== 6) {
      setError("OTP must be 6 digits");
      return;
    }
    if (otpTimeLeft <= 0) {
      setError("OTP has expired. Please request a new one.");
      return;
    }

    setIsLoading(true);
    clearError();

    try {
      // Step 1: Verify OTP
      const verifyResult = await verifyOtpAction(formData.email, otpCode);
      if (verifyResult.error) {
        setError(verifyResult.error);
        return;
      }

      // Step 2: Create account
      const createResult = await createPatientAccountAction(formData, formData.email);

      if (createResult.error) {
        const msg = createResult.error.toLowerCase();
        if (
          msg.includes("already") ||
          msg.includes("exists") ||
          msg.includes("duplicate")
        ) {
          setAccountError(
            "An account with this email already exists. Please log in instead."
          );
        } else {
          setAccountError(
            `Failed to create account: ${createResult.error}`
          );
        }
        return;
      }

      // Success!
      setCurrentStep("success");
      if (onSuccess) setTimeout(onSuccess, 2000);
    } catch (err) {
      console.error("Verify OTP error:", err);
      setError("Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, [otpCode, otpTimeLeft, formData, clearError, setAccountError, onSuccess]);

  // ─── Resend OTP ──────────────────────────────────────────────────────────
  const handleResendOtp = useCallback(async () => {
    if (!canResendOtp || isLoading) return;

    setIsLoading(true);
    clearError();

    try {
      const result = await sendOtpEmailAction(formData.email);
      if (result.error) {
        setError(result.error);
        return;
      }
      setOtpCode("");
      resetOtpState();
    } catch {
      setError("Failed to resend OTP. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, [canResendOtp, isLoading, formData.email, clearError, resetOtpState]);

  // ─── Back to Details ─────────────────────────────────────────────────────
  const handleBackToDetails = useCallback(() => {
    setCurrentStep("details");
    clearError();
    setOtpCode("");
  }, [clearError]);

  return (
    <div>
      <style>{signupInputStyles}</style>

      {currentStep === "details" && (
        <DetailsStep
          formData={formData}
          isLoading={isLoading}
          error={error}
          onInputChange={handleInputChange}
          onSubmit={handleSendOtp}
        />
      )}

      {currentStep === "otp" && (
        <OtpStep
          email={formData.email}
          otpCode={otpCode}
          otpTimeLeft={otpTimeLeft}
          canResendOtp={canResendOtp}
          resendCooldown={resendCooldown}
          isLoading={isLoading}
          error={error}
          errorType={errorType}
          onOtpChange={setOtpCode}
          onVerify={handleVerifyOtp}
          onResend={handleResendOtp}
          onBack={handleBackToDetails}
          onGoBackToFix={handleBackToDetails}
        />
      )}

      {currentStep === "success" && <SuccessStep />}
    </div>
  );
}