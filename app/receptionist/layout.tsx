import { Suspense } from "react";
import Sidebar from "./_components/Sidebar";
import HeaderWrapper from "./_components/HeaderWrapper";
import MainContent from "./_components/MainContent";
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