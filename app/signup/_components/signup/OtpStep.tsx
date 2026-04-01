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
  otpFieldError: string;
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
  otpFieldError,
  onOtpChange,
  onVerify,
  onResend,
  onBack,
  onGoBackToFix,
}: OtpStepProps) {
  const isExpired = otpTimeLeft <= 0;
  const hasFieldError = !!otpFieldError;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <button
          onClick={onBack}
          className="flex items-center gap-1 text-gray-500 hover:text-gray-700 mb-4 text-sm" // ✅ gray instead of emerald
        >
          ← Back
        </button>
        <h1 className="text-2xl font-bold text-gray-900">Verify Your Email</h1>
        <p className="text-gray-500 mt-1">Enter the OTP sent to your email</p>
      </div>

      {/* OTP Sent Info — neutral gray instead of green */}
      <div className="bg-gray-50 border border-gray-200 p-4 rounded-xl"> 
        <p className="text-gray-700">
          OTP sent to <strong className="text-gray-900">{email}</strong>
        </p>
        <p className="text-xs text-gray-500 mt-1">
          Valid for{" "}
          <strong className="text-emerald-600">{formatTimeLeft(otpTimeLeft)}</strong> 
          {isExpired && <span className="text-red-600"> (Expired)</span>}
        </p>
      </div>

      {/* Error */}
      <ErrorAlert error={error} errorType={errorType} onGoBack={onGoBackToFix} />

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
          onChange={(e) => onOtpChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder="000000"
          autoComplete="one-time-code"
          className={`w-full px-6 py-4 border rounded-xl focus:outline-none focus:ring-2 text-center text-3xl tracking-[12px] font-mono bg-white text-gray-900 transition-colors ${
            hasFieldError
              ? "border-red-400 focus:ring-red-300 focus:border-red-400 bg-red-50"
              : "border-gray-300 focus:ring-emerald-500 focus:border-emerald-500"
          }`}
          disabled={isLoading || isExpired}
        />
        {hasFieldError ? (
          <p className="mt-2 text-xs text-red-500 flex items-center gap-1">
            <svg className="w-3 h-3 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm-.75-11.25a.75.75 0 011.5 0v4.5a.75.75 0 01-1.5 0v-4.5zm.75 7.5a.75.75 0 100-1.5.75.75 0 000 1.5z"
                clipRule="evenodd"
              />
            </svg>
            {otpFieldError}
          </p>
        ) : (
          <p className="text-xs text-gray-400 mt-2 text-center">
            Check your inbox (and spam folder)
          </p>
        )}
      </div>

      {/* Verify Button — keep green but slightly toned */}
      <button
        onClick={onVerify}
        disabled={isLoading || otpCode.length !== 6 || isExpired}
        className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 disabled:text-gray-500 text-white font-semibold py-3.5 rounded-xl transition-all text-base"
      >
        {isLoading ? "Verifying OTP..." : "Verify OTP"}
      </button>

      {/* Resend OTP */}
      <div className="text-center">
        {resendCooldown > 0 ? (
          <p className="text-gray-400 text-sm">
            You can resend OTP in{" "}
            <span className="text-gray-600 font-medium">{resendCooldown} seconds</span>
          </p>
        ) : (
          <button
            onClick={onResend}
            disabled={!canResendOtp || isLoading}
            className="text-emerald-600 hover:text-emerald-700 font-medium disabled:text-gray-400 text-sm underline underline-offset-2"
          >
            Resend OTP
          </button>
        )}
      </div>

    </div>
  );
}