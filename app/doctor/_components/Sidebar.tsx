"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  FaHome,
  FaCalendar,
  FaMoneyBillWave,
  FaCashRegister,
  FaFileInvoiceDollar,
  FaClipboardList,
} from "react-icons/fa";
import { IoMdPeople } from "react-icons/io";
import {
  IoCubeOutline,
  IoHelpCircleOutline,
  IoPerson,
  IoSettings,
  IoShieldCheckmarkOutline,
} from "react-icons/io5";
import { FaChartLine } from "react-icons/fa6";
import { MdChevronLeft, MdChevronRight } from "react-icons/md";
import { useSidebar } from "@/app/doctor/_contexts/SidebarContext";

const sidebarItems = [
  {
    name: "Home",
    href: "/doctor/home",
    icon: <FaHome />,
  },
  {
    name: "Appointments",
    href: "/doctor/appointment",
    icon: <FaCalendar />,
  },
  {
    name: "Patients",
    href: "/doctor/patients",
    icon: <IoMdPeople />,
  },
  {
    name: "Billing & Payments",
    href: "/doctor/billing",
    icon: <FaFileInvoiceDollar />,
  },
  {
    name: "Inventory",
    href: "/doctor/inventory",
    icon: <IoCubeOutline />,
  },
  {
    name: "Reports",
    href: "/doctor/report",
    icon: <FaChartLine />,
  },
  {
    name: "Users",
    href: "/doctor/users",
    icon: <IoPerson />,
  },
  {
    name: "Logs",
    href: "/doctor/logs",
    icon: <FaClipboardList />,
  },
  {
    name: "Consent",
    href: "/doctor/consent",
    icon: <IoShieldCheckmarkOutline />,
  },
];

