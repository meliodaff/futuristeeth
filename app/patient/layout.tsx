import { Suspense } from "react";
import { SidebarProvider } from "@/app/patient/_contexts/SidebarContext";
import Sidebar from "@/app/patient/_components/Sidebar";
import HeaderWrapper from "@/app/patient/_components/HeaderWrapper";
import MainContent from "@/app/patient/_components/MainContent";

export default function PatientLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <div className="flex h-screen bg-white">
        {/* Sidebar */}
        <Sidebar />

        {/* Main content */}
        <MainContent
          header={
            <Suspense fallback={<div className="h-[57px] bg-white border-b border-gray-300" />}>
              <HeaderWrapper />
            </Suspense>
          }
        >
          {children}
        </MainContent>
      </div>
    </SidebarProvider>
  );
}