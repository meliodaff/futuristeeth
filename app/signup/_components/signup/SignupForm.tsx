"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  sendOtpEmailAction,
  verifyOtpAction,
  createPatientAccountAction,
  signInAfterSignupAction,
} from "@/app/actions/signup";
import { getZipCodeByCity, getProvinceByCity } from "@/lib/data/philippines";

import { Step, ErrorType, FormState, INITIAL_FORM_STATE } from "./types";
import { signupInputStyles } from "./styles";
import DetailsStep from "./DetailsStep";
import OtpStep from "./OtpStep";
import SuccessStep from "./SuccessStep";

// ─── Per-field error map — exported so DetailsStep can import the type ────────
export type FieldErrors = Partial<Record<keyof FormState, string>>;

interface SignupFormProps {
  onSuccess?: () => void;
  onStepChange?: (step: Step) => void;
}

export default function SignupForm({ onSuccess, onStepChange }: SignupFormProps) {
  const [currentStep, setCurrentStep] = useState<Step>("details");
  const [formData, setFormData] = useState<FormState>(INITIAL_FORM_STATE);

  const [otpCode, setOtpCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Global error (network / server / OTP errors — not field-level)
  const [error, setError] = useState("");
  const [errorType, setErrorType] = useState<ErrorType>("");

  // Per-field inline errors shown next to each input
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  // OTP field error — shown below the OTP input with red styling
  const [otpFieldError, setOtpFieldError] = useState<string>("");

  // Only run live re-validation after the user has pressed Submit once
  const [submitted, setSubmitted] = useState(false);

  const [otpTimeLeft, setOtpTimeLeft] = useState(3600);
  const [canResendOtp, setCanResendOtp] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const otpIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const resendIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // ─── OTP countdown ────────────────────────────────────────────────────────
  useEffect(() => {
    if (currentStep !== "otp") return;
    otpIntervalRef.current = setInterval(() => {
      setOtpTimeLeft((prev) => {
        if (prev <= 1) { clearInterval(otpIntervalRef.current!); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => { if (otpIntervalRef.current) clearInterval(otpIntervalRef.current); };
  }, [currentStep]);

  // ─── Resend cooldown ──────────────────────────────────────────────────────
  useEffect(() => {
    if (resendCooldown <= 0 || currentStep !== "otp") return;
    resendIntervalRef.current = setInterval(() => {
      setResendCooldown((prev) => {
        if (prev <= 1) { clearInterval(resendIntervalRef.current!); setCanResendOtp(true); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => { if (resendIntervalRef.current) clearInterval(resendIntervalRef.current); };
  }, [resendCooldown, currentStep]);

  // ─── Cleanup ──────────────────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      if (otpIntervalRef.current) clearInterval(otpIntervalRef.current);
      if (resendIntervalRef.current) clearInterval(resendIntervalRef.current);
    };
  }, []);

  const clearError = useCallback(() => { setError(""); setErrorType(""); }, []);

  const setAccountError = useCallback((msg: string) => {
    setError(msg); setErrorType("account");
  }, []);

  // ─── Build a map of ALL field errors at once ──────────────────────────────
  const buildFieldErrors = useCallback((data: FormState): FieldErrors => {
    const errs: FieldErrors = {};

    if (!data.firstName?.trim())
      errs.firstName = "First name is required";

    if (!data.lastName?.trim())
      errs.lastName = "Last name is required";

    if (!data.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))
      errs.email = "Please enter a valid email address";

    if (!data.phone)
      errs.phone = "Phone number is required";
    else if (!/^\d{11}$/.test(data.phone))
      errs.phone = "Phone number must be exactly 11 digits (e.g. 09171234567)";
    else if (!data.phone.startsWith("09"))
      errs.phone = "Mobile number must start with 09";
    else {
      const validPrefixes = ["090","091","092","093","094","095","096","097","098","099"];
      if (!validPrefixes.includes(data.phone.substring(0, 3)))
        errs.phone = "Please enter a valid Philippine mobile number";
    }

    if (!data.password || data.password.length < 8)
      errs.password = "Password must be at least 8 characters long";
    else if (!/[A-Z]/.test(data.password))
      errs.password = "Password must contain at least one uppercase letter";
    else if (!/[a-z]/.test(data.password))
      errs.password = "Password must contain at least one lowercase letter";
    else if (!/[0-9]/.test(data.password))
      errs.password = "Password must contain at least one number";

    if (!errs.password && data.password !== data.confirmPassword)
      errs.confirmPassword = "Passwords do not match";

    if (!data.dateOfBirth) {
      errs.dateOfBirth = "Date of birth is required";
    } else {
      const birth = new Date(`${data.dateOfBirth}T00:00:00`);
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      if (Number.isNaN(birth.getTime())) {
        errs.dateOfBirth = "Please enter a valid date of birth";
      } else if (birth > today) {
        errs.dateOfBirth = "Date of birth cannot be in the future";
      }
    }

    if (!data.gender || data.gender === "-- Select Gender --")
      errs.gender = "Please select your gender";

    if (!data.address?.trim())
      errs.address = "Street address is required";

    if (!data.province || data.province === "-- Select Province --")
      errs.province = "Please select your province";

    if (!data.city || data.city === "-- Select City --")
      errs.city = "Please select your city";

    if (data.facebookLink?.trim()) {
      try {
        const url = new URL(data.facebookLink.trim());
        if (url.protocol !== "http:" && url.protocol !== "https:")
          errs.facebookLink = "Facebook link must start with http:// or https://";
        else {
          const validFbDomains = ["facebook.com","www.facebook.com","m.facebook.com","fb.com","www.fb.com"];
          if (!validFbDomains.includes(url.hostname))
            errs.facebookLink = "Please enter a valid Facebook profile URL";
          else if (url.pathname === "/" || url.pathname === "")
            errs.facebookLink = "Facebook link must point to a specific profile, not the homepage";
        }
      } catch {
        errs.facebookLink = "Please enter a valid Facebook URL (e.g. https://www.facebook.com/yourname)";
      }
    }

    return errs;
  }, []);

  // ─── Scroll & focus the first invalid field ───────────────────────────────
  const scrollToFirstError = useCallback((errs: FieldErrors) => {
    const firstKey = Object.keys(errs)[0] as keyof FormState | undefined;
    if (!firstKey) return;

    const el =
      document.querySelector<HTMLElement>(`[name="${firstKey}"]`) ??
      document.getElementById(firstKey);

    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.focus({ preventScroll: true });
    }
  }, []);

  // ─── Input handler — re-validates live after first submit attempt ──────────
  const handleInputChange = useCallback((
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;

    setFormData((prev) => {
      let next = { ...prev };

      if (name === "phone") {
        next.phone = value.replace(/\D/g, "").slice(0, 11);
      } else if (name === "province") {
        next = { ...next, province: value, city: "", zipCode: "" };
      } else if (name === "city") {
        next = {
          ...next,
          city: value,
          zipCode: getZipCodeByCity(value) || "",
          province: getProvinceByCity(value) || prev.province,
        };
      } else {
        (next as Record<string, unknown>)[name] = value;
      }

      // Live re-validation: only after the first submit attempt
      if (submitted) {
        setFieldErrors(buildFieldErrors(next));
      }

      return next;
    });
  }, [submitted, buildFieldErrors]);

  const resetOtpState = useCallback(() => {
    setOtpTimeLeft(3600);
    setCanResendOtp(false);
    setResendCooldown(30);
  }, []);

  // ─── Send OTP ─────────────────────────────────────────────────────────────
  const handleSendOtp = useCallback(async () => {
    setSubmitted(true);                        // Flip flag so live validation kicks in
    const errs = buildFieldErrors(formData);
    setFieldErrors(errs);

    if (Object.keys(errs).length > 0) {
      scrollToFirstError(errs);               // Bring first broken field into view
      return;
    }

    setIsLoading(true);
    clearError();

    try {
      const result = await sendOtpEmailAction(formData.email);
      if (result.error) { setError(result.error); return; }
      setCurrentStep("otp");
      onStepChange?.("otp");
      resetOtpState();
    } catch {
      setError("Failed to send OTP. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, [formData, buildFieldErrors, scrollToFirstError, clearError, resetOtpState]);

  // ─── Verify OTP & Create Account ──────────────────────────────────────────
  const handleVerifyOtp = useCallback(async () => {
    if (otpCode.length !== 6) { setOtpFieldError("OTP must be exactly 6 digits"); return; }
    if (otpTimeLeft <= 0) { setOtpFieldError("OTP has expired. Please request a new one."); return; }
    
    // Clear field error when attempting to verify with valid OTP
    setOtpFieldError("");

    setIsLoading(true);
    clearError();

    try {
      const verifyResult = await verifyOtpAction(formData.email, otpCode);
      if (verifyResult.error) { setOtpFieldError(verifyResult.error); return; }

      const createResult = await createPatientAccountAction(formData, formData.email);
      if (createResult.error) {
        const msg = createResult.error.toLowerCase();
        setAccountError(
          msg.includes("already") || msg.includes("exists") || msg.includes("duplicate")
            ? "An account with this email already exists. Please log in instead."
            : `Failed to create account: ${createResult.error}`
        );
        return;
      }

      // ✅ Sign in the user after account creation
      const signInResult = await signInAfterSignupAction(formData.email, formData.password);
      if (signInResult.error) {
        setAccountError(`Account created but sign-in failed: ${signInResult.error}`);
        return;
      }

      setCurrentStep("success");
      onStepChange?.("success");
      if (onSuccess) setTimeout(onSuccess, 2000);
    } catch (err) {
      console.error("Verify OTP error:", err);
      setError("Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, [otpCode, otpTimeLeft, formData, clearError, setAccountError, onSuccess]);

  // ─── Resend OTP ───────────────────────────────────────────────────────────
  const handleResendOtp = useCallback(async () => {
    if (!canResendOtp || isLoading) return;
    setIsLoading(true);
    clearError();
    try {
      const result = await sendOtpEmailAction(formData.email);
      if (result.error) { setError(result.error); return; }
      setOtpCode("");
      resetOtpState();
    } catch {
      setError("Failed to resend OTP. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, [canResendOtp, isLoading, formData.email, clearError, resetOtpState]);

  // ─── Back to Details ──────────────────────────────────────────────────────
  const handleBackToDetails = useCallback(() => {
    setCurrentStep("details");
    onStepChange?.("details");
    clearError();
    setOtpCode("");
    setOtpFieldError("");
  }, [clearError, onStepChange]);

  return (
    <div>
      <style>{signupInputStyles}</style>

      {currentStep === "details" && (
        <DetailsStep
          formData={formData}
          isLoading={isLoading}
          error={error}
          fieldErrors={fieldErrors}            // ← passes per-field errors down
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
          otpFieldError={otpFieldError}
          onOtpChange={setOtpCode}
          onVerify={handleVerifyOtp}
          onResend={handleResendOtp}
          onBack={handleBackToDetails}
        />
      )}

      {currentStep === "success" && <SuccessStep />}
    </div>
  );
}
