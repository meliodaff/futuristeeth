"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signInAfterSignupAction } from "@/app/actions/signup";
import Image from "next/image";
import SignupForm from "./_components/signup/SignupForm";
import LeftPartBranding from "../_components/LeftPartBranding";

export default function SignupPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState<"details" | "otp" | "success">(
    "details",
  );

  const handleSignupSuccess = async (email?: string, password?: string) => {
    try {
      if (!email || !password) {
        router.push("/login");
        return;
      }

      // Wait for account to be fully created
      await new Promise((resolve) => setTimeout(resolve, 1500));

      // Use server action to sign in (more reliable than client-side)
      const signInResult = await signInAfterSignupAction(email, password);

      if (signInResult.error) {
        console.error("Sign-in failed:", signInResult.error);
        // Fall back to login page if sign-in fails
        router.push("/login");
        return;
      }

      // Wait for session to be established
      await new Promise((resolve) => setTimeout(resolve, 1000));

      // Redirect to patient dashboard
      router.push("/patient/home");
    } catch (error) {
      console.error("Sign-in process error:", error);
      router.push("/login");
    }
  };

  return (
    <div className="h-screen bg-white flex overflow-hidden">
      {" "}
      {/* ✅ h-screen + overflow-hidden */}
      {/* Left: Branding — fixed, never scrolls */}
      <LeftPartBranding />
      {/* Right: Signup Form — only this scrolls */}
      <div className="relative w-full lg:w-1/2 overflow-y-auto flex justify-center px-6 py-12 pt-20 lg:pt-12">
        <div className="absolute right-4 top-4 lg:hidden">
          <Image
            src="/futuristeeth-logo-2.png"
            alt="Futuristeeth"
            width={170}
            height={48}
            className="h-25 w-auto"
            priority
          />
        </div>{" "}
        {/* ✅ overflow-y-auto */}
        <div className="w-full max-w-md">
          {currentStep !== "otp" && (
            <>
              <div className="mb-4">
                <button
                  type="button"
                  onClick={() => router.push("/login")}
                  className="inline-flex items-center gap-2  cursor-pointer text-slate-500  hover:text-slate-900 transition hover:shadow-md px-3 py-1.5 rounded-full text-sm font-medium shadow-sm"
                >
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 11-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Go to Login
                </button>
              </div>

              <div className="mb-6">
                <h2 className="text-2xl font-bold text-gray-900">
                  Create Your Account
                </h2>
                <p className="text-gray-600 text-sm mt-1">
                  Join Futuristeeth and schedule your first appointment
                </p>
              </div>
            </>
          )}

          <SignupForm
            onSuccess={handleSignupSuccess}
            onStepChange={setCurrentStep}
          />
        </div>
      </div>
    </div>
  );
}
