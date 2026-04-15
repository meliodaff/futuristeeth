"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { FaHome, FaCalendar, FaTooth, FaSignOutAlt } from "react-icons/fa";
import { IoPersonOutline, IoHelpCircleOutline } from "react-icons/io5";
import { MdChevronLeft, MdChevronRight } from "react-icons/md";
import toast from "react-hot-toast";
import { useSidebar } from "@/app/patient/_contexts/SidebarContext";

const PAGE_TRANSITION_DIRECTION_KEY = "futuristeeth-page-transition-direction";
const MEDICAL_HISTORY_SAVING_KEY = "futuristeeth-medical-history-saving";
const PAGE_LEAVE_MS = 170;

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

  const prefetchRoute = (href: string) => {
    router.prefetch(href);
  };

  const prepareDirectionalTransition = (href: string) => {
    const targetIndex = sidebarItems.findIndex((item) => item.href === href);
    if (targetIndex < 0 || targetIndex === safeIndex) return;

    const isBack = targetIndex < safeIndex;
    const shell = document.querySelector(
      "[data-patient-page-shell='true']",
    ) as HTMLElement | null;

    shell?.classList.remove(
      "mobile-page-leave-to-left",
      "mobile-page-leave-to-right",
    );
    shell?.classList.add(
      isBack ? "mobile-page-leave-to-right" : "mobile-page-leave-to-left",
    );

    sessionStorage.setItem(
      PAGE_TRANSITION_DIRECTION_KEY,
      isBack ? "from-left" : "from-right",
    );
  };

  const handleSidebarNavigate = (
    event: React.MouseEvent<HTMLAnchorElement>,
    href: string,
  ) => {
    if (href === pathname) return;

    if (sessionStorage.getItem(MEDICAL_HISTORY_SAVING_KEY) === "1") {
      event.preventDefault();
      toast.loading("Please wait, medical history is still saving...", {
        id: "patient-nav-save-lock",
      });
      return;
    }

    event.preventDefault();
    prepareDirectionalTransition(href);

    window.setTimeout(() => {
      router.push(href, { scroll: false });
    }, PAGE_LEAVE_MS);
  };

  const activeIndex = sidebarItems.findIndex(
    (item) => pathname === item.href || pathname.startsWith(item.href + "/"),
  );
  const safeIndex = activeIndex >= 0 ? activeIndex : 0;
  const pageBgColor = "text-white";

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
      <nav className="fixed bottom-4 left-0 right-0 z-40 md:hidden px-4 flex justify-center pb-safe tracking-wide font-['Nunito_Sans',_sans-serif]">
        <div className="relative w-full max-w-[400px] h-[72px] bg-[#045458] rounded-[2rem] shadow-[0_15px_30px_-10px_rgba(4,84,88,0.5)] bg-clip-padding mt-6 sm:mt-0">
          {/* Animated Background Cutout (The Notch) covering the navbar edge seamlessly */}
          <div className="absolute top-0 left-0 w-full h-[72px] pointer-events-none">
            <div
              className="absolute top-0 h-full transition-transform duration-[600ms] cubic-bezier(0.4, 0, 0.2, 1) flex justify-center will-change-transform"
              style={{
                width: `${100 / sidebarItems.length}%`,
                transform: `translateX(${safeIndex * 100}%)`,
              }}
            >
              {/* SVG Curve overlapping the navbar container exactly drawing the curved notch */}
              <div
                className={`absolute -top-[24px] w-[130px] h-[70px] ${pageBgColor}`}
              >
                <svg
                  width="130"
                  height="70"
                  viewBox="0 0 130 70"
                  fill="none"
                  className="w-full h-full overflow-visible"
                >
                  <path
                    d="M-5 23 L0 23 C18 23 22 28 26 36 C32 58 48 70 65 70 C82 70 98 58 104 36 C108 28 112 23 130 23 L135 23 Z"
                    fill="currentColor"
                  />
                </svg>
              </div>
            </div>
          </div>

          {/* Nav Items Container */}
          <ul className="flex items-center justify-between w-full h-full relative z-10 px-0 m-0">
            {sidebarItems.map((item, index) => {
              const isActive = index === safeIndex;

              return (
                <li
                  key={item.href}
                  className="relative flex-1 flex justify-center h-full"
                >
                  <Link
                    href={item.href}
                    prefetch
                    scroll={false}
                    onClick={(event) => handleSidebarNavigate(event, item.href)}
                    onMouseEnter={() => prefetchRoute(item.href)}
                    onTouchStart={() => prefetchRoute(item.href)}
                    onFocus={() => prefetchRoute(item.href)}
                    className="flex flex-col items-center justify-center w-full h-full outline-none group"
                    title={item.name}
                  >
                    <div
                      className={`
                      flex items-center justify-center transition-all duration-[600ms] z-10 will-change-transform ease-[cubic-bezier(0.4,0,0.2,1)]
                      ${
                        isActive
                          ? "bg-gradient-to-br from-[#ffcd08] to-[#e6b800] text-[#045458] w-[52px] h-[52px] rounded-full shadow-[0_8px_15px_-3px_rgba(255,205,8,0.5)] -translate-y-[32px]"
                          : "text-[#7aa1a3] group-hover:text-white bg-transparent w-[32px] h-[32px] translate-y-0"
                      }
                    `}
                    >
                      <span
                        className={`${isActive ? "text-[22px]" : "text-[20px]"} transition-all duration-[600ms] ease-out`}
                      >
                        {item.icon}
                      </span>
                    </div>

                    <span className="sr-only">{item.name}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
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
                    prefetch
                    scroll={false}
                    onClick={(event) => handleSidebarNavigate(event, item.href)}
                    onMouseEnter={() => prefetchRoute(item.href)}
                    onTouchStart={() => prefetchRoute(item.href)}
                    onFocus={() => prefetchRoute(item.href)}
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
