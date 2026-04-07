import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/app/actions/auth";
import DashboardClient from "./DashboardClient";
import { getTodayAppointments, getPendingAppointments } from "../queries/getAppointments";
import { getOutstandingBills } from "../queries/getBillingRecords";
import { computeTodayStats } from "./utils";
import type { ReceptionistDashboardData } from "./types";

export default async function DashboardPageServer() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        You must be logged in to access the dashboard.
      </div>
    );
  }

  const supabase = await createServerSupabaseClient();

  // Use the raw auth UUID to look up the receptionist profile
  const { data: { user: authUser } } = await supabase.auth.getUser();
  const authUserId = authUser?.id ?? "";

  let receptionistName = "";
  if (authUserId) {
    const { data: recData } = await supabase
      .from("receptionists")
      .select("first_name, last_name")
      .eq("user_id", authUserId)
      .maybeSingle();

    if (recData) {
      receptionistName = [recData.first_name, recData.last_name].filter(Boolean).join(" ");
    }
  }

  const [todayResult, pendingResult] = await Promise.allSettled([
    getTodayAppointments(supabase),
    getPendingAppointments(supabase),
  ]);

  const todayAppointments = todayResult.status === "fulfilled" ? todayResult.value : [];
  const pendingAppointments = pendingResult.status === "fulfilled" ? pendingResult.value : [];

  const todayPatientIds = todayAppointments.map((a) => a.patient_id);

  const billsResult = await Promise.allSettled([
    getOutstandingBills(supabase, todayPatientIds),
  ]);
  const outstandingBills = billsResult[0].status === "fulfilled" ? billsResult[0].value : [];

  const todayStats = computeTodayStats(todayAppointments, pendingAppointments);

  const data: ReceptionistDashboardData = {
    todayAppointments,
    pendingAppointments,
    outstandingBills,
    todayStats,
  };

  return <DashboardClient data={data} receptionistName={receptionistName} />;
}
