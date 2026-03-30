"use client";

import { ErrorType } from "./types";
import ErrorAlert from "./ErrorAlert";

interface OtpStepProps {
  email: string;
  otpCode: string;
  otpTimeLeft: number;
  canResendOtp: boolean;
  resendCooldown: number;
  isLoading: boolean;
  error: string;
  errorType: ErrorType;
  onOtpChange: (value: string) => void;
  onVerify: () => void;
  onResend: () => void;
  onBack: () => void;
  onGoBackToFix: () => void;
}

function formatTimeLeft(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${minutes}:${secs.toString().padStart(2, "0")}`;
}

export default function OtpStep({
  email,
  otpCode,
  otpTimeLeft,
  canResendOtp,
  resendCooldown,
  isLoading,
  error,
  errorType,
  onOtpChange,
  onVerify,
  onResend,
  onBack,
  onGoBackToFix,
}: OtpStepProps) {
  const isExpired = otpTimeLeft <= 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <button
          onClick={onBack}
          className="flex items-center gap-1 text-emerald-600 hover:text-emerald-700 mb-4"
        >
          ← Back
        </button>

        <h1 className="text-2xl font-bold text-gray-900">Verify Your Email</h1>
        <p className="text-gray-600 mt-1">Enter the OTP sent to your email</p>
      </div>

      {/* OTP Sent Info */}
      <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl">
        <p className="text-emerald-800">
          OTP sent to <strong>{email}</strong>
        </p>
        <p className="text-xs text-emerald-700 mt-1">
          Valid for <strong>{formatTimeLeft(otpTimeLeft)}</strong>
          {isExpired && <span className="text-red-600"> (Expired)</span>}
        </p>
      </div>

      {/* Error Handling - Improved */}
      <ErrorAlert 
        error={error} 
        errorType={errorType} 
        onGoBack={onGoBackToFix} 
      />

      {/* OTP Input */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Enter OTP Code (6 digits) *
        </label>
        <input
          type="text"
          inputMode="numeric"
          maxLength={6}
          value={otpCode}
          onChange={(e) => 
            onOtpChange(e.target.value.replace(/\D/g, "").slice(0, 6))
          }
          placeholder="000000"
          autoComplete="one-time-code"
          className="w-full px-6 py-4 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-center text-3xl tracking-[12px] font-mono"
          disabled={isLoading || isExpired}
        />
        <p className="text-xs text-gray-500 mt-2 text-center">
          Check your inbox (and spam folder)
        </p>
      </div>

      {/* Verify Button */}
      <button
        onClick={onVerify}
        disabled={isLoading || otpCode.length !== 6 || isExpired}
        className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-400 text-white font-semibold py-3.5 rounded-xl transition-all text-base"
      >
        {isLoading ? "Verifying OTP..." : "Verify OTP"}
      </button>

      {/* Resend Section */}
      <div className="text-center">
        {resendCooldown > 0 ? (
          <p className="text-gray-500 text-sm">
            You can resend OTP in {resendCooldown} seconds
          </p>
        ) : (
          <button
            onClick={onResend}
            disabled={!canResendOtp || isLoading}
            className="text-emerald-600 hover:text-emerald-700 font-medium disabled:text-gray-400"
          >
            Resend OTP
          </button>
        )}
      </div>

      {/* Back to Details - More visible when there's an account error */}
      {(errorType === "account" || error) && (
        <button
          onClick={onGoBackToFix}
          className="w-full text-gray-600 hover:text-gray-800 py-2 text-sm font-medium"
        >
          ← Go back and fix my details
        </button>
      )}

      <div className="text-center text-xs text-gray-500 pt-4">
        Already have an account?{" "}
        <a href="/login" className="text-emerald-600 hover:underline">
          Login here
        </a>
      </div>
    </div>
  );
}