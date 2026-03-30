import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/app/actions/auth";
import DashboardClient from "./DashboardClient";
import { getAppointments, getUpcomingAppointments } from "../queries/getAppointments";
import { getPatients } from "../queries/getPatients";
import { getOutstandingBills, getBillingStats } from "../queries/getBillingRecords";

export default async function DashboardPageServer() {
  const user = await getCurrentUser();
  const supabase = await createServerSupabaseClient();

  if (!user) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        You must be logged in to access the dashboard.
      </div>
    );
  }

  const [appointments, patients, outstandingBills, billingStats, allAppointments] =
    await Promise.all([
      getUpcomingAppointments(supabase),
      getPatients(supabase),
      getOutstandingBills(supabase),
      getBillingStats(supabase),
      getAppointments(supabase),
    ]);

  // This month stats
  const now = new Date();
  const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1).toLocaleDateString("en-CA");
  const thisMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toLocaleDateString("en-CA");

  const thisMonthAppointments = allAppointments.filter(a =>
    a.appointment_date >= thisMonthStart && a.appointment_date <= thisMonthEnd
  );

  const statsData = {
    totalAppointments: allAppointments.length,
    totalPatients: patients.length,
    outstandingBills: billingStats.totalOutstanding,
    pendingAppointments: allAppointments.filter(a => a.status === "pending").length,
    thisMonthTotal: thisMonthAppointments.length,
    thisMonthConfirmed: thisMonthAppointments.filter(a => a.status === "confirmed").length,
    thisMonthPending: thisMonthAppointments.filter(a => a.status === "pending").length,
    thisMonthCompleted: thisMonthAppointments.filter(a => a.status === "completed").length,
    thisMonthCancelled: thisMonthAppointments.filter(a => a.status === "cancelled").length,
  };

  return (
    <DashboardClient
      appointments={appointments}
      patients={patients}
      outstandingBills={outstandingBills}
      statsData={statsData}
    />
  );
}