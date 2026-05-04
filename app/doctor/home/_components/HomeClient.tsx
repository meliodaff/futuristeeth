"use client";

import { useEffect, useMemo, useState } from "react";
import {
  FaCalendarAlt,
  FaCheckCircle,
  FaTimesCircle,
  FaClock,
} from "react-icons/fa";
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
    | { first_name?: string | null; last_name?: string | null }
    | Array<{ first_name?: string | null; last_name?: string | null }>
    | null;
};

type PendingNoteRow = {
  appointment_id: string;
  appointment_date: string;
  patient_name: string;
  patient_display_id?: string | null;
  appointment_display_id?: string | null;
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
  issued_at?: string | null;
};

type HomeDashboardData = {
  appointments: HomeAppointmentRow[];
  pendingNotes: PendingNoteRow[];
  outstandingBills: OutstandingBillRow[];
  outstandingBillsTotal: number;
  outstandingBillsCount: number;
};

const EMPTY_HOME_DASHBOARD: HomeDashboardData = {
  appointments: [],
  pendingNotes: [],
  outstandingBills: [],
  outstandingBillsTotal: 0,
  outstandingBillsCount: 0,
};

let homeDashboardCache = new Map<
  string,
  { data: HomeDashboardData; fetchedAt: number }
>();
let homeDashboardRequestInFlight = new Map<
  string,
  Promise<HomeDashboardData>
>();

export function invalidateHomeCache() {
  homeDashboardCache.clear();
  homeDashboardRequestInFlight.clear();
  if (typeof window !== "undefined") {
    localStorage.setItem("home-cache-invalidated", Date.now().toString());
  }
}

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
  if (!response.ok) throw new Error("Failed to fetch home dashboard");
  return (await response.json()) as HomeDashboardData;
};

type Props = {
  initialScope?: string;
  authUserId: string;
  canViewAllDoctors: boolean;
  doctorId: string;
  doctorName?: string;
  role: string | null;
  clinicToday: string;
  initialDashboardData?: HomeDashboardData;
};

export default function HomeClient({
  initialScope = "mine",
  authUserId,
  canViewAllDoctors,
  doctorId,
  doctorName,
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

  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "home-cache-invalidated") setRefreshKey((prev) => prev + 1);
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  useEffect(() => {
    const loadDashboardData = async () => {
      const hasLoadedData = dashboardData.appointments.length > 0;
      const shouldShowLoading = !hasLoadedData;
      setError(null);
      if (shouldShowLoading) setLoading(true);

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
          request.finally(() => homeDashboardRequestInFlight.delete(cacheKey));
        }

        const data = await homeDashboardRequestInFlight.get(cacheKey)!;
        homeDashboardCache.set(cacheKey, { data, fetchedAt: Date.now() });
        setDashboardData(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
        if (shouldShowLoading) setDashboardData(EMPTY_HOME_DASHBOARD);
      } finally {
        if (shouldShowLoading) setLoading(false);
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
    const total = appointmentsData?.length || 0;
    const completed =
      appointmentsData?.filter((a) => a.status === "completed").length || 0;
    const remaining =
      appointmentsData?.filter((a) =>
        ["scheduled", "re_scheduled", "in_progress", "confirmed"].includes(
          a.status,
        ),
      ).length || 0;
    const cancelled =
      appointmentsData?.filter((a) => a.status === "cancelled").length || 0;

    return [
      {
        label: "Total",
        value: total,
        icon: FaCalendarAlt,
        accent: "border-blue-100",
        iconBg: "bg-blue-50",
        iconCls: "text-blue-600",
        valCls: "text-blue-700",
      },
      {
        label: "Completed",
        value: completed,
        icon: FaCheckCircle,
        accent: "border-emerald-100",
        iconBg: "bg-emerald-50",
        iconCls: "text-emerald-600",
        valCls: "text-emerald-700",
      },
      {
        label: "Remaining",
        value: remaining,
        icon: FaClock,
        accent: "border-amber-100",
        iconBg: "bg-amber-50",
        iconCls: "text-amber-600",
        valCls: "text-amber-700",
      },
      {
        label: "Cancelled",
        value: cancelled,
        icon: FaTimesCircle,
        accent: "border-red-100",
        iconBg: "bg-red-50",
        iconCls: "text-red-500",
        valCls: "text-red-600",
      },
    ];
  }, [appointmentsData]);

  const nextAppointment = useMemo(() => {
    const nextApt = appointmentsData
      ?.filter((apt) =>
        ["scheduled", "re_scheduled", "confirmed", "in_progress"].includes(
          apt.status,
        ),
      )
      .sort(
        (a, b) =>
          new Date(`${a.appointment_date}T${a.appointment_time}`).getTime() -
          new Date(`${b.appointment_date}T${b.appointment_time}`).getTime(),
      )[0];

    if (!nextApt) return null;

    const getPatientField = (field: string) =>
      Array.isArray(nextApt.patients)
        ? (nextApt.patients[0] as any)?.[field]
        : (nextApt.patients as any)?.[field];

    return {
      id: nextApt.appointment_id,
      display_id: nextApt.display_id,
      patient_name:
        [getPatientField("first_name"), getPatientField("last_name")]
          .filter(Boolean)
          .join(" ") || "Unknown Patient",
      patient_display_id: getPatientField("display_id"),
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

  const now = new Date();
  const greetingWord =
    now.getHours() < 12
      ? "Good morning"
      : now.getHours() < 18
        ? "Good afternoon"
        : "Good evening";
  const greeting = doctorName
    ? `${greetingWord}, Dr. ${doctorName}`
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
              Here&apos;s your schedule for today.
            </p>
          </div>
        </div>

        {/* Pending Notes Alert */}
        <PendingNotes
          appointments={dashboardData.pendingNotes}
          loading={loading}
        />

        {/* Stats + Scope Toggle */}
        <div>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
              Today&apos;s Appointments
            </h2>
            <div className="inline-flex rounded-lg border border-gray-200 bg-white p-0.5 shadow-sm">
              <button
                onClick={() => setScope("mine")}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  scope === "mine"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-gray-500 hover:text-gray-700 hover:bg-gray-50"
                }`}
              >
                Mine
              </button>
              <button
                onClick={() => setScope("all")}
                disabled={!canViewAllDoctors}
                title={
                  canViewAllDoctors
                    ? "Show all doctors"
                    : "Not allowed for this account"
                }
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  scope === "all"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-gray-500 hover:text-gray-700 hover:bg-gray-50"
                } ${!canViewAllDoctors ? "pointer-events-none opacity-40" : ""}`}
              >
                All Doctors
              </button>
            </div>
          </div>

          {/* Stat Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {stats.map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className={`bg-white rounded-xl border ${stat.accent} shadow-sm p-4 flex items-center gap-3`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl ${stat.iconBg} flex items-center justify-center shrink-0`}
                  >
                    <Icon className={`${stat.iconCls} text-base`} />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">
                      {stat.label}
                    </p>
                    <p
                      className={`text-2xl font-bold ${stat.valCls} leading-none mt-0.5`}
                    >
                      {stat.value}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            Failed to load dashboard data. Please refresh.
          </div>
        )}

        {/* Table + Next Appointment */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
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

        {/* Outstanding Bills */}
        <OutstandingBills
          bills={dashboardData.outstandingBills}
          totalOutstanding={dashboardData.outstandingBillsTotal}
          totalCount={dashboardData.outstandingBillsCount}
          loading={loading}
        />
      </div>
    </div>
  );
}
