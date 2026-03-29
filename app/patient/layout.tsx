import { SidebarProvider } from "@/app/patient/_contexts/SidebarContext";
import Sidebar from "@/app/patient/_components/Sidebar";
import HeaderWrapper from "@/app/patient/_components/HeaderWrapper";

export default function PatientLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <div className="flex min-h-screen bg-gray-100">
        {/* Sidebar */}
        <Sidebar />

        {/* Main content — shifts right on md+ to make room for sidebar */}
        <div className="flex-1 flex flex-col md:ml-60 lg:ml-68 md:mr-4 md:my-4 transition-all duration-300">
          <div className="flex-1 bg-white md:rounded-2xl shadow-sm overflow-hidden flex flex-col">
            {/* Header */}
            <HeaderWrapper />

            {/* Page content */}
            <main className="flex-1 p-6 overflow-y-auto">
              {children}
            </main>
          </div>
        </div>
      </div>
    </SidebarProvider>
  );
}