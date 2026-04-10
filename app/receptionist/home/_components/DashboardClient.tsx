"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getGreeting } from "./utils";
import TodayStatsBar from "./TodayStatsBar";
import TodayScheduleTable from "./TodayScheduleTable";
import PendingAppointmentsSection from "./PendingAppointmentsSection";
import OutstandingBillsSection from "./OutstandingBillsSection";
import type { ReceptionistDashboardData } from "./types";

const RECEPTIONIST_DASHBOARD_CACHE_TTL_MS = 60_000;
const RECEPTIONIST_HOME_CACHE_INVALIDATED_KEY =
  "receptionist-home-cache-invalidated";
const RECEPTIONIST_HOME_OPTIMISTIC_UPDATE_EVENT =
  "receptionist-home-optimistic-update";

const EMPTY_RECEPTIONIST_DASHBOARD_DATA: ReceptionistDashboardData = {
  todayAppointments: [],
  pendingAppointments: [],
  outstandingBills: [],
  todayStats: {
    totalToday: 0,
    remaining: 0,
    completed: 0,
    pendingFollowUp: 0,
  },
};

let receptionistDashboardCache: {
  data: ReceptionistDashboardData;
  fetchedAt: number;
} | null = null;
let receptionistDashboardRequestInFlight: Promise<ReceptionistDashboardData> | null =
  null;

type OptimisticAppointmentStatusPayload = {
  appointmentId: string;
  newStatus: string;
};

function patchDashboardForAppointmentStatus(
  data: ReceptionistDashboardData,
  payload: OptimisticAppointmentStatusPayload,
): ReceptionistDashboardData {
  const normalizedNextStatus = payload.newStatus.trim().toLowerCase();

  const nextTodayAppointments = data.todayAppointments.map((appointment) =>
    appointment.appointment_id === payload.appointmentId
      ? { ...appointment, status: normalizedNextStatus }
      : appointment,
  );

  const nextPendingAppointments =
    normalizedNextStatus === "pending"
      ? data.pendingAppointments.map((appointment) =>
          appointment.appointment_id === payload.appointmentId
            ? { ...appointment, status: "pending" }
            : appointment,
        )
      : data.pendingAppointments.filter(
          (appointment) => appointment.appointment_id !== payload.appointmentId,
        );

  const remaining = nextTodayAppointments.filter((appointment) =>
    ["confirmed", "in_progress", "re_scheduled", "scheduled"].includes(
      appointment.status,
    ),
  ).length;

  const completed = nextTodayAppointments.filter(
    (appointment) => appointment.status === "completed",
  ).length;

  return {
    ...data,
    todayAppointments: nextTodayAppointments,
    pendingAppointments: nextPendingAppointments,
    todayStats: {
      totalToday: nextTodayAppointments.length,
      remaining,
      completed,
      pendingFollowUp: nextPendingAppointments.length,
    },
  };
}

function mergeDashboardCache(data: ReceptionistDashboardData) {
  receptionistDashboardCache = {
    data,
    fetchedAt: Date.now(),
  };
}

async function fetchReceptionistDashboardData(): Promise<ReceptionistDashboardData> {
  const response = await fetch("/api/receptionist/home/dashboard", {
    method: "GET",
    cache: "no-store",
  });

  const payload = (await response.json()) as {
    success?: boolean;
    data?: ReceptionistDashboardData;
    error?: string;
  };

  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(
      payload.error || "Failed to fetch receptionist dashboard data.",
    );
  }

  return payload.data;
}

export function invalidateReceptionistHomeCache() {
  receptionistDashboardCache = null;
  receptionistDashboardRequestInFlight = null;

  if (typeof window !== "undefined") {
    localStorage.setItem(
      RECEPTIONIST_HOME_CACHE_INVALIDATED_KEY,
      Date.now().toString(),
    );
  }
}

export function optimisticallyUpdateReceptionistHomeAppointmentStatus(
  appointmentId: string,
  newStatus: string,
) {
  if (receptionistDashboardCache) {
    receptionistDashboardCache = {
      data: patchDashboardForAppointmentStatus(
        receptionistDashboardCache.data,
        {
          appointmentId,
          newStatus,
        },
      ),
      fetchedAt: Date.now(),
    };
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<OptimisticAppointmentStatusPayload>(
        RECEPTIONIST_HOME_OPTIMISTIC_UPDATE_EVENT,
        {
          detail: { appointmentId, newStatus },
        },
      ),
    );
  }
}

type Props = {
  data: ReceptionistDashboardData;
  receptionistName?: string;
};

