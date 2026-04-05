"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function SuccessStep() {
  const router = useRouter();

  useEffect(() => {
    // Redirect to patient dashboard after 2 seconds
    const redirectTimer = setTimeout(() => {
      router.push("/patient/home");
    }, 2000);

    return () => clearTimeout(redirectTimer);
  }, [router]);

  return (
    <div className="text-center space-y-4">
      <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto">
        <svg
          className="w-8 h-8 text-emerald-600"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M5 13l4 4L19 7"
          />
        </svg>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-1">
          Account Created Successfully!
        </h3>
        <p className="text-gray-600 text-sm">
          Welcome to Futuristeeth! Your patient account has been created and you're being signed in.
        </p>
      </div>

      <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-lg text-sm text-emerald-800">
        <p>Redirecting to your dashboard...</p>
      </div>
    </div>
  );
}