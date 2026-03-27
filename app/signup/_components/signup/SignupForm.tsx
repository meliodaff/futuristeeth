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

  // OTP countdown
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

  // Resend cooldown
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

  // ─── Improved Validation (Full 0971 support) ─────────────────────────────
  const validateForm = useCallback((): boolean => {
    clearError();

    if (!formData.firstName?.trim()) return setError("First name is required"), false;
    if (!formData.lastName?.trim()) return setError("Last name is required"), false;

    if (!formData.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      return setError("Please enter a valid email address"), false;
    }

    // Phone Validation - Supports 0971, 0917, 0999, etc.
    if (!formData.phone) return setError("Phone number is required"), false;
    if (!/^\d{11}$/.test(formData.phone)) {
      return setError("Phone number must be exactly 11 digits (e.g. 09712345678)"), false;
    }
    if (!formData.phone.startsWith("09")) {
      return setError("Mobile number must start with 09"), false;
    }

    // Valid Philippine mobile prefixes (includes 0971)
    const validPrefixes = ["090","091","092","093","094","095","096","097","098","099"];
    if (!validPrefixes.includes(formData.phone.substring(0, 3))) {
      return setError("Please enter a valid Philippine mobile number"), false;
    }

    if (!formData.password || formData.password.length < 8) {
      return setError("Password must be at least 8 characters long"), false;
    }
    if (!/[A-Z]/.test(formData.password)) return setError("Password must contain at least one uppercase letter"), false;
    if (!/[a-z]/.test(formData.password)) return setError("Password must contain at least one lowercase letter"), false;
    if (!/[0-9]/.test(formData.password)) return setError("Password must contain at least one number"), false;
    if (formData.password !== formData.confirmPassword) {
      return setError("Passwords do not match"), false;
    }

    // Age validation (18+)
    if (!formData.dateOfBirth) return setError("Date of birth is required"), false;
    const birthDate = new Date(formData.dateOfBirth);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    if (today < new Date(birthDate.setFullYear(today.getFullYear()))) age--;
    if (age < 18) return setError("You must be at least 18 years old"), false;

    if (!formData.gender || formData.gender === "-- Select Gender --") {
      return setError("Please select your gender"), false;
    }
    if (!formData.address?.trim()) return setError("Street address is required"), false;
    if (!formData.province || formData.province === "-- Select Province --") {
      return setError("Please select your province"), false;
    }
    if (!formData.city || formData.city === "-- Select City --") {
      return setError("Please select your city"), false;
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
      const verifyResult = await verifyOtpAction(formData.email, otpCode);
      if (verifyResult.error) {
        setError(verifyResult.error);
        return;
      }

      // Convert to international format: 09712345678 → +639712345678
      const internationalPhone = `+63${formData.phone.slice(1)}`;

      const submitData = { ...formData, phone: internationalPhone };

      const createResult = await createPatientAccountAction(submitData, formData.email);

      if (createResult.error) {
        const msg = createResult.error.toLowerCase();
        if (msg.includes("already") || msg.includes("exists") || msg.includes("duplicate")) {
          setAccountError("An account with this email or phone already exists. Please log in instead.");
        } else {
          setAccountError("Failed to create account. Please go back and check your details.");
        }
        return;
      }

      setCurrentStep("success");
      if (onSuccess) setTimeout(onSuccess, 2000);
    } catch {
      setError("Failed to verify OTP. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, [otpCode, otpTimeLeft, formData, clearError, setAccountError, onSuccess]);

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