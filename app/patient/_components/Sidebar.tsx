"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { FaHome, FaCalendar, FaTooth, FaSignOutAlt } from "react-icons/fa";
import { IoPersonOutline, IoHelpCircleOutline } from "react-icons/io5";
import { MdChevronLeft, MdChevronRight } from "react-icons/md";
import { useSidebar } from "@/app/patient/_contexts/SidebarContext";

const sidebarItems = [
  {
    name: "Dashboard",
    href: "/patient/home",
    icon: <FaHome />,
    color: "group-hover:text-[#10b981]",
  },
  {
    name: "Appointments",
    href: "/patient/appointment",
    icon: <FaCalendar />,
    color: "group-hover:text-[#10b981]",
  },
  {
    name: "Medical History",
    href: "/patient/records",
    icon: <FaTooth />,
    color: "group-hover:text-[#10b981]",
  },
  {
    name: "My Profile",
    href: "/patient/profile",
    icon: <IoPersonOutline />,
    color: "group-hover:text-[#10b981]",
  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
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
      {/* Bottom Navigation Bar - Mobile */}
      <nav className="fixed bottom-4 left-0 right-0 z-40 md:hidden px-3 sm:px-4 flex justify-center pb-safe">
        <div className="relative w-full max-w-sm">
          {/* White Navigation Bar */}
          <div className="bg-white/95 backdrop-blur-xl rounded-[2rem] shadow-[0_20px_40px_-15px_rgba(4,84,88,0.25)] px-6 sm:px-7 py-3 flex justify-center border border-[#d6e6e7] mt-6">
            <ul className="flex items-center justify-between w-full relative">
              {sidebarItems.map((item) => {
                const isActive =
                  pathname === item.href ||
                  pathname.startsWith(item.href + "/");

                return (
                  <li
                    key={item.href}
                    className="relative z-10 flex justify-center w-16"
                  >
                    <Link
                      href={item.href}
                      className={`
                        relative flex flex-col items-center justify-center transition-all duration-500 ease-out
                        ${isActive ? "-translate-y-8" : "hover:-translate-y-1"}
                        h-12 w-12 sm:h-14 sm:w-14
                        ${isActive ? "text-[#045458]" : "text-[#7aa1a3] hover:text-[#045458]"}
                      `}
                      title={item.name}
                    >
                      <span className="text-xl sm:text-2xl relative z-10">
                        {item.icon}
                      </span>

                      {/* Optional label for inactive states, purely visual polish */}
                      <span
                        className={`text-[10px] font-bold mt-1 transition-all duration-300 absolute -bottom-4 bg-white/0 ${isActive ? "opacity-100 text-[#045458]" : "opacity-0 translate-y-2 pointer-events-none"}`}
                      >
                        {item.name}
                      </span>
                    </Link>

                    {/* Floating active badge circle */}
                    {isActive && (
                      <div className="absolute -top-[2.25rem] left-1/2 transform -translate-x-1/2 -z-10 pointer-events-none">
                        <div className="h-[3.25rem] w-[3.25rem] bg-gradient-to-br from-[#ffcd08] to-[#e6b800] rounded-full shadow-[0_10px_25px_-5px_rgba(255,205,8,0.6)] flex items-center justify-center ring-4 ring-white/50 backdrop-blur-md" />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </nav>

      {/* Desktop Sidebar */}

      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col ${
          isMinimized ? "md:w-20 lg:w-20" : "md:w-72 lg:w-80"
        } h-[calc(100vh-2rem)] bg-white border-r border-gray-200 shadow-lg rounded-2xl transition-all duration-300 ease-in-out z-40 md:top-4 md:left-4 lg:top-4 lg:left-4 overflow-y-auto fixed`}
      >
        {/* Logo & Brand */}
        <div className="p-4 sm:p-5 md:p-6 border-b border-gray-100">
          {!isMinimized ? (
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-[#10b981]">
                  FuturisTeeth
                </h1>
                <p className="text-xs text-gray-500 mt-1">Patient Portal</p>
              </div>
              <button
                onClick={() => setIsMinimized(true)}
                className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors h-9 w-9 min-h-9 min-w-9 flex items-center justify-center"
                aria-label="Minimize sidebar"
                title="Minimize"
              >
                <MdChevronLeft className="w-5 h-5 text-gray-600" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setIsMinimized(false)}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors h-9 w-9 min-h-9 min-w-9 flex items-center justify-center"
              aria-label="Expand sidebar"
              title="Expand"
            >
              <MdChevronRight className="w-5 h-5 text-gray-600" />
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-6 px-3">
          <ul className="space-y-2">
            {sidebarItems.map((item) => {
              const isActive =
                pathname === item.href || pathname.startsWith(item.href + "/");

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`
                      group flex items-center gap-3 sm:gap-4 px-2 sm:px-4 py-2 sm:py-3 rounded-xl transition-all duration-200 min-h-9 sm:min-h-10 ${
                        isMinimized ? "justify-center px-2" : ""
                      }
                      ${
                        isActive
                          ? "bg-gradient-to-r from-[#10b981] to-[#059669] text-white shadow-md"
                          : "text-gray-700 hover:bg-gray-50"
                      }
                    `}
                    title={isMinimized ? item.name : ""}
                  >
                    <span
                      className={`text-lg shrink-0 transition-transform group-hover:scale-110 ${
                        isActive ? "text-white" : "text-[#10b981]"
                      }`}
                    >
                      {item.icon}
                    </span>
                    {!isMinimized && (
                      <div className="flex-1">
                        <span className="font-semibold text-sm">
                          {item.name}
                        </span>
                      </div>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Divider */}
        {!isMinimized && <div className="px-4 py-2 border-t border-gray-100" />}

        {/* Help Section */}
        <div className="p-4 space-y-2 border-t border-gray-100">
          <a
            href="mailto:support@futuristeeth.com"
            className={`
              flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all duration-200
              text-gray-600 hover:bg-gray-50 hover:text-[#10b981] ${
                isMinimized ? "justify-center px-2" : ""
              }
            `}
            title={isMinimized ? "Help" : ""}
          >
            <span className="text-lg shrink-0">
              <IoHelpCircleOutline />
            </span>
            {!isMinimized && (
              <span className="font-medium text-sm">Help & Support</span>
            )}
          </a>
        </div>
      </aside>
    </>
  );
}
