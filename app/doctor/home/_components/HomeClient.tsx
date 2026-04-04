"use client";

import { useEffect, useMemo, useState } from "react";
import {
  FaCalendar,
  FaCheckCircle,
  FaTimesCircle,
  FaClock,
} from "react-icons/fa";
import Link from "next/link";
import AppointmentsTable from "./AppointmentsTable";
import NextAppointmentCard from "./NextAppointmentCard";
import PendingNotes from "./PendingNotes";
import OutstandingBills from "./OutstandingBills";

const HOME_APPOINTMENTS_CACHE_TTL_MS = 60_000;

type HomeAppointmentRow = {
  appointment_id: string;
  patient_id: string;
  display_id: string;
  appointment_date: string;
  appointment_time: string;
  duration_minutes: number | null;
  type: string;
  status: string;
  patients:
    | {
        first_name?: string | null;
        last_name?: string | null;
        date_of_birth?: string | null;
        display_id?: string | null;
      }
    | Array<{
        first_name?: string | null;
        last_name?: string | null;
        date_of_birth?: string | null;
        display_id?: string | null;
      }>
    | null;
  doctors:
    | {
        first_name?: string | null;
        last_name?: string | null;
      }
    | Array<{
        first_name?: string | null;
        last_name?: string | null;
      }>
    | null;
};

type PendingNoteRow = {
  appointment_id: string;
  patient_name: string;
  appointment_type: string;
  appointment_time: string;
};

type OutstandingBillRow = {
  bill_id: string;
  display_id?: string;
  patient_name: string;
  appointment_type: string;
  amount_due: number;
  total_amount: number;
  amount_paid: number;
  payment_status: string;
  days_old: number;
};

type HomeDashboardData = {
  appointments: HomeAppointmentRow[];
  pendingNotes: PendingNoteRow[];
  outstandingBills: OutstandingBillRow[];
};

const EMPTY_HOME_DASHBOARD: HomeDashboardData = {
  appointments: [],
  pendingNotes: [],
  outstandingBills: [],
};

let homeDashboardCache = new Map<
  string,
  {
    data: HomeDashboardData;
    fetchedAt: number;
  }
>();
let homeDashboardRequestInFlight = new Map<
  string,
  Promise<HomeDashboardData>
>();

// Expose cache reset function globally for other components
export function invalidateHomeCache() {
  homeDashboardCache.clear();
  homeDashboardRequestInFlight.clear();
  // Emit storage event to trigger refresh
  if (typeof window !== "undefined") {
    // Set a timestamp to ensure every call triggers an event
    localStorage.setItem("home-cache-invalidated", Date.now().toString());
  }
}

// Register global function for cache invalidation from other pages
if (typeof window !== "undefined") {
  (window as any).__invalidateHomeCache = invalidateHomeCache;
}

