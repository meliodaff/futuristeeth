"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  resetPasswordWithToken,
  checkResetTokenValidity,
} from "@/app/actions/auth";
import { IoEye, IoEyeOff } from "react-icons/io5";
import Image from "next/image";
import LeftPartBranding from "@/app/_components/LeftPartBranding";
import PasswordValidation from "@/app/signup/_components/signup/PasswordValidation";

export default function ResetPasswordForm() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [errorDetails, setErrorDetails] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isCheckingToken, setIsCheckingToken] = useState(true);
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  useEffect(() => {
    const checkToken = async () => {
      setIsCheckingToken(true);

      if (!token) {
        setError("Invalid or expired reset link");
        setErrorDetails(
          "The reset link may have expired or is invalid. Please request a new password reset.",
        );
        setIsCheckingToken(false);
        return;
      }

      // Check if token is valid and unused
      const validity = await checkResetTokenValidity(token);

      if (!validity.valid) {
        if (validity.reason === "already_used") {
          setError("Link has expired");
          setErrorDetails(
            "This password reset link has already been used. Please request a new password reset.",
          );
        } else if (validity.reason === "expired") {
          setError("Link has expired");
          setErrorDetails(
            "This password reset link has expired. Please request a new password reset.",
          );
        } else {
          setError("Invalid or expired reset link");
          setErrorDetails(
            "The reset link may have expired or is invalid. Please request a new password reset.",
          );
        }
      }

      setIsCheckingToken(false);
    };

    checkToken();
  }, [token]);

  const validatePassword = (pwd: string) => {
    if (pwd.length < 8) {
      return "Password must be at least 8 characters";
    }
    if (!/[A-Z]/.test(pwd)) {
      return "Password must contain at least one uppercase letter";
    }
    if (!/[a-z]/.test(pwd)) {
      return "Password must contain at least one lowercase letter";
    }
    if (!/[0-9]/.test(pwd)) {
      return "Password must contain at least one number";
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setErrorDetails(null);
    setSuccess(false);

    try {
      if (!password || !confirmPassword) {
        setError("Both password fields are required");
        setErrorDetails("Please fill in both password fields to continue.");
        return;
      }

      const passwordError = validatePassword(password);
      if (passwordError) {
        setError("Password doesn't meet requirements");
        setErrorDetails(passwordError);
        return;
      }

      if (password !== confirmPassword) {
        setError("Passwords do not match");
        setErrorDetails(
          "Please make sure both password entries are identical.",
        );
        return;
      }

      if (!token) {
        setError("Invalid reset link");
        setErrorDetails(
          "The reset link may have expired. Please request a new password reset.",
        );
        return;
      }

      setIsLoading(true);

      const result = await resetPasswordWithToken(token, password);

      if (result.error) {
        setError("Unable to reset password");
        setErrorDetails(result.error);
      } else {
        setSuccess(true);
        setPassword("");
        setConfirmPassword("");
        setTimeout(() => {
          router.push("/login");
        }, 2000);
      }
    } catch (err) {
      setError("Something went wrong");
      setErrorDetails(
        "An unexpected error occurred. Please try again or contact support.",
      );
      console.error("Password reset error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  if (error && !token) {
    return (
      <div className="min-h-screen bg-white flex">
        <div className="hidden lg:flex lg:w-1/2 bg-linear-to-br from-emerald-50 to-green-50 flex-col justify-center items-center p-12 text-center">
          <div className="w-24 h-24 bg-linear-to-br from-emerald-400 to-green-500 rounded-full flex items-center justify-center shadow-lg mb-6">
            <span className="text-5xl">🦷</span>
          </div>
          <h1 className="text-5xl font-bold text-gray-900 mb-3">
            Futuristeeth
          </h1>
        </div>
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
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg mb-6">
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
                  <p className="text-red-800 font-semibold text-sm">{error}</p>
                  {errorDetails && (
                    <p className="text-red-700 text-sm mt-1">{errorDetails}</p>
                  )}
                </div>
              </div>
            </div>
            <button
              onClick={() => router.push("/login/forgot-password")}
              className="w-full bg-emerald-600 text-white font-medium py-2.5 rounded-lg hover:bg-emerald-700 transition-colors"
            >
              Request New Reset Link
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (isCheckingToken) {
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
              className="h-10 w-auto"
              priority
            />
          </div>
          <div className="w-full max-w-md text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Verifying reset link...</p>
          </div>
        </div>
      </div>
    );
  }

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
            className="h-10 w-auto"
            priority
          />
        </div>
        <div className="w-full max-w-md">
          <div className="mb-8">
            <h2 className="text-3xl font-bold text-gray-900 mb-2">
              Create new password
            </h2>
            <p className="text-gray-600 text-sm">
              Enter a strong password to secure your account.
            </p>
          </div>

          {success ? (
            <div className="space-y-4">
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg">
                <div className="flex gap-3">
                  <svg
                    className="h-5 w-5 text-emerald-600 shrink-0"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <div>
                    <p className="text-emerald-800 font-medium">
                      Password reset successful!
                    </p>
                    <p className="text-emerald-700 text-sm mt-1">
                      Your password has been updated. Redirecting to login...
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : error ? (
            <div className="space-y-4">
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
              <button
                onClick={() => router.push("/login/forgot-password")}
                className="w-full bg-emerald-600 text-white font-medium py-2.5 rounded-lg hover:bg-emerald-700 transition-colors"
              >
                Request New Reset Link
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-900 mb-2">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    disabled={isLoading}
                    className="w-full px-4 py-2.5 pr-12 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-50 disabled:cursor-not-allowed text-gray-900 placeholder-gray-400"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    disabled={isLoading}
                    className="cursor-pointer absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 disabled:cursor-not-allowed transition-colors"
                  >
                    {showPassword ? (
                      <IoEye className="w-5 h-5" />
                    ) : (
                      <IoEyeOff className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-900 mb-2">
                  Confirm Password
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    disabled={isLoading}
                    className="w-full px-4 py-2.5 pr-12 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-50 disabled:cursor-not-allowed text-gray-900 placeholder-gray-400"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    disabled={isLoading}
                    className="cursor-pointer absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 disabled:cursor-not-allowed transition-colors"
                  >
                    {showConfirmPassword ? (
                      <IoEye className="w-5 h-5" />
                    ) : (
                      <IoEyeOff className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              <PasswordValidation password={password} />

              {error && (
                <div className="space-y-3">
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
                  {error.includes("expired") && (
                    <button
                      type="button"
                      onClick={() => router.push("/login/forgot-password")}
                      className="w-full bg-emerald-600 text-white font-medium py-2.5 rounded-lg hover:bg-emerald-700 transition-colors"
                    >
                      Request New Reset Link
                    </button>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={
                  isLoading ||
                  !password ||
                  !confirmPassword ||
                  password !== confirmPassword
                }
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
                    Updating...
                  </span>
                ) : (
                  "Update Password"
                )}
              </button>

              <div className="text-center pt-4">
                <p className="text-sm text-gray-600">
                  <button
                    type="button"
                    onClick={() => router.push("/login")}
                    className="cursor-pointer text-gray-500 hover:text-gray-800 font-medium"
                  >
                    Back to login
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