export default function DashboardClient({ data, receptionistName }: Props) {
  const [dashboardData, setDashboardData] =
    useState<ReceptionistDashboardData>(data);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasLoadedDataRef = useRef<boolean>(
    data.todayAppointments.length > 0 ||
      data.pendingAppointments.length > 0 ||
      data.outstandingBills.length > 0,
  );

  const applyDashboardData = useCallback(
    (nextData: ReceptionistDashboardData) => {
      hasLoadedDataRef.current =
        nextData.todayAppointments.length > 0 ||
        nextData.pendingAppointments.length > 0 ||
        nextData.outstandingBills.length > 0;
      setDashboardData(nextData);
    },
    [],
  );

  const loadDashboardData = useCallback(
    async ({ forceRefresh = false }: { forceRefresh?: boolean } = {}) => {
      const nowTs = Date.now();
      const hasFreshCache =
        !forceRefresh &&
        receptionistDashboardCache &&
        nowTs - receptionistDashboardCache.fetchedAt <
          RECEPTIONIST_DASHBOARD_CACHE_TTL_MS;

      if (hasFreshCache && receptionistDashboardCache) {
        applyDashboardData(receptionistDashboardCache.data);
        setLoading(false);
        return;
      }

      const shouldShowLoading = !hasLoadedDataRef.current;
      if (shouldShowLoading) {
        setLoading(true);
      }

      setError(null);

      try {
        if (!receptionistDashboardRequestInFlight) {
          receptionistDashboardRequestInFlight =
            fetchReceptionistDashboardData();
        }

        const freshData = await receptionistDashboardRequestInFlight;
        mergeDashboardCache(freshData);
        applyDashboardData(freshData);
      } catch (fetchError) {
        console.error("Receptionist dashboard query error:", fetchError);
        const message =
          fetchError &&
          typeof fetchError === "object" &&
          "message" in fetchError
            ? String(fetchError.message)
            : "Failed to load dashboard data.";

        setError(message);

        if (!hasLoadedDataRef.current) {
          applyDashboardData(EMPTY_RECEPTIONIST_DASHBOARD_DATA);
        }
      } finally {
        receptionistDashboardRequestInFlight = null;
        if (shouldShowLoading) {
          setLoading(false);
        }
      }
    },
    [applyDashboardData],
  );

  useEffect(() => {
    mergeDashboardCache(data);
    void loadDashboardData();
  }, [data, loadDashboardData]);

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key !== RECEPTIONIST_HOME_CACHE_INVALIDATED_KEY) {
        return;
      }

      receptionistDashboardCache = null;
      receptionistDashboardRequestInFlight = null;
      void loadDashboardData({ forceRefresh: true });
    };

    const handleOptimisticUpdate = (event: Event) => {
      const customEvent =
        event as CustomEvent<OptimisticAppointmentStatusPayload>;
      if (!customEvent.detail) {
        return;
      }

      setDashboardData((previous) => {
        const nextData = patchDashboardForAppointmentStatus(
          previous,
          customEvent.detail,
        );
        mergeDashboardCache(nextData);
        return nextData;
      });
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener(
      RECEPTIONIST_HOME_OPTIMISTIC_UPDATE_EVENT,
      handleOptimisticUpdate,
    );

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener(
        RECEPTIONIST_HOME_OPTIMISTIC_UPDATE_EVENT,
        handleOptimisticUpdate,
      );
    };
  }, [loadDashboardData]);

  const now = new Date();
  const greetingWord = getGreeting(now.getHours());
  const greeting = receptionistName
    ? `${greetingWord}, ${receptionistName}`
    : greetingWord;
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
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
              {greeting}
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">
              Here&apos;s your overview for today.
            </p>
          </div>
        </div>

        {/* Stats Bar */}
        <TodayStatsBar stats={dashboardData.todayStats} />

        {error && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {error}
          </div>
        )}

        {/* Main content: Table (left) + Side panel (right) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          <div className="lg:col-span-2">
            <TodayScheduleTable
              appointments={dashboardData.todayAppointments}
              loading={loading}
            />
          </div>
          <div className="flex flex-col gap-4">
            <PendingAppointmentsSection
              appointments={dashboardData.pendingAppointments}
              totalCount={dashboardData.pendingAppointments.length}
            />
            {/* <PatientSearch /> */}
          </div>
        </div>

        {/* Outstanding Bills */}
        <OutstandingBillsSection
          bills={dashboardData.outstandingBills}
          totalCount={dashboardData.outstandingBills.length}
        />
      </div>
    </div>
  );
}
