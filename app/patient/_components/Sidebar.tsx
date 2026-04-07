"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
  const [isOpen, setIsOpen] = useState(true);
  const { isMinimized, setIsMinimized } = useSidebar();

  useEffect(() => {
    document.body.classList.toggle("patient-sidebar-minimized", isMinimized);
    return () => { document.body.classList.remove("patient-sidebar-minimized"); };
  }, [isMinimized]);

  return (
    <>
      {/* Mobile toggle */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="md:hidden fixed top-3 left-3 z-50 p-1.5 rounded-lg bg-[#26619C] hover:bg-[#1d4a75] transition-colors"
        aria-label="Toggle sidebar"
      >
        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      <aside className={`
        ${isOpen ? "translate-x-0" : "-translate-x-full"}
        md:translate-x-0 fixed flex flex-col
        ${isMinimized ? "md:w-20 lg:w-20" : "md:w-56 lg:w-64"}
        w-56 sm:w-60 h-screen md:h-[calc(100vh-2rem)]
        bg-[#26619C]
        border border-[#1d4a75] shadow-lg
        rounded-none md:rounded-2xl
        transition-all duration-300 ease-in-out
        z-40 md:top-4 md:left-4
      `}>
        {/* Logo */}
        <div className="p-4 sm:p-6 border-b border-[#1d4a75] flex items-center justify-between">
          {!isMinimized ? (
            <>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-2xl font-bold text-white truncate">FuturisTeeth</h1>
                <p className="text-xs text-blue-100 mt-0.5 sm:mt-1 truncate">Patient Portal</p>
              </div>
              <button onClick={() => setIsMinimized(true)} className="p-1 hover:bg-[#1d4a75] rounded transition-colors flex-shrink-0">
                <MdChevronLeft className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
              </button>
            </>
          ) : (
            <button onClick={() => setIsMinimized(false)} className="p-1 hover:bg-[#1d4a75] rounded transition-colors w-full flex justify-center flex-shrink-0">
              <MdChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
            </button>
          )}
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-2 sm:py-4 px-2 sm:px-3">
          <ul className="space-y-1 sm:space-y-2">
            {sidebarItems.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => { if (window.innerWidth < 768) setIsOpen(false); }}
                    className={`flex items-center gap-3 px-3 sm:px-4 py-2.5 sm:py-3 rounded-lg transition-all duration-200 min-h-[44px] sm:min-h-[auto]
                      ${isMinimized ? "justify-center" : ""}
                      ${isActive ? "bg-[#1d4a75] text-white shadow-sm" : "text-blue-100 hover:bg-[#1d4a75] hover:text-white"}
                    `}
                    title={isMinimized ? item.name : ""}
                  >
                    <span className="text-lg sm:text-xl shrink-0">{item.icon}</span>
                    {!isMinimized && <span className="font-medium text-xs sm:text-sm">{item.name}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Bottom */}
        <div className="border-t border-[#1d4a75] p-2 sm:p-3 space-y-1 sm:space-y-2">
          <button className={`w-full flex items-center gap-3 px-3 sm:px-4 py-2.5 sm:py-3 rounded-lg text-blue-100 hover:bg-[#1d4a75] hover:text-white transition-all min-h-[44px] sm:min-h-[auto] ${isMinimized ? "justify-center" : ""}`}>
            <span className="text-lg sm:text-xl shrink-0"><IoSettings /></span>
            {!isMinimized && <span className="font-medium text-xs sm:text-sm">Settings</span>}
          </button>
          <a
            href="mailto:support@futuristeeth.com"
            className={`flex items-center gap-3 px-3 sm:px-4 py-2.5 sm:py-3 rounded-lg text-blue-100 hover:bg-[#1d4a75] hover:text-white transition-all min-h-[44px] sm:min-h-[auto] ${isMinimized ? "justify-center" : ""}`}
          >
            <span className="text-lg sm:text-xl shrink-0"><IoHelpCircleOutline /></span>
            {!isMinimized && <span className="font-medium text-xs sm:text-sm">Help & Support</span>}
          </a>
        </div>
      </aside>

      {/* Mobile overlay */}
      {isOpen && (
        <div className="md:hidden fixed inset-0 bg-black/50 z-30" onClick={() => setIsOpen(false)} />
      )}
    </>
  );
}