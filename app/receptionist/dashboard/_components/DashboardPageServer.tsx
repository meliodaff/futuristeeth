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

  // Fetch all data in parallel
  const [appointments, patients, outstandingBills, billingStats] =
    await Promise.all([
      getUpcomingAppointments(supabase),
      getPatients(supabase),
      getOutstandingBills(supabase),
      getBillingStats(supabase),
    ]);

  // Calculate stats
  const allAppointments = await getAppointments(supabase);
  const statsData = {
    totalAppointments: allAppointments.length,
    totalPatients: patients.length,
    outstandingBills: billingStats.totalOutstanding,
    pendingAppointments: appointments.length,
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
