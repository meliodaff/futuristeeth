"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  IoSettings,
  IoLogOut,
  IoNotifications,
  IoCalendarOutline,
  IoDocumentTextOutline,
} from "react-icons/io5";
import { logoutUser } from "@/app/actions/auth";
import AppointmentSearchBar from "@/app/doctor/appointment/_components/AppointmentSearchBar";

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
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notificationRef = useRef<HTMLDivElement>(null);

  // Mock notifications data
  const mockNotifications = [
    {
      id: "1",
      message: "Appointment scheduled with John Doe",
      time: "5 minutes ago",
      read: false,
    },
    {
      id: "2",
      message: "Patient Jane Smith cancelled appointment",
      time: "1 hour ago",
      read: false,
    },
    {
      id: "3",
      message: "New prescription request from patient",
      time: "3 hours ago",
      read: true,
    },
  ];

  const unreadCount = mockNotifications.filter((n) => !n.read).length;

  // Close dropdown when clicking outside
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
      <div className="px-4 sm:px-6 md:px-8 py-4">
        {/* First Row - Greeting and Date */}
        <div className="flex items-start justify-between gap-4 mb-3">
          {/* Left side - Greeting */}
          <div className="flex-1 min-w-0">
            <h2 className="text-lg sm:text-xl md:text-2xl font-bold text-black">
              Welcome, Dr. {doctorName}!
            </h2>
            {dayName && dateFormatted && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 text-sm text-black mt-1">
                <span className="font-semibold">{dayName},</span>
                <span>{dateFormatted}</span>
              </div>
            )}
          </div>

          {/* Right side - Notifications and Profile Picture */}
          <div className="flex items-center gap-4 flex-shrink-0">
            {/* Notifications */}
            <div className="relative" ref={notificationRef}>
              <button
                onClick={() => setIsNotificationOpen(!isNotificationOpen)}
                className="relative p-2 rounded-lg hover:bg-emerald-50 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500"
                aria-label="Notifications"
              >
                <IoNotifications className="w-6 h-6 text-black" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-red-500 rounded-full">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* Notifications Dropdown */}
              {isNotificationOpen && (
                <div className="absolute right-0 mt-2 w-80 max-h-96 bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden animate-in fade-in slide-in-from-top-2 z-50">
                  {/* Header */}
                  <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
                    <p className="text-sm font-semibold text-black">
                      Notifications
                    </p>
                  </div>

                  {/* Notifications List */}
                  <div className="overflow-y-auto max-h-80">
                    {mockNotifications.length === 0 ? (
                      <div className="px-4 py-6 text-center text-sm text-gray-500">
                        No notifications
                      </div>
                    ) : (
                      mockNotifications.map((notification) => (
                        <div
                          key={notification.id}
                          className={`px-4 py-3 border-b border-gray-100 hover:bg-gray-50 transition-colors cursor-pointer ${
                            !notification.read ? "bg-gray-50" : ""
                          }`}
                        >
                          <div className="flex items-start gap-2">
                            {!notification.read && (
                              <div className="w-2 h-2 rounded-full bg-black mt-2 flex-shrink-0" />
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="text-sm text-black font-medium">
                                {notification.message}
                              </p>
                              <p className="text-xs text-gray-800 mt-1">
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
                className="flex items-center gap-3 p-2 rounded-lg hover:bg-emerald-50 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500"
                aria-label="Profile menu"
                aria-expanded={isDropdownOpen}
              >
                {/* Profile Picture */}
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-gradient-to-br from-emerald-400 to-green-500 flex items-center justify-center text-white font-bold shadow-md hover:shadow-lg transition-shadow">
                  {!profileImage ? (
                    <img
                      src={"/dona.png"}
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
                    <p className="text-sm font-semibold text-black">
                      Dr. {doctorName}
                    </p>
                  </div>

                  {/* Menu Items */}
                  <div className="py-2">
                    <Link
                      href="/doctor/setting"
                      onClick={() => setIsDropdownOpen(false)}
                      className="flex items-center gap-3 px-4 py-2 text-sm text-black hover:bg-emerald-50 transition-colors"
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
        </div>

        {/* Second Row - Search and Action Buttons (aligned with greeting) */}
        <div className="flex gap-2 sm:gap-3 items-center justify-between">
          <input
            type="text"
            placeholder="Search patient..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-56 sm:w-80 px-4 py-2 rounded-lg border border-gray-300 text-sm text-black placeholder:text-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-500 bg-white"
          />
          <div className="flex gap-2 sm:gap-3">
            <button className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors font-medium text-sm whitespace-nowrap">
              <IoCalendarOutline className="w-5 h-5" />
              <span className="hidden sm:inline">View Today's Schedule</span>
              <span className="sm:hidden">Schedule</span>
            </button>
            <button className="flex items-center gap-2 px-4 py-2 bg-emerald-100 text-black rounded-lg hover:bg-emerald-200 transition-colors font-medium text-sm whitespace-nowrap">
              <IoDocumentTextOutline className="w-5 h-5" />
              <span className="hidden sm:inline">Write Prescription</span>
              <span className="sm:hidden">Prescription</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
