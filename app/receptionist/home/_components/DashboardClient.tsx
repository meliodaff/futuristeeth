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
};

export default function DashboardClient({ data }: Props) {
  const now = new Date();
  const greeting = getGreeting(now.getHours());
  const dateStr = now.toLocaleDateString("en-PH", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="min-h-screen bg-gray-50/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">

        {/* Page Header */}
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs text-gray-400 font-medium uppercase tracking-widest mb-1">
              {dateStr}
            </p>
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
              {greeting} 👋
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">
              Here&apos;s your overview for today.
            </p>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 text-xs font-semibold text-[#045458] bg-teal-50 border border-teal-200 px-3 py-1.5 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
            {data.todayAppointments.length} appointments today
          </div>
        </div>

        {/* Stats Bar */}
        <TodayStatsBar stats={data.todayStats} />

        {/* Today's Schedule */}
        <TodayScheduleTable appointments={data.todayAppointments} />

        {/* Two-column row: Pending Appointments + Patient Search */}
        <div className="grid gap-5 lg:grid-cols-2">
          <PendingAppointmentsSection
            appointments={data.pendingAppointments}
            totalCount={data.pendingAppointments.length}
          />
          <PatientSearch />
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
