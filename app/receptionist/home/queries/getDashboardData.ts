import { SupabaseClient } from "@supabase/supabase-js";
import { computeTodayStats } from "../_components/utils";
import type { ReceptionistDashboardData } from "../_components/types";
import {
  getPendingAppointments,
  getTodayAppointments,
} from "./getAppointments";
import { getOutstandingBills } from "./getBillingRecords";

export async function getReceptionistDashboardData(
  supabase: SupabaseClient,
): Promise<ReceptionistDashboardData> {
  const [todayResult, pendingResult] = await Promise.allSettled([
    getTodayAppointments(supabase),
    getPendingAppointments(supabase),
  ]);

  const todayAppointments =
    todayResult.status === "fulfilled" ? todayResult.value : [];
  const pendingAppointments =
    pendingResult.status === "fulfilled" ? pendingResult.value : [];

  const todayPatientIds = todayAppointments.map(
    (appointment) => appointment.patient_id,
  );

  const billsResult = await Promise.allSettled([
    getOutstandingBills(supabase, todayPatientIds),
  ]);

  const outstandingBills =
    billsResult[0].status === "fulfilled" ? billsResult[0].value : [];

  const todayStats = computeTodayStats(todayAppointments, pendingAppointments);

  return {
    todayAppointments,
    pendingAppointments,
    outstandingBills,
    todayStats,
  };
}
