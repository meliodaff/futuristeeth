import { Suspense } from "react";
import Sidebar from "./_components/Sidebar";
import { SidebarProvider } from "./_contexts/SidebarContext";
import MainContent from "./_components/MainContent";
import HeaderWrapper from "./_components/HeaderWrapper";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function DoctorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  let isAdminDoctor = false;

  if (authUser?.id) {
    const { data: userData } = await supabase
      .from("users")
      .select("role, is_admin_doctor")
      .eq("user_id", authUser.id)
      .maybeSingle();

    isAdminDoctor =
      userData?.role === "doctor" && userData?.is_admin_doctor === true;
  }

  return (
    <SidebarProvider>
      <div className="flex h-screen bg-white">
        {/* Sidebar */}
        <Sidebar isAdminDoctor={isAdminDoctor} />

        {/* Main content */}
        <MainContent
          header={
            <Suspense fallback={null}>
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
