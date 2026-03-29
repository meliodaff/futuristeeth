"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { IoSettings, IoLogOut, IoNotifications, IoMoon } from "react-icons/io5";
import { FaSun } from "react-icons/fa";
import { createBrowserClient } from "@supabase/ssr";

interface HeaderProps {
  patientName?: string;
  dateFormatted?: string;
  profileImage?: string;
}

export default function Header({
  patientName = "Patient",
  dateFormatted,
  profileImage,
}: HeaderProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [currentTime, setCurrentTime] = useState("");
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notificationRef = useRef<HTMLDivElement>(null);

  const mockNotifications = [
    { id: "1", message: "Your appointment is confirmed for tomorrow", time: "5 minutes ago", read: false },
    { id: "2", message: "Reminder: Dental checkup next Monday", time: "2 hours ago", read: false },
    { id: "3", message: "Your dental record has been updated", time: "1 day ago", read: true },
  ];

  const unreadCount = mockNotifications.filter((n) => !n.read).length;

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setIsNotificationOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // ✅ Logout — signs out locally, clears cookies, hard replaces to /login
  const handleLogout = async () => {
    setIsLoggingOut(true);
    setIsDropdownOpen(false);

    try {
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
      );

      // Sign out locally — clears the in-memory session
      await supabase.auth.signOut({ scope: "local" });

      // Manually clear all Supabase auth cookies
      document.cookie.split(";").forEach((c) => {
        const name = c.trim().split("=")[0];
        if (name.includes("sb-") || name.includes("supabase")) {
          document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
        }
      });
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      // Replace so back button won't return to patient page
      window.location.replace("/login");
    }
  };

  return (
    <header className="bg-white border-b border-gray-300 shadow-sm sticky top-0 z-30">
      <div className="px-4 sm:px-6 md:px-8 py-3">
        <div className="flex items-center justify-between gap-4">

          <div className="flex-1">
            <p className="text-sm font-semibold text-gray-800 hidden sm:block">
              Welcome back, <span className="text-emerald-600">{patientName}</span> 👋
            </p>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <div className="hidden sm:block text-right">
              <p className="text-xs font-semibold text-black">{dateFormatted}</p>
              <p className="text-xs text-gray-600 font-mono">{currentTime}</p>
            </div>

            <div className="hidden sm:block w-px h-6 bg-gray-300" />

            <button
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
              aria-label="Toggle dark mode"
            >
              {isDarkMode ? <FaSun className="w-5 h-5 text-black" /> : <IoMoon className="w-5 h-5 text-black" />}
            </button>

            <div className="relative" ref={notificationRef}>
              <button
                onClick={() => setIsNotificationOpen(!isNotificationOpen)}
                className="relative p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
                aria-label="Notifications"
              >
                <IoNotifications className="w-5 h-5 text-black" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex items-center justify-center w-4 h-4 text-xs font-bold text-white bg-red-500 rounded-full">
                    {unreadCount}
                  </span>
                )}
              </button>

              {isNotificationOpen && (
                <div className="absolute right-0 mt-1 w-72 max-h-80 bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden z-50">
                  <div className="px-3 py-2 border-b border-gray-200 bg-gray-50">
                    <p className="text-xs font-semibold text-black">Notifications</p>
                  </div>
                  <div className="overflow-y-auto max-h-72">
                    {mockNotifications.map((n) => (
                      <div key={n.id} className={`px-3 py-2 border-b border-gray-100 hover:bg-gray-50 cursor-pointer ${!n.read ? "bg-gray-50" : ""}`}>
                        <div className="flex items-start gap-2">
                          {!n.read && <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1 flex-shrink-0" />}
                          <div className="flex-1 min-w-0">
                            <p className="text-xs text-black font-medium">{n.message}</p>
                            <p className="text-xs text-gray-500 mt-0.5">{n.time}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="flex items-center p-1 rounded-lg hover:bg-gray-100 transition-colors"
                aria-label="Profile menu"
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-400 to-green-500 flex items-center justify-center text-white font-bold shadow-sm overflow-hidden">
                  {profileImage ? (
                    <img src={profileImage} alt={patientName} className="w-full h-full rounded-full object-cover" />
                  ) : (
                    <span className="text-sm">{patientName.charAt(0).toUpperCase()}</span>
                  )}
                </div>
              </button>

              {isDropdownOpen && (
                <div className="absolute right-0 mt-1 w-44 bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden z-50">
                  <div className="px-3 py-2 border-b border-gray-200 bg-gray-50">
                    <p className="text-xs font-semibold text-black truncate">{patientName}</p>
                    <p className="text-xs text-emerald-600">Patient</p>
                  </div>
                  <div className="py-1">
                    <Link
                      href="/patient/profile"
                      onClick={() => setIsDropdownOpen(false)}
                      className="flex items-center gap-2 px-3 py-1.5 text-xs text-black hover:bg-gray-100 transition-colors"
                    >
                      <IoSettings className="w-4 h-4" />
                      <span>Settings</span>
                    </Link>
                    <button
                      onClick={handleLogout}
                      disabled={isLoggingOut}
                      className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 transition-colors border-t border-gray-200 disabled:opacity-50"
                    >
                      <IoLogOut className="w-4 h-4" />
                      <span>{isLoggingOut ? "Logging out..." : "Logout"}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}