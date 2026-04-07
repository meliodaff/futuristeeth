"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FaHome, FaCalendar, FaTooth } from "react-icons/fa";
import { IoPersonOutline, IoSettings, IoHelpCircleOutline } from "react-icons/io5";
import { MdChevronLeft, MdChevronRight } from "react-icons/md";
import { useSidebar } from "@/app/patient/_contexts/SidebarContext";

const sidebarItems = [
  { name: "Home", href: "/patient/home", icon: <FaHome /> },
  { name: "Appointments", href: "/patient/appointment", icon: <FaCalendar /> },
  { name: "Dental Records", href: "/patient/records", icon: <FaTooth /> },
  { name: "Profile", href: "/patient/profile", icon: <IoPersonOutline /> },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(true);
  const { isMinimized, setIsMinimized } = useSidebar();

  useEffect(() => {
    document.body.classList.toggle("patient-sidebar-minimized", isMinimized);
    return () => {
      document.body.classList.remove("patient-sidebar-minimized");
    };
  }, [isMinimized]);

  useEffect(() => {
    const prefetchTargets = sidebarItems.map((item) => item.href);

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
  }, [router]);

  return (
    <>
      {/* Toggle button for mobile */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="md:hidden fixed top-4 left-4 z-50 p-2 rounded-lg bg-[#0f766e] hover:bg-[#134e4a] transition-colors"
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
        } w-60 h-screen md:h-[calc(100vh-2rem)] bg-[#0f766e] border border-[#134e4a] shadow-lg rounded-none md:rounded-2xl transition-all duration-300 ease-in-out z-40 md:top-4 md:left-4 lg:top-4 lg:left-4`}
      >
        {/* Header */}
        <div className="p-6 border-b border-[#134e4a] flex items-center justify-between">
          {!isMinimized && (
            <>
              <div>
                <h1 className="text-2xl font-bold text-[#ffcd08]">
                  FuturisTeeth
                </h1>
                <p className="text-xs text-[#a0c4c5] mt-1">Patient Portal</p>
              </div>
              <button
                onClick={() => setIsMinimized(true)}
                className="p-1 hover:bg-[#134e4a] rounded transition-colors"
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
              className="p-1 hover:bg-[#134e4a] rounded transition-colors w-full flex justify-center"
              aria-label="Expand sidebar"
              title="Expand"
            >
              <MdChevronRight className="w-5 h-5 text-[#d6e6e7]" />
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 md:flex-none lg:flex-1 overflow-y-auto py-4 px-3">
          <ul className="space-y-2">
            {sidebarItems.map((item) => {
              const isActive =
                pathname === item.href || pathname.startsWith(item.href + "/");

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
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
                          : "text-[#d6e6e7] hover:bg-[#134e4a]"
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
        <div className="border-t border-[#134e4a] p-3">
          <div className="space-y-2">
            <button
              className={`
                w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                  isMinimized ? "justify-center" : ""
                }
                text-[#d6e6e7] hover:bg-[#134e4a]
              `}
              title={isMinimized ? "Settings" : ""}
            >
              <span className="text-xl shrink-0">
                <IoSettings />
              </span>
              {!isMinimized && (
                <span className="font-medium text-sm">Settings</span>
              )}
            </button>

            <a
              href="mailto:support@futuristeeth.com"
              className={`
                flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200
                text-[#d6e6e7] hover:bg-[#134e4a] ${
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