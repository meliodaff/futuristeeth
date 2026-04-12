"use client";

import { useSidebar } from "@/app/patient/_contexts/SidebarContext";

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
        isMinimized ? "md:ml-20 lg:ml-20" : "md:ml-72 lg:ml-80"
      } w-full`}
    >
      {header}
      <div className="flex-1 overflow-auto w-full">
        <div className="p-3 sm:p-4 md:p-6 lg:p-8 max-w-full pb-28 sm:pb-16 md:pb-10 lg:pb-12">{children}</div>
      </div>
    </main>
  );
}
