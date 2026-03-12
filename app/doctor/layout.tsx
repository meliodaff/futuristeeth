import Sidebar from "./_components/Sidebar";
import { SidebarProvider } from "./_contexts/SidebarContext";
import MainContent from "./_components/MainContent";
import HeaderWrapper from "./_components/HeaderWrapper";

export default function DoctorLayout({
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
        <MainContent header={<HeaderWrapper />}>{children}</MainContent>
      </div>
    </SidebarProvider>
  );
}
