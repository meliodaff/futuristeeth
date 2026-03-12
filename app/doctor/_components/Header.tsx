"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { IoSettings, IoLogOut } from "react-icons/io5";
import { logoutUser } from "@/app/actions/auth";

interface HeaderProps {
  doctorName?: string;
  dayName?: string;
  dateFormatted?: string;
  profileImage?: string;
}

export default function Header({
  doctorName = "Doctor",
  dayName,
  dateFormatted,
  profileImage,
}: HeaderProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await logoutUser();
  };

  return (
    <header className="bg-white border-b border-emerald-200 shadow-sm sticky top-0 z-30">
      <div className="px-4 sm:px-6 md:px-8 py-4 flex items-center justify-between">
        {/* Left side - Greeting and Date */}
        <div className="flex-1">
          <h2 className="text-lg sm:text-xl md:text-2xl font-bold text-emerald-900">
            Welcome, Dr. {doctorName}!
          </h2>
          {dayName && dateFormatted && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 text-sm text-emerald-600 mt-1">
              <span className="font-semibold">{dayName},</span>
              <span>{dateFormatted}</span>
            </div>
          )}
        </div>

        {/* Right side - Profile Picture and Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="flex items-center gap-3 p-2 rounded-lg hover:bg-emerald-50 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500"
            aria-label="Profile menu"
            aria-expanded={isDropdownOpen}
          >
            {/* Profile Picture */}
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-gradient-to-br from-emerald-400 to-green-500 flex items-center justify-center text-white font-bold shadow-md hover:shadow-lg transition-shadow">
              {profileImage ? (
                <img
                  src={profileImage}
                  alt={`Dr. ${doctorName}`}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <span className="text-lg sm:text-xl">
                  {doctorName.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
          </button>

          {/* Dropdown Menu */}
          {isDropdownOpen && (
            <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-emerald-200 overflow-hidden animate-in fade-in slide-in-from-top-2">
              {/* Profile Header */}
              <div className="px-4 py-3 border-b border-emerald-100 bg-emerald-50/50">
                <p className="text-sm font-semibold text-emerald-900">
                  Dr. {doctorName}
                </p>
              </div>

              {/* Menu Items */}
              <div className="py-2">
                <Link
                  href="/doctor/setting"
                  onClick={() => setIsDropdownOpen(false)}
                  className="flex items-center gap-3 px-4 py-2 text-sm text-emerald-700 hover:bg-emerald-50 transition-colors"
                >
                  <IoSettings className="w-4 h-4" />
                  <span>Settings</span>
                </Link>
                <button
                  onClick={() => {
                    setIsDropdownOpen(false);
                    handleLogout();
                  }}
                  className="w-full flex items-center gap-3 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors border-t border-emerald-100"
                >
                  <IoLogOut className="w-4 h-4" />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