export default function Sidebar({ isAdminDoctor }: { isAdminDoctor: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const { isMinimized, setIsMinimized } = useSidebar();

  const visibleSidebarItems = sidebarItems.filter(
    (item) =>
      (item.name !== "Users" &&
        item.name !== "Logs" &&
        item.name !== "Consent") ||
      isAdminDoctor,
  );

  useEffect(() => {
    document.body.classList.toggle("doctor-sidebar-minimized", isMinimized);

    return () => {
      document.body.classList.remove("doctor-sidebar-minimized");
    };
  }, [isMinimized]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (isOpen && window.innerWidth < 768) {
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";

      return () => {
        document.body.style.overflow = previousOverflow;
      };
    }

    return;
  }, [isOpen]);

  useEffect(() => {
    const prefetchTargets = [
      ...visibleSidebarItems.map((item) => item.href),
      "/doctor/setting",
    ];

    const runPrefetch = () => {
      prefetchTargets.forEach((href) => {
        router.prefetch(href);
      });
    };

    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      const idleId = window.requestIdleCallback(runPrefetch);
      return () => window.cancelIdleCallback(idleId);
    }

    const timeoutId = setTimeout(runPrefetch, 250);
    return () => clearTimeout(timeoutId);
  }, [router, visibleSidebarItems]);

  const prefetchRoute = (href: string) => {
    router.prefetch(href);
  };

  return (
    <>
      {/* Toggle button for mobile */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="md:hidden fixed top-4 left-4 z-50 p-2 rounded-lg bg-[#045458] hover:bg-[#0a6b70] transition-colors"
        aria-label="Toggle sidebar"
      >
        <svg
          className="w-6 h-6 text-[#d6e6e7]"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M4 6h16M4 12h16M4 18h16"
          />
        </svg>
      </button>

      {/* Sidebar */}
      <aside
        className={`${
          isOpen ? "translate-x-0" : "-translate-x-full"
        } md:translate-x-0 fixed flex flex-col ${
          isMinimized ? "md:w-20 lg:w-20" : "md:w-56 lg:w-64"
        } w-60 h-screen md:h-[calc(100vh-2rem)] bg-[#045458] border border-[#1f7b70] shadow-lg rounded-none md:rounded-2xl transition-all duration-300 ease-in-out z-40 md:top-4 md:left-4 lg:top-4 lg:left-4`}
      >
        {/* Header */}
        <div className="p-6 border-b border-[#1f7b70] flex items-center justify-between">
          {!isMinimized && (
            <>
              <div>
                <h1 className="text-2xl font-bold text-[#ffcd08]">
                  FuturisTeeth
                </h1>
                <p className="text-xs text-[#a0c4c5] mt-1">Doctor Dashboard</p>
              </div>
              <button
                onClick={() => setIsMinimized(true)}
                className="p-1 hover:bg-[#0a6b70] rounded transition-colors"
                aria-label="Minimize sidebar"
                title="Minimize"
              >
                <MdChevronLeft className="w-5 h-5 text-[#d6e6e7]" />
              </button>
            </>
          )}
          {isMinimized && (
            <button
              onClick={() => setIsMinimized(false)}
              className="p-1 hover:bg-[#0a6b70] rounded transition-colors w-full flex justify-center"
              aria-label="Expand sidebar"
              title="Expand"
            >
              <MdChevronRight className="w-5 h-5 text-[#d6e6e7]" />
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-4 px-3">
          <ul className="space-y-2">
            {visibleSidebarItems.map((item) => {
              const isActive =
                pathname === item.href || pathname.startsWith(item.href + "/");

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onMouseEnter={() => prefetchRoute(item.href)}
                    onFocus={() => prefetchRoute(item.href)}
                    onTouchStart={() => prefetchRoute(item.href)}
                    onClick={() => {
                      // Close sidebar on mobile after clicking
                      if (window.innerWidth < 768) {
                        setIsOpen(false);
                      }
                    }}
                    className={`
                      flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                        isMinimized ? "justify-center" : ""
                      }
                      ${
                        isActive
                          ? "bg-[#ffcd08] text-[#064245] shadow-sm"
                          : "text-[#d6e6e7] hover:bg-[#0a6b70]"
                      }
                    `}
                    title={isMinimized ? item.name : ""}
                  >
                    <span className="text-xl shrink-0">{item.icon}</span>
                    {!isMinimized && (
                      <span className="font-medium text-sm">{item.name}</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Bottom utility actions */}
        <div className="border-t border-[#1f7b70] p-3">
          <div className="space-y-2">
            <Link
              href="/doctor/setting"
              onMouseEnter={() => prefetchRoute("/doctor/setting")}
              onFocus={() => prefetchRoute("/doctor/setting")}
              onTouchStart={() => prefetchRoute("/doctor/setting")}
              onClick={() => {
                if (window.innerWidth < 768) {
                  setIsOpen(false);
                }
              }}
              className={`
                flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                  isMinimized ? "justify-center" : ""
                }
                ${
                  pathname === "/doctor/setting" ||
                  pathname.startsWith("/doctor/setting/")
                    ? "bg-[#ffcd08] text-[#064245] shadow-sm"
                    : "text-[#d6e6e7] hover:bg-[#0a6b70]"
                }
              `}
              title={isMinimized ? "Settings" : ""}
            >
              <span className="text-xl shrink-0">
                <IoSettings />
              </span>
              {!isMinimized && (
                <span className="font-medium text-sm">Settings</span>
              )}
            </Link>

            <a
              href="mailto:support@futuristeeth.com"
              className={`
                flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200
                text-[#d6e6e7] hover:bg-[#0a6b70] ${
                  isMinimized ? "justify-center" : ""
                }
              `}
              title={isMinimized ? "Help & Support" : ""}
            >
              <span className="text-xl shrink-0">
                <IoHelpCircleOutline />
              </span>
              {!isMinimized && (
                <span className="font-medium text-sm">Help & Support</span>
              )}
            </a>
          </div>
        </div>
      </aside>

      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/50 z-30"
          onClick={() => setIsOpen(false)}
        />
      )}
    </>
  );
}
