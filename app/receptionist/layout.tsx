import { Suspense } from "react";
import Sidebar from "./_components/Sidebar";
import HeaderWrapper from "./_components/HeaderWrapper";
import { SidebarProvider } from "./_contexts/SidebarContext";

export default function ReceptionistLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider>
      <div className="flex h-screen bg-white">
        {/* Sidebar */}
        <Sidebar />

        {/* Main content */}
        <main className="flex-1 flex flex-col overflow-hidden ml-0 md:ml-56 lg:ml-64 transition-all duration-300 ease-in-out">
          {/* Header */}
          <Suspense fallback={<div className="h-[57px] bg-white border-b border-gray-300" />}>
            <HeaderWrapper />
          </Suspense>

          {/* Page content */}
          <div className="flex-1 overflow-auto">
            {children}
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
}