const fetchHomeDashboardFromAPI = async (
  scope: string,
): Promise<HomeDashboardData> => {
  const response = await fetch(`/api/home/dashboard?scope=${scope}`, {
    method: "GET",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Failed to fetch home dashboard");
  }

  const data = (await response.json()) as HomeDashboardData;
  return data;
};

type Props = {
  initialScope?: string;
  authUserId: string;
  canViewAllDoctors: boolean;
  doctorId: string;
  role: string | null;
  clinicToday: string;
  initialDashboardData?: HomeDashboardData;
};

export default function HomeClient({
  initialScope = "mine",
  authUserId,
  canViewAllDoctors,
  doctorId,
  role,
  clinicToday,
  initialDashboardData,
}: Props) {
  const [scope, setScope] = useState<string>(initialScope);
  const [dashboardData, setDashboardData] = useState<HomeDashboardData>(
    initialDashboardData || EMPTY_HOME_DASHBOARD,
  );
  const [loading, setLoading] = useState(initialDashboardData === undefined);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // Listen for cache invalidation events from other pages
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "home-cache-invalidated") {
        setRefreshKey((prev) => prev + 1);
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  // Load appointments with simple TTL + in-flight dedup
  useEffect(() => {
    const loadDashboardData = async () => {
      const hasLoadedData = dashboardData.appointments.length > 0;
      const shouldShowLoading = !hasLoadedData;

      setError(null);

      if (shouldShowLoading) {
        setLoading(true);
      }

      try {
        const cacheKey = [
          authUserId,
          scope,
          canViewAllDoctors ? "all" : "restricted",
        ].join("|");
        const cachedEntry = homeDashboardCache.get(cacheKey);
        const hasFreshCache =
          !!cachedEntry &&
          cachedEntry.fetchedAt + HOME_APPOINTMENTS_CACHE_TTL_MS > Date.now();

        // First mount: hydrate from server data and seed cache.
        if (
          refreshKey === 0 &&
          scope === initialScope &&
          initialDashboardData !== undefined
        ) {
          homeDashboardCache.set(cacheKey, {
            data: initialDashboardData,
            fetchedAt: Date.now(),
          });
          setDashboardData(initialDashboardData);
          setLoading(false);
          return;
        }

        if (hasFreshCache && cachedEntry) {
          setDashboardData(cachedEntry.data);
          setLoading(false);
          return;
        }

        if (!homeDashboardRequestInFlight.has(cacheKey)) {
          const request = fetchHomeDashboardFromAPI(scope);
          homeDashboardRequestInFlight.set(cacheKey, request);
          request.finally(() => {
            homeDashboardRequestInFlight.delete(cacheKey);
          });
        }

        const data = await homeDashboardRequestInFlight.get(cacheKey)!;
        homeDashboardCache.set(cacheKey, {
          data,
          fetchedAt: Date.now(),
        });

        setDashboardData(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
        if (shouldShowLoading) {
          setDashboardData(EMPTY_HOME_DASHBOARD);
        }
      } finally {
        if (shouldShowLoading) {
          setLoading(false);
        }
      }
    };

    void loadDashboardData();
  }, [
    dashboardData.appointments.length,
    scope,
    authUserId,
    canViewAllDoctors,
    refreshKey,
    initialScope,
    initialDashboardData,
  ]);

  const appointmentsData = dashboardData.appointments;

  const stats = useMemo(() => {
    const totalAppointments = appointmentsData?.length || 0;
    const completedAppointments =
      appointmentsData?.filter((apt) => apt.status === "completed").length || 0;
    const remainingAppointments =
      appointmentsData?.filter(
        (apt) =>
          apt.status === "scheduled" ||
          apt.status === "re_scheduled" ||
          apt.status === "in_progress",
      ).length || 0;
    const cancelledAppointments =
      appointmentsData?.filter((apt) => apt.status === "cancelled").length || 0;

    return [
      {
        label: "Total Appointments",
        value: totalAppointments,
        icon: FaCalendar,
        bgColor: "from-blue-50 to-blue-100",
        borderColor: "border-blue-200",
        textColor: "text-blue-900",
        iconColor: "text-blue-600",
      },
      {
        label: "Completed",
        value: completedAppointments,
        icon: FaCheckCircle,
        bgColor: "from-green-50 to-green-100",
        borderColor: "border-green-200",
        textColor: "text-green-900",
        iconColor: "text-green-600",
      },
      {
        label: "Remaining",
        value: remainingAppointments,
        icon: FaClock,
        bgColor: "from-amber-50 to-amber-100",
        borderColor: "border-amber-200",
        textColor: "text-amber-900",
        iconColor: "text-amber-600",
      },
      {
        label: "Cancelled",
        value: cancelledAppointments,
        icon: FaTimesCircle,
        bgColor: "from-red-50 to-red-100",
        borderColor: "border-red-200",
        textColor: "text-red-900",
        iconColor: "text-red-600",
      },
    ];
  }, [appointmentsData]);

  const nextAppointment = useMemo(() => {
    const nextApt = appointmentsData
      ?.filter(
        (apt) =>
          apt.status === "scheduled" ||
          apt.status === "re_scheduled" ||
          apt.status === "confirmed" ||
          apt.status === "in_progress",
      )
      .sort(
        (a, b) =>
          new Date(`${a.appointment_date}T${a.appointment_time}`).getTime() -
          new Date(`${b.appointment_date}T${b.appointment_time}`).getTime(),
      )[0];

    if (!nextApt) return null;

    return {
      id: nextApt.appointment_id,
      display_id: nextApt.display_id,
      patient_name:
        [
          Array.isArray(nextApt.patients)
            ? nextApt.patients[0]?.first_name
            : (nextApt.patients as any)?.first_name,
          Array.isArray(nextApt.patients)
            ? nextApt.patients[0]?.last_name
            : (nextApt.patients as any)?.last_name,
        ]
          .filter(Boolean)
          .join(" ") || "Unknown Patient",
      patient_display_id: Array.isArray(nextApt.patients)
        ? nextApt.patients[0]?.display_id
        : (nextApt.patients as any)?.display_id,
      appointment_type: nextApt.type,
      appointment_date: nextApt.appointment_date,
      appointment_time: nextApt.appointment_time,
      duration_minutes: nextApt.duration_minutes || 30,
      time: new Date(
        `${nextApt.appointment_date}T${nextApt.appointment_time}`,
      ).toLocaleTimeString("en-PH", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      }),
      status: nextApt.status,
    };
  }, [appointmentsData]);

  return (
    <div className="space-y-4">
      <PendingNotes
        appointments={dashboardData.pendingNotes}
        loading={loading}
      />

      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-emerald-900">
            Today's Appointments
          </h2>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-sm">
            <button
              onClick={() => setScope("mine")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                scope === "mine"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              Mine
            </button>
            <button
              onClick={() => setScope("all")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                scope === "all"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-600 hover:bg-slate-50"
              } ${!canViewAllDoctors ? "pointer-events-none opacity-50" : ""}`}
              disabled={!canViewAllDoctors}
              title={
                canViewAllDoctors
                  ? "Show appointments from all doctors"
                  : "Not allowed for this account"
              }
            >
              All Doctors
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className={`bg-linear-to-br ${stat.bgColor} border ${stat.borderColor} rounded-lg p-3`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <p
                      className={`text-xs font-medium ${stat.textColor} opacity-75`}
                    >
                      {stat.label}
                    </p>
                    <p className={`text-2xl font-bold ${stat.textColor} mt-1`}>
                      {stat.value}
                    </p>
                  </div>
                  <div className={`text-2xl ${stat.iconColor} opacity-20`}>
                    <Icon />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch">
        <div className="lg:col-span-2">
          <AppointmentsTable
            appointments={appointmentsData}
            loading={loading}
          />
        </div>

        <NextAppointmentCard
          appointment={nextAppointment || undefined}
          loading={loading}
        />
      </div>

      <OutstandingBills
        bills={dashboardData.outstandingBills}
        loading={loading}
      />
    </div>
  );
}
