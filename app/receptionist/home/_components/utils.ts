import type {
  TodayAppointmentRow,
  PendingAppointmentRow,
  OutstandingBillRow,
  TodayStats,
} from "./types";

const REMAINING_STATUSES = new Set([
  "confirmed",
  "in_progress",
  "re_scheduled",
  "scheduled",
]);

export function computeTodayStats(
  todayAppointments: TodayAppointmentRow[],
  pendingAppointments: PendingAppointmentRow[]
): TodayStats {
  return {
    totalToday: todayAppointments.length,
    remaining: todayAppointments.filter((a) => REMAINING_STATUSES.has(a.status)).length,
    completed: todayAppointments.filter((a) => a.status === "completed").length,
    pendingFollowUp: pendingAppointments.length,
  };
}

export function getGreeting(hour: number): "Good morning" | "Good afternoon" | "Good evening" {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function sortOutstandingBills(bills: OutstandingBillRow[]): OutstandingBillRow[] {
  return [...bills].sort((a, b) => {
    if (a.is_today_patient !== b.is_today_patient) {
      return a.is_today_patient ? -1 : 1;
    }
    return a.issued_at < b.issued_at ? -1 : a.issued_at > b.issued_at ? 1 : 0;
  });
}

export function computeTotalOutstanding(bills: OutstandingBillRow[]): number {
  return bills.reduce((sum, bill) => sum + bill.balance, 0);
}
