import { Suspense } from "react";
import Sidebar from "./_components/Sidebar";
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
        <main
          className="flex-1 flex flex-col overflow-hidden ml-0 md:ml-56 lg:ml-64 transition-all duration-300 ease-in-out"
        >
          {/* Header area - can be extended */}
          <div className="flex-1 overflow-auto">
            {children}
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
}
