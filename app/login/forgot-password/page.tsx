"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { sendPasswordResetEmail } from "@/app/actions/auth";
import Image from "next/image";
import LeftPartBranding from "@/app/_components/LeftPartBranding";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [errorDetails, setErrorDetails] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [resendCooldownSeconds, setResendCooldownSeconds] = useState(0);
  const [showResendCooldown, setShowResendCooldown] = useState(false);
  const router = useRouter();

  const isValidEmail = (emailValue: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(emailValue);
  };

  const requestPasswordReset = async (targetEmail: string) => {
    const result = await sendPasswordResetEmail(targetEmail);

    if (result.success) {
      setSuccess(true);
      setResendCooldownSeconds(60);
      setShowResendCooldown(false);
      return true;
    }

    setError("Email is not registered");
    setErrorDetails(
      result.error ||
        "Please try again or contact support if the problem persists.",
    );
    return false;
  };

  useEffect(() => {
    if (resendCooldownSeconds <= 0) {
      return;
    }

    const timer = window.setInterval(() => {
      setResendCooldownSeconds((current) => {
        if (current <= 1) {
          window.clearInterval(timer);
          return 0;
        }

        return current - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [resendCooldownSeconds]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setErrorDetails(null);
    setSuccess(false);

    if (!email.trim()) {
      setError("Email address is required");
      setErrorDetails(
        "Please enter your email address to reset your password.",
      );
      return;
    }

    if (!isValidEmail(email)) {
      setError("Invalid email format");
      setErrorDetails(
        "Please enter a valid email address (e.g., user@example.com).",
      );
      return;
    }

    setIsLoading(true);

    try {
      await requestPasswordReset(email);
    } catch (err) {
      setError("Something went wrong");
      setErrorDetails(
        "An unexpected error occurred. Please try again in a moment.",
      );
      console.error("Password reset error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email.trim()) {
      setError("Email address is required");
      setErrorDetails(
        "Your email address is missing. Please go back and enter it again.",
      );
      setSuccess(false);
      return;
    }

    if (resendCooldownSeconds > 0) {
      setShowResendCooldown(true);
      return;
    }

    setError("");
    setErrorDetails(null);
    setShowResendCooldown(false);
    setIsLoading(true);

    try {
      await requestPasswordReset(email);
    } catch (err) {
      setError("Something went wrong");
      setErrorDetails(
        "An unexpected error occurred. Please try again in a moment.",
      );
      console.error("Password reset resend error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex">
      <LeftPartBranding />

      <div className="relative w-full lg:w-1/2 flex items-center justify-center px-6 py-12 pt-20 lg:pt-12">
        <div className="absolute right-4 top-4 lg:hidden">
          <Image
            src="/futuristeeth-logo-2.png"
            alt="Futuristeeth"
            width={170}
            height={48}
            className="h-25 w-auto"
            priority
          />
        </div>
        <div className="w-full max-w-md">
          <div className="mb-4">
            <button
              type="button"
              onClick={() => router.push("/login")}
              className="inline-flex items-center gap-2 cursor-pointer text-slate-500  hover:text-slate-900 transition hover:shadow-md px-3 py-1.5 rounded-full text-sm font-medium shadow-sm"
            >
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-sm border border-slate-100">
                <svg
                  className="h-3.5 w-3.5"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 11-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
              </span>
              Back
            </button>
          </div>

          <div className="mb-8">
            <h2 className="text-3xl font-bold text-gray-900 mb-2">
              Reset your password
            </h2>
            <p className="text-gray-600 text-sm">
              Enter your email address and we'll send you a link to reset your
              password.
            </p>
          </div>

          {success ? (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div className="relative overflow-hidden p-6 sm:p-7 border border-slate-200 bg-white rounded-2xl shadow-lg shadow-slate-900/5">
                <div className="absolute -top-10 -right-10 h-28 w-28 rounded-full bg-blue-100/70 blur-2xl" />
                <div className="flex gap-4 relative items-start">
                  <svg
                    className="h-9 w-9 text-blue-600 shrink-0 p-1.5 bg-blue-50 border border-blue-200 rounded-xl"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <div className="space-y-2">
                    <p className="text-slate-900 font-semibold tracking-tight">
                      Check your email
                    </p>
                    <p className="text-slate-600 text-sm leading-7">
                      We've sent a password reset link to{" "}
                      <strong className="text-slate-900">{email}</strong>.
                      Please check your inbox and follow the instructions.
                    </p>
                    <p className="text-slate-500 text-xs leading-6">
                      ✓ Check your spam/junk folder if you don't see it in a few
                      minutes
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 text-sm text-slate-600">
                <span>Didn't receive the email?</span>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={isLoading}
                  className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-blue-700 font-medium hover:bg-blue-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? "Resending..." : "Try again"}
                </button>
              </div>
              {isLoading && (
                <p className="text-center text-xs text-slate-500">
                  Sending can take up to 30 seconds.
                </p>
              )}
              {showResendCooldown && resendCooldownSeconds > 0 && (
                <p className="text-center text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-3 py-1 w-fit mx-auto">
                  Please wait {resendCooldownSeconds}s before trying again.
                </p>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-900 mb-2">
                  Email Address
                </label>
                <div className="relative">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    disabled={isLoading}
                    className={`w-full px-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:border-transparent disabled:bg-gray-50 disabled:cursor-not-allowed text-gray-900 placeholder-gray-400 transition-colors ${
                      error && !isValidEmail(email) && email
                        ? "border-red-300 focus:ring-red-500"
                        : "border-gray-300 focus:ring-blue-500"
                    }`}
                    required
                  />
                  {email && isValidEmail(email) && !error && (
                    <svg
                      className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 text-emerald-500"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                        clipRule="evenodd"
                      />
                    </svg>
                  )}
                </div>
              </div>

              {error && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                  <div className="flex gap-3">
                    <svg
                      className="h-5 w-5 text-red-600 shrink-0 mt-0.5"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                        clipRule="evenodd"
                      />
                    </svg>
                    <div className="flex-1">
                      <p className="text-red-800 font-semibold text-sm">
                        {error}
                      </p>
                      {errorDetails && (
                        <p className="text-red-700 text-sm mt-1">
                          {errorDetails}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading || !email.trim()}
                className="cursor-pointer w-full bg-emerald-600 text-white font-medium py-2.5 rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-6"
              >
                {isLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg
                      className="animate-spin h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      ></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      ></path>
                    </svg>
                    Sending...
                  </span>
                ) : (
                  "Send Reset Link"
                )}
              </button>
              {isLoading && (
                <p className="text-center text-xs text-slate-500 mt-2">
                  Sending can take up to 30 seconds.
                </p>
              )}

              <div className="text-center pt-4">
                <p className="text-sm text-gray-600">
                  Remember your password?{" "}
                  <button
                    type="button"
                    onClick={() => router.push("/login")}
                    className="cursor-pointer font-medium text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 transition"
                  >
                    Sign in
                  </button>
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
