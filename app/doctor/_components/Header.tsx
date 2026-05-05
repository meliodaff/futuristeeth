"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { IoSettings, IoLogOut, IoNotifications, IoMoon } from "react-icons/io5";
import { FaSearch, FaSun } from "react-icons/fa";
import { MdWarningAmber } from "react-icons/md";
import { logoutUser } from "@/app/actions/auth";
import {
  type AppNotification,
  fetchNotifications,
  formatRelativeTime,
  markAllNotificationsRead,
} from "@/lib/notifications/client";

interface InventoryAlert {
  id: number;
  type: "out_of_stock" | "low_stock" | "expiring";
  item: string;
  quantity?: number;
  expiryDays?: number;
}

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
  const [searchQuery, setSearchQuery] = useState("");
  const [searchSuggestions, setSearchSuggestions] = useState<
    Array<{
      patient_id?: string;
      id?: string;
      display_id?: string | null;
      first_name?: string | null;
      last_name?: string | null;
      email?: string | null;
      phone?: string | null;
    }>
  >([]);
  const [isSearchingPatients, setIsSearchingPatients] = useState(false);
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [currentTime, setCurrentTime] = useState("");
  const [inventoryAlerts, setInventoryAlerts] = useState<InventoryAlert[]>([]);
  const [isLoadingAlerts, setIsLoadingAlerts] = useState(true);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(true);
  const router = useRouter();
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notificationRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    router.prefetch("/doctor/setting");
  }, [router]);

  const formatSuggestionName = (patient: {
    first_name?: string | null;
    last_name?: string | null;
  }) => {
    const toTitleCase = (value?: string | null) =>
      String(value || "")
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map(
          (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
        )
        .join(" ");

    const parts = [patient.first_name, patient.last_name]
      .filter(Boolean)
      .map((part) => toTitleCase(part))
      .join(" ")
      .trim();

    return parts || "Unknown Patient";
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const alertCount = inventoryAlerts.length;
  const hasOutOfStock = inventoryAlerts.some(
    (alert) => alert.type === "out_of_stock",
  );
  const hasExpiring = inventoryAlerts.some(
    (alert) => alert.type === "expiring",
  );
  const hasLowStock = inventoryAlerts.some(
    (alert) => alert.type === "low_stock",
  );

  // Fetch inventory alerts from database
  useEffect(() => {
    const fetchInventoryAlerts = async () => {
      try {
        const response = await fetch("/api/inventory/alerts", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });

        const payload = (await response.json()) as {
          success: boolean;
          data?: InventoryAlert[];
          error?: string;
        };

        if (!response.ok || !payload.success) {
          console.error("Failed to fetch inventory alerts:", payload.error);
          setInventoryAlerts([]);
          return;
        }

        setInventoryAlerts(payload.data ?? []);
      } catch (error) {
        console.error("Error fetching inventory alerts:", error);
        setInventoryAlerts([]);
      } finally {
        setIsLoadingAlerts(false);
      }
    };

    fetchInventoryAlerts();
    // Refresh alerts every 5 minutes
    const interval = setInterval(fetchInventoryAlerts, 5 * 60 * 1000);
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
        }),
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
      if (
        searchRef.current &&
        !searchRef.current.contains(event.target as Node)
      ) {
        setIsSearchDropdownOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await logoutUser();
  };

  const handlePatientSearch = () => {
    const query = searchQuery.trim();
    if (!query) return;

    router.push(`/doctor/patients?search=${encodeURIComponent(query)}`);
    setIsSearchDropdownOpen(false);
  };

  const handleSuggestionClick = (patient: {
    patient_id?: string;
    id?: string;
  }) => {
    const patientId = String(patient.patient_id || patient.id || "").trim();
    if (!patientId) return;

    setSearchQuery("");
    setSearchSuggestions([]);
    setIsSearchDropdownOpen(false);
    router.push(`/doctor/patients/${encodeURIComponent(patientId)}`);
  };

  useEffect(() => {
    const query = searchQuery.trim();

    if (!query) {
      setSearchSuggestions([]);
      setIsSearchDropdownOpen(false);
      return;
    }

    const debounce = window.setTimeout(async () => {
      setIsSearchingPatients(true);

      try {
        const response = await fetch(
          `/api/patients?search=${encodeURIComponent(query)}&limit=6`,
          {
            method: "GET",
            cache: "no-store",
          },
        );

        const payload = (await response.json()) as {
          success?: boolean;
          data?: Array<{
            patient_id?: string;
            id?: string;
            display_id?: string | null;
            first_name?: string | null;
            last_name?: string | null;
            email?: string | null;
            phone?: string | null;
          }>;
          error?: string;
        };

        if (!response.ok || !payload.success) {
          setSearchSuggestions([]);
          return;
        }

        setSearchSuggestions(payload.data ?? []);
        setIsSearchDropdownOpen(true);
      } catch (error) {
        console.error("Error fetching patient suggestions:", error);
        setSearchSuggestions([]);
      } finally {
        setIsSearchingPatients(false);
      }
    }, 250);

    return () => window.clearTimeout(debounce);
  }, [searchQuery]);

  return (
    <header className="bg-white border-b border-gray-300 shadow-sm sticky top-0 z-30">
      <div className="px-4 sm:px-6 md:px-8 py-3">
        {/* Single Row Layout */}
        <div className="flex items-center justify-between gap-4">
          {/* LEFT: Search Patient */}
          <div className="relative flex-1 max-w-3xs" ref={searchRef}>
            <div className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 focus-within:ring-2 focus-within:ring-blue-400">
              <FaSearch className="h-3.5 w-3.5 text-gray-500" />
              <input
                type="text"
                placeholder="Search patient..."
                value={searchQuery}
                onFocus={() => {
                  if (searchQuery.trim()) {
                    setIsSearchDropdownOpen(true);
                  }
                }}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsSearchDropdownOpen(true);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    handlePatientSearch();
                  }
                }}
                className="w-full border-0 bg-transparent p-0 text-xs text-black placeholder:text-gray-600 focus:outline-none focus:ring-0"
              />
            </div>

            {isSearchDropdownOpen && searchQuery.trim() && (
              <div className="absolute left-0 right-0 top-full mt-2 z-50 overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg">
                <div className="border-b border-gray-100 px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-gray-500">
                  {isSearchingPatients ? "Searching..." : "Patient Suggestions"}
                </div>
                <div className="max-h-64 overflow-y-auto">
                  {searchSuggestions.length === 0 ? (
                    <div className="px-3 py-3 text-xs text-gray-500">
                      No matching patients found.
                    </div>
                  ) : (
                    searchSuggestions.map((patient) => {
                      const patientId = String(
                        patient.patient_id || patient.id || "",
                      ).trim();

                      return (
                        <button
                          key={
                            patientId ||
                            `${patient.display_id}-${patient.email}`
                          }
                          type="button"
                          onClick={() => handleSuggestionClick(patient)}
                          className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors hover:bg-gray-50"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-black">
                              {formatSuggestionName(patient)}
                            </p>
                            <p className="truncate text-[10px] text-gray-600">
                              {patient.display_id || patientId || "-"}
                              {patient.email ? ` • ${patient.email}` : ""}
                            </p>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* MIDDLE: Inventory Alerts - Centered */}
          <div
            className={`flex justify-center px-4 py-2 rounded-4xl ${
              isLoadingAlerts
                ? "border-2 border-gray-300 bg-gray-50"
                : hasOutOfStock
                  ? "border-2 border-red-300 bg-red-50"
                  : hasExpiring
                    ? "border-2 border-blue-300 bg-blue-50"
                    : hasLowStock
                      ? "border-2 border-amber-300 bg-amber-50"
                      : "border-2 border-green-300 bg-green-50"
            }`}
          >
            {isLoadingAlerts ? (
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-gray-400 animate-pulse" />
                <span className="text-xs font-semibold text-gray-600">
                  Loading...
                </span>
              </div>
            ) : alertCount > 0 ? (
              <div className="relative group">
                <div className="flex items-center gap-2 cursor-pointer">
                  <MdWarningAmber
                    className={`w-4 h-4 ${
                      hasOutOfStock
                        ? "text-red-600"
                        : hasExpiring
                          ? "text-blue-600"
                          : "text-amber-600"
                    }`}
                  />
                  <span
                    className={`text-xs font-semibold ${
                      hasOutOfStock
                        ? "text-red-700"
                        : hasExpiring
                          ? "text-blue-700"
                          : "text-amber-700"
                    }`}
                  >
                    Inventory
                    {inventoryAlerts.length > 0 &&
                      ((hasOutOfStock || hasLowStock) && hasExpiring
                        ? " • Low Stock & Expiring"
                        : hasOutOfStock || hasLowStock
                          ? " • Low Stock"
                          : " • Expiring Soon")}
                  </span>
                </div>

                {/* Inventory Alerts Tooltip */}
                <div className="absolute left-1/2 -translate-x-1/2 mt-3 w-64 bg-white rounded-lg shadow-lg border border-gray-200 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
                  <div className="px-3 py-2 border-b border-gray-200 bg-amber-50">
                    <p className="text-xs font-semibold text-amber-700">
                      Inventory Alerts
                    </p>
                  </div>
                  <div className="max-h-48 overflow-y-auto">
                    {inventoryAlerts.map((alert) => (
                      <div
                        key={alert.id}
                        className="px-3 py-2 border-b border-gray-100 transition-colors hover:bg-gray-50"
                      >
                        <div className="flex items-start gap-2">
                          <span
                            className={`mt-1 inline-block h-2 w-2 rounded-full ${
                              alert.type === "out_of_stock"
                                ? "bg-red-500"
                                : alert.type === "low_stock"
                                  ? "bg-amber-500"
                                  : "bg-blue-500"
                            }`}
                          />
                          <div>
                            <p className="text-xs font-medium text-black">
                              {alert.type === "out_of_stock"
                                ? `Out of Stock: ${alert.item}`
                                : alert.type === "low_stock"
                                  ? `Low Stock: ${alert.item}`
                                  : `Expiring Soon: ${alert.item}`}
                            </p>
                            {(alert.type === "out_of_stock" ||
                              alert.type === "low_stock") && (
                              <p className="text-xs text-gray-600 mt-0.5">
                                {alert.type === "out_of_stock"
                                  ? "No stock remaining"
                                  : `Only ${alert.quantity} remaining`}
                              </p>
                            )}
                            {alert.type === "expiring" && (
                              <p className="text-xs text-gray-600 mt-0.5">
                                Expires in {alert.expiryDays} days
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-green-700">
                <div className="w-2 h-2 rounded-full bg-green-600" />
                Inventory • All Good
              </div>
            )}
          </div>

          {/* RIGHT: Date, Time, Dark Mode, Notifications, Profile */}
          <div className="flex items-center gap-2 flex-shrink-0">
            {/* Date & Time */}
            <div className="hidden sm:block text-right">
              <p className="text-xs font-semibold text-black">
                {dateFormatted}
              </p>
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
                    {isLoadingNotifications ? (
                      <div className="px-4 py-4 text-center text-xs text-gray-500">
                        Loading notifications...
                      </div>
                    ) : notifications.length === 0 ? (
                      <div className="px-4 py-4 text-center text-xs text-gray-500">
                        No notifications
                      </div>
                    ) : (
                      notifications.map((notification) => (
                        <div
                          key={notification.notification_id}
                          className={`px-3 py-2 border-b border-gray-100 hover:bg-gray-50 transition-colors cursor-pointer ${
                            !notification.is_read ? "bg-gray-50" : ""
                          }`}
                        >
                          <div className="flex items-start gap-2">
                            {!notification.is_read && (
                              <div className="w-1.5 h-1.5 rounded-full bg-black mt-1 flex-shrink-0" />
                            )}
                            <div className="flex-1 min-w-0">
                              {notification.title && (
                                <p className="text-xs text-black font-semibold">
                                  {notification.title}
                                </p>
                              )}
                              <p className="text-xs text-black font-medium">
                                {notification.message}
                              </p>
                              <p className="text-xs text-gray-600 mt-0.5">
                                {formatRelativeTime(notification.created_at)}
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
                <div className="w-8 h-8 rounded-2xl bg-gradient-to-br from-[#045458] to-[#0a6b70] flex items-center justify-center text-white font-bold shadow-sm">
                  {profileImage ? (
                    <img
                      src={profileImage}
                      alt={`Dr. ${doctorName}`}
                      className="w-full h-full rounded-2xl object-cover"
                    />
                  ) : (
                    <span className="text-sm">
                      {getInitials(doctorName)}
                    </span>
                  )}
                </div>
              </button>

              {/* Profile Dropdown Menu */}
              {isDropdownOpen && (
                <div className="absolute right-0 mt-1 w-44 bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden animate-in fade-in slide-in-from-top-2">
                  <div className="px-3 py-2 border-b border-gray-200 bg-gray-50">
                    <p className="text-xs font-semibold text-black">
                      Dr. {doctorName}
                    </p>
                  </div>
                  <div className="py-1">
                    <Link
                      href="/doctor/setting"
                      onMouseEnter={() => router.prefetch("/doctor/setting")}
                      onFocus={() => router.prefetch("/doctor/setting")}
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
