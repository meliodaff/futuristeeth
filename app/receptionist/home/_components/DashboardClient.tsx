"use client";

import { getGreeting } from "./utils";
import TodayStatsBar from "./TodayStatsBar";
import TodayScheduleTable from "./TodayScheduleTable";
import PendingAppointmentsSection from "./PendingAppointmentsSection";
import OutstandingBillsSection from "./OutstandingBillsSection";
import PatientSearch from "./PatientSearch";
import type { ReceptionistDashboardData } from "./types";

type Props = {
  data: ReceptionistDashboardData;
  receptionistName?: string;
};

export default function DashboardClient({ data, receptionistName }: Props) {
  const now = new Date();
  const greetingWord = getGreeting(now.getHours());
  const greeting = receptionistName ? `${greetingWord}, ${receptionistName}` : greetingWord;
  const dateStr = now.toLocaleDateString("en-PH", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">

        {/* Page Header */}
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">{greeting}</h1>
            <p className="text-sm text-gray-500 mt-0.5">Here&apos;s your overview for today.</p>
          </div>
        
        </div>

        {/* Stats Bar */}
        <TodayStatsBar stats={data.todayStats} />

        {/* Main content: Table (left) + Side panel (right) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          <div className="lg:col-span-2">
            <TodayScheduleTable appointments={data.todayAppointments} />
          </div>
          <div className="flex flex-col gap-4">
            <PendingAppointmentsSection
              appointments={data.pendingAppointments}
              totalCount={data.pendingAppointments.length}
            />
            {/* <PatientSearch /> */}
          </div>
        </div>

        {/* Outstanding Bills */}
        <OutstandingBillsSection
          bills={data.outstandingBills}
          totalCount={data.outstandingBills.length}
        />

      </div>
    </div>
  );
}
