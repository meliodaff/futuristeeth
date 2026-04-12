import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import DoctorLogsClient from "./_components/DoctorLogsClient";

type LogsPageSearchParams = Promise<{
  q?: string;
  action?: string;
  entity?: string;
  severity?: "info" | "warning" | "error";
  page?: string;
  from?: string;
  to?: string;
}>;

export default async function DoctorLogsPage({
  searchParams,
}: {
  searchParams: LogsPageSearchParams;
}) {
  const params = await searchParams;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser?.id) {
    redirect("/login");
  }

  const { data: currentUser } = await supabase
    .from("users")
    .select("role, is_admin_doctor")
    .eq("user_id", authUser.id)
    .maybeSingle();

  const isAdminDoctor =
    currentUser?.role === "doctor" && currentUser?.is_admin_doctor === true;

  if (!isAdminDoctor) {
    redirect("/doctor/home");
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900">
          Audit Logs
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-1">
          Doctor-admin activity and system events
        </p>
      </div>

      <DoctorLogsClient
        initialFilters={{
          q: String(params.q || "").trim(),
          action: String(params.action || "").trim(),
          entity: String(params.entity || "").trim(),
          severity: (String(params.severity || "").trim() || "") as
            | ""
            | "info"
            | "warning"
            | "error",
          from: String(params.from || "").trim(),
          to: String(params.to || "").trim(),
          page: Math.max(1, Number.parseInt(String(params.page || "1"), 10) || 1),
        }}
      />
    </div>
  );
}
