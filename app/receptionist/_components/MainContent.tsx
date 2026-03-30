"use client";

import { useSidebar } from "@/app/receptionist/_contexts/SidebarContext";

export default function MainContent({
  header,
  children,
}: {
  header: React.ReactNode;
  children: React.ReactNode;
}) {
  const { isMinimized } = useSidebar();

  return (
    <main
      className={`flex-1 overflow-auto flex flex-col transition-all duration-300 ${
        isMinimized ? "md:ml-24 lg:ml-24" : "md:ml-56 lg:ml-64"
      }`}
    >
      {header}
      <div className="flex-1 overflow-auto">
        <div className="p-4 sm:p-6 md:p-8 lg:p-10 max-w-full">{children}</div>
      </div>
    </main>
  );
}