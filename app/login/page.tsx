"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { loginWithEmail } from "@/app/actions/auth";
import { IoEye, IoEyeOff } from "react-icons/io5";
import Image from "next/image";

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
        router.push(result.redirectUrl);
      }
    } catch (err) {
      setError("An error occurred during login. Please try again.");
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex">
      {/* Left: Branding only — no signup CTA */}
      <div className="relative hidden overflow-hidden lg:flex lg:w-1/2 bg-[radial-gradient(circle_at_45%_45%,#1f7a70_0%,#045458_62%,#03484a_100%)] flex-col justify-center items-center p-12 text-center">
        <div className="pointer-events-none absolute inset-0 opacity-35 [background:radial-gradient(circle_at_22%_34%,#7ff7ed3b_0%,transparent_40%),radial-gradient(circle_at_84%_60%,#2a8e7f50_0%,transparent_42%)]" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.14] [background:conic-gradient(from_220deg_at_50%_50%,#ffffff00_0deg,#82f4ef33_95deg,#ffffff00_180deg,#9ecfff2f_260deg,#ffffff00_360deg)]" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.1] [background-size:32px_32px] [background-image:linear-gradient(135deg,#ffffff1a_10%,transparent_10%,transparent_50%,#ffffff1a_50%,#ffffff1a_60%,transparent_60%,transparent)]" />
        <div className="pointer-events-none absolute -left-20 top-16 h-56 w-56 rounded-full border border-[#a0f3ee44]" />
        <div className="pointer-events-none absolute -right-10 bottom-16 h-36 w-36 rounded-[1.8rem] border border-[#ffe08a4f]" />
        <div className="pointer-events-none absolute right-16 top-24 h-9 w-9 rotate-12 rounded-lg border border-[#ffcd0860]" />

        <div className="relative z-10 mx-auto flex max-w-xl flex-col items-center text-center">
          <div className="mb-1 flex items-center justify-center">
            <Image
              src="/futuristeeth-logo-2.png"
              alt="Futuristeeth logo"
              width={220}
              height={220}
              priority
              className="h-48 w-48 object-contain object-center drop-shadow-[0_10px_20px_#022f316e]"
            />
          </div>
          <h1 className="mb-3 mt-0 text-5xl font-black uppercase tracking-wide text-[#ffcd08] drop-shadow-[0_0_8px_#ffd84a26]">
            Futuristeeth
          </h1>
          <p className="mb-3 text-[#d9edf1] text-lg font-semibold">
            Your Smile, Our Priority
          </p>
          <p className="max-w-xs text-sm leading-relaxed text-[#c2dbe0]">
            Schedule appointments, access your dental records, and manage your
            oral health journey with ease.
          </p>

          <div className="mt-8 rounded-full border border-[#4bf1ed80] bg-[#0b6364d0] px-5 py-2 text-[0.68rem] font-bold uppercase tracking-[0.2em] text-[#d2e3e4]">
            Trusted Dental Experience
          </div>
        </div>
      </div>

      {/* Right: Login Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          {/* Back button */}
          <div className="mb-4">
            <button
              type="button"
              onClick={() => router.push("/")}
              className="inline-flex items-center gap-2 cursor-pointer text-slate-500  hover:text-slate-900 px-3 py-1.5 rounded-full text-sm font-medium transition shadow-sm hover:shadow-md"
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
              Welcome back!
            </h2>
            <p className="text-gray-600">Sign in to your account</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email */}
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
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-50 disabled:cursor-not-allowed text-gray-900 placeholder-gray-400"
                required
              />
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-gray-900">
                  Password
                </label>
                <a
                  href="/login/forgot-password"
                  className="text-xs text-gray-500 hover:text-gray-800 font-medium"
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
                    <IoEyeOff className="w-5 h-5" />
                  ) : (
                    <IoEye className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-red-700 text-sm font-medium">{error}</p>
              </div>
            )}

            {/* Sign In */}
            <button
              type="submit"
              disabled={isLoading}
              className="cursor-pointer w-full bg-emerald-600 text-white font-medium py-2.5 rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-2"
            >
              {isLoading ? "Signing in..." : "Sign In"}
            </button>

            {/* ✅ New to Futuristeeth — under sign in button */}
            <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-center shadow-sm">
              <p className="text-sm font-medium text-slate-700 mb-3">
                New to Futuristeeth?
              </p>
              <button
                type="button"
                onClick={() => router.push("/signup")}
                className="cursor-pointer w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-linear-to-r from-blue-500 to-indigo-500 text-white font-semibold shadow-md shadow-blue-600/20 hover:from-blue-700 hover:to-indigo-700 hover:shadow-lg hover:shadow-blue-600/25 transition-all"
              >
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/20">
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                    />
                  </svg>
                </span>
                Create an Account
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
