import { FaCalendar, FaCheckCircle, FaTimesCircle } from "react-icons/fa";
import Link from "next/link";
import { FaClock } from "react-icons/fa6";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import AppointmentsTable from "./_components/AppointmentsTable";
import NextAppointmentCard from "./_components/NextAppointmentCard";
import PendingNotesSection from "./_components/PendingNotesSection";
import OutstandingBillsSection from "./_components/OutstandingBillsSection";

const HOME_APPOINTMENTS_TTL_MS = 60_000;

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

const homeAppointmentsCache = new Map<
  string,
  { expiresAt: number; data: HomeAppointmentRow[] }
>();
const homeAppointmentsRequestInFlight = new Map<
  string,
  Promise<HomeAppointmentRow[]>
>();

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<{ scope?: string; refreshKey?: string }>;
}) {
  const resolvedSearchParams = (await searchParams) ?? {};
  const scope = resolvedSearchParams.scope === "all" ? "all" : "mine";
  const refreshKey = String(resolvedSearchParams.refreshKey || "");
  const cookieStore = await cookies();
  const cookieRefreshKey = cookieStore.get("home_refresh_key")?.value || "";
  const cacheVersion = refreshKey || cookieRefreshKey || "v0";
  const shouldBypassCache = Boolean(refreshKey);

  const supabase = await createServerSupabaseClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  let doctorId = "";
  let role: string | null = null;

  if (authUser?.id) {
    const [{ data: userData }, { data: doctorData }] = await Promise.all([
      supabase
        .from("users")
        .select("role")
        .eq("user_id", authUser.id)
        .maybeSingle(),
      supabase
        .from("doctors")
        .select("doctor_id")
        .eq("user_id", authUser.id)
        .maybeSingle(),
    ]);

    role = userData?.role ?? null;
    doctorId = doctorData?.doctor_id ?? "";
  }

  const canViewAllDoctors = role === "doctor" || role === "receptionist";

  const clinicToday = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const fetchAppointmentsForScope = async () => {
    const appointmentsQuery = supabase
      .from("appointments")
      .select(
        "appointment_id, patient_id, display_id, appointment_date, appointment_time, duration_minutes, type, status, patients(first_name, last_name, date_of_birth, display_id), doctors(first_name, last_name)",
      )
      .eq("appointment_date", clinicToday)
      .order("appointment_time", { ascending: true });

    if (!canViewAllDoctors || scope === "mine") {
      appointmentsQuery.eq("doctor_id", doctorId);
    }

    const { data: appointments = [] } = await appointmentsQuery;
    return (appointments as HomeAppointmentRow[]) || [];
  };

  const appointmentsCacheKey = [
    authUser?.id || "anonymous",
    clinicToday,
    scope,
    canViewAllDoctors ? "all" : "restricted",
    doctorId || "none",
    cacheVersion,
  ].join("|");

  const cachedAppointments = homeAppointmentsCache.get(appointmentsCacheKey);

  let appointmentsData: HomeAppointmentRow[] = [];

  if (
    !shouldBypassCache &&
    cachedAppointments &&
    cachedAppointments.expiresAt > Date.now()
  ) {
    appointmentsData = cachedAppointments.data;
  } else {
    if (!homeAppointmentsRequestInFlight.has(appointmentsCacheKey)) {
      const request = fetchAppointmentsForScope();
      homeAppointmentsRequestInFlight.set(appointmentsCacheKey, request);
      request.finally(() => {
        homeAppointmentsRequestInFlight.delete(appointmentsCacheKey);
      });
    }

    appointmentsData =
      (await homeAppointmentsRequestInFlight.get(appointmentsCacheKey)) || [];

    homeAppointmentsCache.set(appointmentsCacheKey, {
      expiresAt: Date.now() + HOME_APPOINTMENTS_TTL_MS,
      data: appointmentsData,
    });

    if (homeAppointmentsCache.size > 200) {
      for (const [key, value] of homeAppointmentsCache.entries()) {
        if (value.expiresAt <= Date.now()) {
          homeAppointmentsCache.delete(key);
        }
      }
    }
  }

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

  const stats = [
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

  const nextAppointment = appointmentsData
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

  const transformedNextAppointment = nextAppointment
    ? {
        id: nextAppointment.appointment_id,
        display_id: nextAppointment.display_id,
        patient_name:
          [
            Array.isArray(nextAppointment.patients)
              ? nextAppointment.patients[0]?.first_name
              : (nextAppointment.patients as any)?.first_name,
            Array.isArray(nextAppointment.patients)
              ? nextAppointment.patients[0]?.last_name
              : (nextAppointment.patients as any)?.last_name,
          ]
            .filter(Boolean)
            .join(" ") || "Unknown Patient",
        patient_display_id: Array.isArray(nextAppointment.patients)
          ? nextAppointment.patients[0]?.display_id
          : (nextAppointment.patients as any)?.display_id,
        appointment_type: nextAppointment.type,
        appointment_date: nextAppointment.appointment_date,
        appointment_time: nextAppointment.appointment_time,
        duration_minutes: nextAppointment.duration_minutes || 30,
        time: new Date(
          `${nextAppointment.appointment_date}T${nextAppointment.appointment_time}`,
        ).toLocaleTimeString("en-PH", {
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        }),
        status: nextAppointment.status,
      }
    : null;

  return (
    <div className="space-y-4">
      <Suspense fallback={null}>
        <PendingNotesSection
          clinicToday={clinicToday}
          scope={scope}
          canViewAllDoctors={canViewAllDoctors}
          doctorId={doctorId}
          refreshKey={refreshKey}
          cacheVersion={cacheVersion}
        />
      </Suspense>

      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-emerald-900">
            Today's Appointments
          </h2>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-sm">
            <Link
              href="/doctor/home?scope=mine"
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                scope === "mine"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              Mine
            </Link>
            <Link
              href="/doctor/home?scope=all"
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                scope === "all"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-600 hover:bg-slate-50"
              } ${!canViewAllDoctors ? "pointer-events-none opacity-50" : ""}`}
              aria-disabled={!canViewAllDoctors}
              title={
                canViewAllDoctors
                  ? "Show appointments from all doctors"
                  : "Not allowed for this account"
              }
            >
              All Doctors
            </Link>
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
          <AppointmentsTable appointments={appointmentsData} />
        </div>

        <NextAppointmentCard
          appointment={transformedNextAppointment || undefined}
        />
      </div>

      <Suspense fallback={null}>
        <OutstandingBillsSection
          refreshKey={refreshKey}
          cacheVersion={cacheVersion}
        />
      </Suspense>
    </div>
  );
}
