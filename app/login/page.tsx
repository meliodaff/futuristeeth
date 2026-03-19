"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { loginWithEmail } from "@/app/actions/auth";
import { IoEye, IoEyeOff } from "react-icons/io5";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const getFriendlyLoginError = (message: string) => {
    if (message.toLowerCase().includes("fetch failed")) {
      return "Check your internet connection please";
    }

    return message;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      if (!email || !password) {
        setError("Email and password are required");
        setIsLoading(false);
        return;
      }

      const result = await loginWithEmail(email, password);

      if (result.error) {
        setError(getFriendlyLoginError(result.error));
        setIsLoading(false);
      } else if (result.success && result.redirectUrl) {
        // Success - redirect on client side
        router.push(result.redirectUrl);
      }
    } catch (err) {
      setError("An error occurred during login. Please try again.");
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex">
      {/* Left: Branding (Hidden on Mobile) */}
      <div className="hidden lg:flex lg:w-1/2 bg-linear-to-br from-emerald-50 to-green-50 flex-col justify-center items-center p-12 text-center">
        {/* Logo */}
        <div className="w-24 h-24 bg-linear-to-br from-emerald-400 to-green-500 rounded-full flex items-center justify-center shadow-lg mb-6">
          <span className="text-5xl">🦷</span>
        </div>

        {/* Branding */}
        <h1 className="text-5xl font-bold text-gray-900 mb-3">Futuristeeth</h1>
        <p className="text-emerald-700 font-medium text-lg mb-3">
          Your Smile, Our Priority
        </p>

        {/* Message */}
        <p className="text-gray-600 text-sm leading-relaxed max-w-xs">
          Schedule appointments, access your dental records, and manage your
          oral health journey with ease.
        </p>
      </div>

      {/* Right: Login Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          {/* ✅ Back to landing button */}
          <div className="mb-4">
            <button
              type="button"
              onClick={() => router.push("/")}
              aria-label="Back"
              className="inline-flex items-center gap-2 text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 11-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
              Back
            </button>
          </div>

          {/* ✅ Mobile-only Admin Panel badge (since left side is hidden on mobile) */}
          <div className="mb-3 lg:hidden">
            <span
              aria-label="Admin Panel"
              className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold"
            >
              <svg
                className="h-3.5 w-3.5 text-emerald-700"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M10 2a1 1 0 01.894.553l1.447 2.894 3.197.465a1 1 0 01.554 1.706l-2.313 2.255.546 3.183a1 1 0 01-1.451 1.054L10 13.347l-2.874 1.513a1 1 0 01-1.451-1.054l.546-3.183-2.313-2.255a1 1 0 01.554-1.706l3.197-.465L9.106 2.553A1 1 0 0110 2z" />
              </svg>
              Admin Panel
            </span>
          </div>

          <div className="mb-8">
            <h2 className="text-3xl font-bold text-gray-900 mb-2">Welcome!</h2>
            <p className="text-gray-600">Sign in to your account</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email Input */}
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-2">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                disabled={isLoading}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent disabled:bg-gray-50 disabled:cursor-not-allowed text-gray-900 placeholder-gray-400"
                required
              />
            </div>

            {/* Password Input */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-gray-900">
                  Password
                </label>
                <a
                  href="#"
                  className="text-xs text-emerald-600 hover:text-emerald-700 font-medium"
                >
                  Forgot?
                </a>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  disabled={isLoading}
                  className="w-full px-4 py-2.5 pr-12 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent disabled:bg-gray-50 disabled:cursor-not-allowed text-gray-900 placeholder-gray-400"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={isLoading}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 disabled:cursor-not-allowed transition-colors"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <IoEyeOff className="w-5 h-5" />
                  ) : (
                    <IoEye className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-red-700 text-sm font-medium">{error}</p>
              </div>
            )}

            {/* Sign In Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-emerald-600 text-white font-medium py-2.5 rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-6"
            >
              {isLoading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          {/* Security */}
          <div className="mt-6 flex gap-2 p-3 bg-emerald-50 rounded-lg border border-emerald-100">
            <svg
              className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"
                clipRule="evenodd"
              />
            </svg>
            <p className="text-xs text-emerald-800">
              Your data is secure and encrypted.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
