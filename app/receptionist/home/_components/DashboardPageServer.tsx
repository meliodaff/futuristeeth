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

  return <DashboardClient data={data} />;
}
