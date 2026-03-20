"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { IoSettings, IoLogOut, IoNotifications, IoMoon } from "react-icons/io5";
import { FaSun } from "react-icons/fa";
import { logoutUser } from "@/app/actions/auth";

interface HeaderProps {
  receptionistName?: string;
  dayName?: string;
  dateFormatted?: string;
  profileImage?: string;
}

export default function Header({
  receptionistName = "Receptionist",
  dayName,
  dateFormatted,
  profileImage,
}: HeaderProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [currentTime, setCurrentTime] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notificationRef = useRef<HTMLDivElement>(null);

  // Mock notifications data
  const mockNotifications = [
    {
      id: "1",
      message: "New appointment request from Juan dela Cruz",
      time: "5 minutes ago",
      read: false,
    },
    {
      id: "2",
      message: "Patient Maria Santos has an outstanding bill",
      time: "1 hour ago",
      read: false,
    },
    {
      id: "3",
      message: "Appointment APT-010 confirmed for tomorrow",
      time: "3 hours ago",
      read: true,
    },
  ];

  const unreadCount = mockNotifications.filter((n) => !n.read).length;

  // Update time every second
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

  // Close dropdowns when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target as Node)
      ) {
        setIsNotificationOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await logoutUser();
  };

  return (
    <header className="bg-white border-b border-gray-300 shadow-sm sticky top-0 z-30">
      <div className="px-4 sm:px-6 md:px-8 py-3">
        {/* Single Row Layout */}
        <div className="flex items-center justify-between gap-4">
          {/* LEFT: Search Patient */}
          <div className="flex-1 max-w-3xs">
            <input
              type="text"
              placeholder="Search patient..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs text-black placeholder:text-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-400 bg-white"
            />
          </div>

          {/* RIGHT: Date, Time, Dark Mode, Notifications, Profile */}
          <div className="flex items-center gap-2 flex-shrink-0">
            {/* Date & Time */}
            <div className="hidden sm:block text-right">
              <p className="text-xs font-semibold text-black">{dateFormatted}</p>
              <p className="text-xs text-gray-600 font-mono">{currentTime}</p>
            </div>

            {/* Divider */}
            <div className="hidden sm:block w-px h-6 bg-gray-300" />

            {/* Dark Mode Toggle */}
            <button
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-400"
              aria-label="Toggle dark mode"
            >
              {isDarkMode ? (
                <FaSun className="w-5 h-5 text-black" />
              ) : (
                <IoMoon className="w-5 h-5 text-black" />
              )}
            </button>

            {/* Notifications */}
            <div className="relative" ref={notificationRef}>
              <button
                onClick={() => setIsNotificationOpen(!isNotificationOpen)}
                className="relative p-1.5 rounded-lg hover:bg-gray-100 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-400"
                aria-label="Notifications"
              >
                <IoNotifications className="w-5 h-5 text-black" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex items-center justify-center w-4 h-4 text-xs font-bold text-white bg-red-500 rounded-full">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* Notifications Dropdown */}
              {isNotificationOpen && (
                <div className="absolute right-0 mt-1 w-72 max-h-80 bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden animate-in fade-in slide-in-from-top-2 z-50">
                  <div className="px-3 py-2 border-b border-gray-200 bg-gray-50">
                    <p className="text-xs font-semibold text-black">
                      Notifications
                    </p>
                  </div>
                  <div className="overflow-y-auto max-h-72">
                    {mockNotifications.length === 0 ? (
                      <div className="px-4 py-4 text-center text-xs text-gray-500">
                        No notifications
                      </div>
                    ) : (
                      mockNotifications.map((notification) => (
                        <div
                          key={notification.id}
                          className={`px-3 py-2 border-b border-gray-100 hover:bg-gray-50 transition-colors cursor-pointer ${
                            !notification.read ? "bg-gray-50" : ""
                          }`}
                        >
                          <div className="flex items-start gap-2">
                            {!notification.read && (
                              <div className="w-1.5 h-1.5 rounded-full bg-black mt-1 flex-shrink-0" />
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="text-xs text-black font-medium">
                                {notification.message}
                              </p>
                              <p className="text-xs text-gray-600 mt-0.5">
                                {notification.time}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Picture Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="flex items-center p-1 rounded-lg hover:bg-gray-100 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-400"
                aria-label="Profile menu"
                aria-expanded={isDropdownOpen}
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-400 to-green-500 flex items-center justify-center text-white font-bold shadow-sm overflow-hidden">
                  {profileImage ? (
                    <img
                      src={profileImage}
                      alt={receptionistName}
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <span className="text-sm">
                      {receptionistName.charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
              </button>

              {/* Profile Dropdown Menu */}
              {isDropdownOpen && (
                <div className="absolute right-0 mt-1 w-44 bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden animate-in fade-in slide-in-from-top-2">
                  <div className="px-3 py-2 border-b border-gray-200 bg-gray-50">
                    <p className="text-xs font-semibold text-black">
                      {receptionistName}
                    </p>
                  </div>
                  <div className="py-1">
                    <Link
                      href="/receptionist/setting"
                      onClick={() => setIsDropdownOpen(false)}
                      className="flex items-center gap-2 px-3 py-1.5 text-xs text-black hover:bg-gray-100 transition-colors"
                    >
                      <IoSettings className="w-4 h-4" />
                      <span>Settings</span>
                    </Link>
                    <button
                      onClick={() => {
                        setIsDropdownOpen(false);
                        handleLogout();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 transition-colors border-t border-gray-200"
                    >
                      <IoLogOut className="w-4 h-4" />
                      <span>Logout</span>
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