"use client";

import { IoPersonOutline } from "react-icons/io5";

export default function ProfilePage() {
  return (
    <div className="flex items-center justify-center min-h-[calc(100vh-180px)]">
      <div className="text-center space-y-4">
        <div className="flex justify-center">
          <div className="w-20 h-20 bg-gradient-to-br from-purple-100 to-purple-200 rounded-2xl flex items-center justify-center">
            <IoPersonOutline className="w-10 h-10 text-purple-600" />
          </div>
        </div>
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-gray-900">Coming Soon</h1>
          <p className="text-gray-600 text-lg">Profile Settings</p>
          <p className="text-gray-500 text-sm max-w-md mx-auto">
            We're building your personal profile management page. Soon you'll be able to update your information, preferences, and account settings all in one place.
          </p>
        </div>
        <div className="pt-4">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-purple-50 rounded-lg border border-purple-200">
            <div className="w-2 h-2 bg-purple-600 rounded-full animate-pulse" />
            <span className="text-sm text-purple-600 font-medium">Working on it...</span>
          </div>
        </div>
      </div>
    </div>
  );
}
