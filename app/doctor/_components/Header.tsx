"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { IoSettings, IoLogOut, IoNotifications, IoMoon } from "react-icons/io5";
import { FaSun } from "react-icons/fa";
import { MdWarningAmber } from "react-icons/md";
import { logoutUser } from "@/app/actions/auth";
import { supabase } from "@/lib/supabase/client";

interface InventoryAlert {
  id: number;
  type: "low_stock" | "expiring";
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
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [currentTime, setCurrentTime] = useState("");
  const [inventoryAlerts, setInventoryAlerts] = useState<InventoryAlert[]>([]);
  const [isLoadingAlerts, setIsLoadingAlerts] = useState(true);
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
  const alertCount = inventoryAlerts.length;

  // Fetch inventory alerts from database
  useEffect(() => {
    const fetchInventoryAlerts = async () => {
      try {
        // Fetch low stock items
        const { data: lowStockItems, error: lowStockError } = await supabase
          .from("inventory_items")
          .select("item_id, item_name, reorder_level")
          .not("reorder_level", "is", null);

        const alerts: InventoryAlert[] = [];
        let alertId = 1;

        if (!lowStockError && lowStockItems) {
          for (const item of lowStockItems) {
            // Get current stock level from inventory_stock
            const { data: stockData } = await supabase
              .from("inventory_stock")
              .select("quantity")
              .eq("item_id", item.item_id);

            const currentQuantity = stockData?.[0]?.quantity || 0;
            const reorderLevel = item.reorder_level || 0;

            if (currentQuantity <= reorderLevel) {
              alerts.push({
                id: alertId++,
                type: "low_stock",
                item: item.item_name,
                quantity: currentQuantity,
              });
            }
          }
        }

        // Fetch items expiring soon (within 30 days)
        const { data: expiringItems, error: expiringError } = await supabase
          .from("inventory_transactions")
          .select("item_id, expiry_date, inventory_items(item_name)")
          .eq("transaction_type", "purchase")
          .not("expiry_date", "is", null);

        if (!expiringError && expiringItems) {
          const today = new Date();
          const thirtyDaysFromNow = new Date(
            today.getTime() + 30 * 24 * 60 * 60 * 1000,
          );

          const expiringMap = new Map<string, number>();

          expiringItems.forEach((item: any) => {
            const expiryDate = new Date(item.expiry_date);
            if (expiryDate <= thirtyDaysFromNow && expiryDate >= today) {
              const daysUntilExpiry = Math.floor(
                (expiryDate.getTime() - today.getTime()) /
                  (1000 * 60 * 60 * 24),
              );
              const itemName =
                item.inventory_items?.item_name || "Unknown Item";

              if (!expiringMap.has(itemName)) {
                alerts.push({
                  id: alertId++,
                  type: "expiring",
                  item: itemName,
                  expiryDays: daysUntilExpiry,
                });
                expiringMap.set(itemName, daysUntilExpiry);
              }
            }
          });
        }

        setInventoryAlerts(alerts);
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

          {/* MIDDLE: Inventory Alerts - Centered */}
          <div
            className={`flex justify-center px-4 py-2 rounded-4xl ${
              isLoadingAlerts
                ? "border-2 border-gray-300 bg-gray-50"
                : alertCount > 0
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
                  <MdWarningAmber className="w-4 h-4 text-amber-600" />
                  <span className="text-xs font-semibold text-amber-700">
                    Inventory
                    {inventoryAlerts.length > 0 &&
                      (inventoryAlerts.some((a) => a.type === "low_stock") &&
                      inventoryAlerts.some((a) => a.type === "expiring")
                        ? " • Low Stock & Expiring"
                        : inventoryAlerts.some((a) => a.type === "low_stock")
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
                        className="px-3 py-2 border-b border-gray-100 hover:bg-gray-50"
                      >
                        <p className="text-xs font-medium text-black">
                          {alert.type === "low_stock"
                            ? `Low Stock: ${alert.item}`
                            : `Expiring Soon: ${alert.item}`}
                        </p>
                        {alert.type === "low_stock" && (
                          <p className="text-xs text-gray-600 mt-0.5">
                            Only {alert.quantity} remaining
                          </p>
                        )}
                        {alert.type === "expiring" && (
                          <p className="text-xs text-gray-600 mt-0.5">
                            Expires in {alert.expiryDays} days
                          </p>
                        )}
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
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-400 to-green-500 flex items-center justify-center text-white font-bold shadow-sm">
                  {!profileImage ? (
                    <img
                      src={"/dona.png"}
                      alt={`Dr. ${doctorName}`}
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <span className="text-sm">
                      {doctorName.charAt(0).toUpperCase()}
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
