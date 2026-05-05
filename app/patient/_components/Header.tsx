"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { IoSettings, IoLogOut, IoNotifications, IoMoon } from "react-icons/io5";
import { FaSun } from "react-icons/fa";
import {
  type AppNotification,
  fetchNotifications,
  formatRelativeTime,
  markAllNotificationsRead,
} from "@/lib/notifications/client";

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
  const getInitials = (value: string) => {
    const parts = String(value || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    if (parts.length === 0) return "?";
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
  };
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [currentTime, setCurrentTime] = useState("");
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(true);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notificationRef = useRef<HTMLDivElement>(null);
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const loadNotifications = async () => {
      try {
        const rows = await fetchNotifications(20);
        setNotifications(rows);
      } catch (error) {
        console.error("Failed to fetch notifications:", error);
        setNotifications([]);
      } finally {
        setIsLoadingNotifications(false);
      }
    };

    void loadNotifications();
    const interval = setInterval(() => {
      void loadNotifications();
    }, 60 * 1000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!isNotificationOpen || unreadCount === 0) return;

    const markRead = async () => {
      try {
        await markAllNotificationsRead();
        setNotifications((prev) =>
          prev.map((notification) =>
            notification.is_read
              ? notification
              : {
                  ...notification,
                  is_read: true,
                  read_at: notification.read_at || new Date().toISOString(),
                },
          ),
        );
      } catch (error) {
        console.error("Failed to mark notifications as read:", error);
      }
    };

    void markRead();
  }, [isNotificationOpen, unreadCount]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) setIsDropdownOpen(false);
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) setIsNotificationOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = () => {
    setIsLoggingOut(true);
    setIsDropdownOpen(false);
    window.location.href = "/api/logout";
  };
  return (
    <header className="bg-white border-b border-gray-300 shadow-sm sticky top-0 z-30">
      <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-2 sm:py-3">
        <div className="flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex-1 min-w-0">
          </div>

          <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
            <div className="hidden sm:block text-right">
              <p className="text-xs font-semibold text-black">{dateFormatted}</p>
              <p className="text-xs text-gray-600 font-mono">{currentTime}</p>
            </div>
            <div className="hidden sm:block w-px h-6 bg-gray-300" />

            <button onClick={() => setIsDarkMode(!isDarkMode)} className="p-1.5 sm:p-2 rounded-lg hover:bg-gray-100 transition-colors inline-flex h-9 w-9 sm:h-10 sm:w-10 min-h-9 sm:min-h-10 min-w-9 sm:min-w-10 items-center justify-center" aria-label="Toggle dark mode">
              {isDarkMode ? <FaSun className="w-5 h-5 text-black" /> : <IoMoon className="w-5 h-5 text-black" />}
            </button>

            <div className="relative" ref={notificationRef}>
              <button onClick={() => setIsNotificationOpen(!isNotificationOpen)} className="relative p-1.5 sm:p-2 rounded-lg hover:bg-gray-100 transition-colors inline-flex h-9 w-9 sm:h-10 sm:w-10 min-h-9 sm:min-h-10 min-w-9 sm:min-w-10 items-center justify-center" aria-label="Notifications">
                <IoNotifications className="w-5 h-5 text-black" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-red-500 rounded-full">{unreadCount}</span>
                )}
              </button>
              {isNotificationOpen && (
                <div className="absolute right-0 mt-2 w-64 sm:w-72 md:w-80 max-h-96 bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden z-50 max-w-[calc(100vw-1rem)]">
                  <div className="px-3 sm:px-4 py-2 sm:py-3 border-b border-gray-200 bg-gray-50">
                    <p className="text-xs sm:text-sm font-semibold text-black">Notifications</p>
                  </div>
                  <div className="overflow-y-auto max-h-80">
                    {isLoadingNotifications ? (
                      <div className="px-3 sm:px-4 py-3 text-xs text-gray-500">
                        Loading notifications...
                      </div>
                    ) : notifications.length === 0 ? (
                      <div className="px-3 sm:px-4 py-3 text-xs text-gray-500">
                        No notifications
                      </div>
                    ) : (
                      notifications.map((n) => (
                      <div key={n.notification_id} className={`px-3 sm:px-4 py-2 sm:py-3 border-b border-gray-100 hover:bg-gray-50 cursor-pointer transition-colors ${!n.is_read ? "bg-gray-50" : ""}`}>
                        <div className="flex items-start gap-2 sm:gap-3">
                          {!n.is_read && <div className="w-2 h-2 rounded-full bg-blue-500 mt-1.5 flex-shrink-0" />}
                          <div className="flex-1 min-w-0">
                            {n.title && <p className="text-xs sm:text-sm text-black font-semibold">{n.title}</p>}
                            <p className="text-xs sm:text-sm text-black font-medium">{n.message}</p>
                            <p className="text-xs text-gray-500 mt-1">{formatRelativeTime(n.created_at)}</p>
                          </div>
                        </div>
                      </div>
                    )))}
                  </div>
                </div>
              )}
            </div>

            <div className="relative" ref={dropdownRef}>
              <button onClick={() => setIsDropdownOpen(!isDropdownOpen)} className="flex items-center p-1 sm:p-1.5 rounded-lg hover:bg-gray-100 transition-colors h-9 w-9 sm:h-10 sm:w-10 min-h-9 sm:min-h-10 min-w-9 sm:min-w-10 justify-center" aria-label="Profile menu">
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-2xl bg-gradient-to-br from-[#045458] to-[#0a6b70] flex items-center justify-center text-white font-bold shadow-sm overflow-hidden">
                  {profileImage ? (
                    <img src={profileImage} alt={patientName} className="w-full h-full rounded-2xl object-cover" />
                  ) : (
                    <span className="text-xs sm:text-sm">
                      {getInitials(patientName)}
                    </span>
                  )}
                </div>
              </button>

              {isDropdownOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden z-50">
                  <div className="px-3 sm:px-4 py-2 sm:py-3 border-b border-gray-200 bg-gray-50">
                    <p className="text-xs sm:text-sm font-semibold text-black truncate">{patientName}</p>
                    <p className="text-xs text-gray-500 mt-0.5">Patient</p>
                  </div>
                  <div className="py-1">
                    <Link href="/patient/profile" onClick={() => setIsDropdownOpen(false)} className="flex items-center gap-3 px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm text-black hover:bg-gray-50 transition-colors min-h-9 sm:min-h-10">
                      <IoSettings className="w-4 h-4 flex-shrink-0" />
                      <span>Settings</span>
                    </Link>
                    <button
                      onClick={handleLogout}
                      disabled={isLoggingOut}
                      className="w-full flex items-center gap-3 px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm text-red-600 hover:bg-red-50 transition-colors border-t border-gray-200 disabled:opacity-50 min-h-9 sm:min-h-10"
                    >
                      <IoLogOut className="w-4 h-4 flex-shrink-0" />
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
