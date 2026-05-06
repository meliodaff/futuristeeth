"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  IoCalendarOutline,
  IoDocumentTextOutline,
  IoCheckmarkCircleOutline,
  IoChevronForwardOutline,
  IoCloseCircleOutline,
  IoHourglassOutline,
  IoPulseOutline,
  IoSparklesOutline,
  IoSyncOutline,
  IoTimeOutline,
  IoAlertCircleOutline,
  IoPersonCircleOutline,
} from "react-icons/io5";
import { FaCalendar, FaClock, FaFileInvoice } from "react-icons/fa";
import { supabase } from "@/lib/supabase/client";
import MobilePageShell from "../../records/_components/MobilePageShell";
import PatientHomeSkeleton from "./PatientHomeSkeleton";

const PATIENT_HOME_CACHE_TTL_MS = 60_000;
const PATIENT_HOME_CACHE_INVALIDATED_KEY = "patient-home-cache-invalidated";
const PATIENT_HOME_OPTIMISTIC_UPDATE_EVENT = "patient-home-optimistic-update";

let patientHomeAppointmentsCache: Record<
  string,
  {
    data: AppointmentData[];
    fetchedAt: number;
  }
> = {};

let patientHomeAppointmentsInFlight: Record<
  string,
  Promise<AppointmentData[]>
> = {};

type PatientHomeOptimisticUpdatePayload = {
  patientId: string;
  appointmentId: string;
  newStatus: string;
};

function mergePatientHomeAppointmentsCache(
  patientId: string,
  appointments: AppointmentData[],
) {
  patientHomeAppointmentsCache[patientId] = {
    data: appointments,
    fetchedAt: Date.now(),
  };
}

function isPatientHomeCacheInvalidatedAfter(fetchedAt: number) {
  if (typeof window === "undefined") {
    return false;
  }

  const raw = localStorage.getItem(PATIENT_HOME_CACHE_INVALIDATED_KEY);
  const ts = raw ? Number(raw) : 0;
  return Number.isFinite(ts) && ts > fetchedAt;
}

function patchPatientHomeAppointmentsStatus(
  appointments: AppointmentData[],
  appointmentId: string,
  newStatus: string,
) {
  const normalizedStatus = newStatus.trim().toLowerCase();
  return appointments.map((appointment) =>
    appointment.appointment_id === appointmentId
      ? { ...appointment, status: normalizedStatus }
      : appointment,
  );
}

export function invalidatePatientHomeCache(patientId?: string) {
  if (patientId) {
    delete patientHomeAppointmentsCache[patientId];
    delete patientHomeAppointmentsInFlight[patientId];
  } else {
    patientHomeAppointmentsCache = {};
    patientHomeAppointmentsInFlight = {};
  }

  if (typeof window !== "undefined") {
    localStorage.setItem(
      PATIENT_HOME_CACHE_INVALIDATED_KEY,
      Date.now().toString(),
    );
  }
}

export function optimisticallyUpdatePatientHomeAppointmentStatus(
  patientId: string,
  appointmentId: string,
  newStatus: string,
) {
  const existing = patientHomeAppointmentsCache[patientId];
  if (existing) {
    const nextAppointments = patchPatientHomeAppointmentsStatus(
      existing.data,
      appointmentId,
      newStatus,
    );

    mergePatientHomeAppointmentsCache(patientId, nextAppointments);
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<PatientHomeOptimisticUpdatePayload>(
        PATIENT_HOME_OPTIMISTIC_UPDATE_EVENT,
        {
          detail: {
            patientId,
            appointmentId,
            newStatus,
          },
        },
      ),
    );
  }
}

async function fetchPatientHomeAppointments(
  patientId: string,
): Promise<AppointmentData[]> {
  const { data } = await supabase
    .from("appointments")
    .select(
      `
      appointment_id,
      appointment_date,
      appointment_time,
      status,
      type,
      doctors (
        first_name,
        last_name
      )
    `,
    )
    .eq("patient_id", patientId)
    .order("appointment_date", { ascending: true });

  return (data as AppointmentData[]) || [];
}

export interface Patient {
  patient_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  city: string;
  province: string;
  facebook_link: string;
  profile_photo_url: string | null;
  created_at: string;
}

interface AppointmentData {
  appointment_id: string;
  appointment_date: string;
  appointment_time: string;
  status: string;
  type: string;
  doctors:
    | {
        first_name: string;
        last_name: string;
      }
    | {
        first_name: string;
        last_name: string;
      }[]
    | null;
}

interface Props {
  patient: Patient;
}

export default function PatientDashboard({ patient }: Props) {
  const [appointments, setAppointments] = useState<AppointmentData[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"appointments" | "records">(
    "appointments",
  );
  const hasLoadedAppointmentsRef = useRef(false);

  const firstName = patient?.first_name || "Patient";
  const lastName = patient?.last_name || "";
  const fullName = [firstName, lastName].filter(Boolean).join(" ");
  const initial = firstName.charAt(0).toUpperCase();

  let memberSince = "";
  try {
    memberSince = new Date(patient.created_at).toLocaleDateString("en-PH", {
      year: "numeric",
      month: "long",
    });
  } catch {
    memberSince = "";
  }

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const dateStr = new Date().toLocaleDateString("en-PH", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const applyAppointments = useCallback(
    (nextAppointments: AppointmentData[]) => {
      hasLoadedAppointmentsRef.current = true;
      setAppointments(nextAppointments);
    },
    [],
  );

  const loadAppointments = useCallback(
    async ({ forceRefresh = false }: { forceRefresh?: boolean } = {}) => {
      const patientId = patient.patient_id;
      if (!patientId) {
        setLoading(false);
        return;
      }

      const nowTs = Date.now();
      const cacheEntry = patientHomeAppointmentsCache[patientId];
      const hasFreshCache =
        !forceRefresh &&
        cacheEntry &&
        nowTs - cacheEntry.fetchedAt < PATIENT_HOME_CACHE_TTL_MS &&
        !isPatientHomeCacheInvalidatedAfter(cacheEntry.fetchedAt);

      if (hasFreshCache && cacheEntry) {
        applyAppointments(cacheEntry.data);
        setLoadError(null);
        setLoading(false);
        return;
      }

      const shouldShowLoading = !hasLoadedAppointmentsRef.current;
      if (shouldShowLoading) {
        setLoading(true);
      }

      setLoadError(null);

      try {
        if (!patientHomeAppointmentsInFlight[patientId]) {
          patientHomeAppointmentsInFlight[patientId] =
            fetchPatientHomeAppointments(patientId);
        }

        const freshAppointments =
          await patientHomeAppointmentsInFlight[patientId];
        mergePatientHomeAppointmentsCache(patientId, freshAppointments);
        applyAppointments(freshAppointments);
      } catch (err) {
        console.error("Error fetching appointments:", err);
        setLoadError("Failed to refresh appointment data.");
      } finally {
        delete patientHomeAppointmentsInFlight[patientId];
        if (shouldShowLoading) {
          setLoading(false);
        }
      }
    },
    [applyAppointments, patient.patient_id],
  );

  useEffect(() => {
    if (!patient.patient_id) {
      setLoading(false);
      return;
    }

    const existing = patientHomeAppointmentsCache[patient.patient_id];
    if (existing) {
      applyAppointments(existing.data);
      setLoading(false);
    }

    void loadAppointments();
  }, [applyAppointments, loadAppointments, patient.patient_id]);

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key !== PATIENT_HOME_CACHE_INVALIDATED_KEY) {
        return;
      }

      if (patient.patient_id) {
        delete patientHomeAppointmentsCache[patient.patient_id];
      }
      void loadAppointments({ forceRefresh: true });
    };

    const handleOptimisticUpdate = (event: Event) => {
      const customEvent =
        event as CustomEvent<PatientHomeOptimisticUpdatePayload>;
      if (
        !customEvent.detail ||
        customEvent.detail.patientId !== patient.patient_id
      ) {
        return;
      }

      setAppointments((previous) => {
        const nextAppointments = patchPatientHomeAppointmentsStatus(
          previous,
          customEvent.detail.appointmentId,
          customEvent.detail.newStatus,
        );

        mergePatientHomeAppointmentsCache(patient.patient_id, nextAppointments);
        return nextAppointments;
      });
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener(
      PATIENT_HOME_OPTIMISTIC_UPDATE_EVENT,
      handleOptimisticUpdate,
    );

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener(
        PATIENT_HOME_OPTIMISTIC_UPDATE_EVENT,
        handleOptimisticUpdate,
      );
    };
  }, [loadAppointments, patient.patient_id]);

  // Calculate stats
  const now = new Date();

  const toAppointmentDateTime = (apt: AppointmentData) => {
    const time = (apt.appointment_time || "00:00:00").padEnd(8, "0");
    return new Date(`${apt.appointment_date}T${time}`);
  };

  const normalizeStatus = (status: string) =>
    String(status || "").trim().toLowerCase();

  const isActiveUpcomingStatus = (status: string) => {
    const normalizedStatus = normalizeStatus(status);
    return !["cancelled", "completed", "no_show"].includes(normalizedStatus);
  };

  const isNextVisitEligibleStatus = (status: string) => {
    const normalizedStatus = normalizeStatus(status);
    return [
      "confirmed",
      "re_scheduled",
      "rescheduled",
      "in_progress",
    ].includes(normalizedStatus);
  };

  const upcomingCount = appointments.filter((apt) => {
    const aptDateTime = toAppointmentDateTime(apt);
    return aptDateTime >= now && isActiveUpcomingStatus(apt.status);
  }).length;

  const completedCount = appointments.filter(
    (apt) => apt.status.toLowerCase() === "completed",
  ).length;

  const nextVisit = appointments.find((apt) => {
    const aptDateTime = toAppointmentDateTime(apt);
    return aptDateTime >= now && isNextVisitEligibleStatus(apt.status);
  });

  const upcomingAppointments = appointments
    .filter((apt) => {
      const aptDateTime = toAppointmentDateTime(apt);
      return aptDateTime >= now && isActiveUpcomingStatus(apt.status);
    })
    .sort(
      (a, b) =>
        toAppointmentDateTime(a).getTime() - toAppointmentDateTime(b).getTime(),
    )
    .slice(0, 3);

  const getDoctorName = (appointment: AppointmentData) => {
    const doctor = Array.isArray(appointment.doctors)
      ? appointment.doctors[0]
      : appointment.doctors;

    if (!doctor) return "Dental Team";

    const fullName = `${doctor.first_name} ${doctor.last_name}`.trim();
    if (!fullName) return "Dental Team";

    return /^dr\.?\s+/i.test(fullName) ? fullName : `Dr. ${fullName}`;
  };

  const formatStatus = (status: string) => {
    const normalizedStatus = String(status || "")
      .trim()
      .toLowerCase();

    if (normalizedStatus === "no_show") return "No Show";

    return normalizedStatus
      .replace(/[_-]+/g, " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  };

  const getNextVisitStatusMeta = (status: string) => {
    const normalizedStatus = String(status || "")
      .trim()
      .toLowerCase();

    if (normalizedStatus === "pending") {
      return {
        label: "Pending",
        classes: "bg-blue-50 text-blue-700",
        icon: IoHourglassOutline,
      };
    }

    if (normalizedStatus === "confirmed") {
      return {
        label: "Confirmed",
        classes: "bg-cyan-50 text-cyan-700",
        icon: IoCheckmarkCircleOutline,
      };
    }

    if (
      normalizedStatus === "re_scheduled" ||
      normalizedStatus === "rescheduled"
    ) {
      return {
        label: "Rescheduled",
        classes: "bg-violet-50 text-violet-700",
        icon: IoSyncOutline,
      };
    }

    if (normalizedStatus === "in_progress") {
      return {
        label: "In Progress",
        classes: "bg-orange-50 text-orange-700",
        icon: IoTimeOutline,
      };
    }

    if (normalizedStatus === "cancelled") {
      return {
        label: "Cancelled",
        classes: "bg-red-50 text-red-700",
        icon: IoCloseCircleOutline,
      };
    }

    if (normalizedStatus === "no_show") {
      return {
        label: "No Show",
        classes: "bg-gray-50 text-gray-600",
        icon: IoAlertCircleOutline,
      };
    }

    if (normalizedStatus === "completed") {
      return {
        label: "Completed",
        classes: "bg-green-50 text-green-700",
        icon: IoCheckmarkCircleOutline,
      };
    }

    return {
      label: formatStatus(normalizedStatus || "unknown"),
      classes: "bg-slate-200 text-slate-700",
      icon: IoAlertCircleOutline,
    };
  };

  const nextVisitStatusMeta = nextVisit
    ? getNextVisitStatusMeta(nextVisit.status)
    : null;

  if (loading && !hasLoadedAppointmentsRef.current) {
    return <PatientHomeSkeleton />;
  }

  return (
    <MobilePageShell
      id="patient-home-page-shell"
      className="relative min-h-screen overflow-hidden bg-[linear-gradient(160deg,#fffdf3_0%,#f8fbfb_35%,#edf5f5_100%)] px-3 pb-28 pt-4 sm:px-6 sm:pt-6"
    >
      <div className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-[#ffcd08]/25 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 top-24 h-56 w-56 rounded-full bg-[#045458]/20 blur-3xl" />

      <div className="relative mx-auto w-full max-w-md space-y-4 font-['Sora',_'Nunito_Sans',_sans-serif] md:max-w-4xl lg:max-w-7xl lg:grid lg:grid-cols-12 lg:gap-5 lg:space-y-0">
        <section className="rounded-[2rem] border border-white/70 bg-white/70 p-3 shadow-[0_18px_45px_-30px_rgba(4,84,88,0.45)] backdrop-blur-xl lg:col-span-7 xl:col-span-8">
          <div className="rounded-[1.5rem] bg-gradient-to-br from-[#045458] via-[#0a6b70] to-[#0b7f85] p-4 text-white">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/80">
                  {dateStr}
                </p>
                <h1 className="mt-2 text-2xl font-black leading-tight">
                  {greeting}, {firstName}
                </h1>
                <p className="mt-1 text-sm text-white/85">
                  Your dental care dashboard is ready.
                </p>
              </div>
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-lg font-bold ring-1 ring-white/50 backdrop-blur-sm">
                {initial}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-white/18 px-3 py-2.5 ring-1 ring-white/25">
                <p className="text-[10px] uppercase tracking-wide text-white/70">
                  Member Since
                </p>
                <p className="mt-1 font-semibold text-white">
                  {memberSince || "Recently"}
                </p>
              </div>
              <div className="rounded-xl bg-white/18 px-3 py-2.5 ring-1 ring-white/25">
                <p className="text-[10px] uppercase tracking-wide text-white/70">
                  Profile
                </p>
                <p className="mt-1 truncate font-semibold text-white">
                  {fullName}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-[#b6d0d2]/70 bg-white/85 p-3 shadow-[0_18px_40px_-35px_rgba(4,84,88,0.5)] backdrop-blur lg:col-span-5 xl:col-span-4">
          <div className="mb-2 flex items-center justify-between px-1">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
              Quick Access
            </p>
            <IoSparklesOutline className="text-[#0a6b70]" />
          </div>
          <div className="grid grid-cols-3 gap-2 lg:gap-3">
            <Link
              href="/patient/appointment"
              className="group rounded-2xl bg-[#edf6f6] px-2 py-3 text-center ring-1 ring-[#c8dbdd] transition-all duration-300 hover:-translate-y-0.5"
            >
              <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-[#d6e6e7] text-[#045458]">
                <FaCalendar size={15} />
              </div>
              <p className="mt-2 text-xs font-semibold text-slate-800">Book</p>
            </Link>
            <Link
              href="/patient/records"
              className="group rounded-2xl bg-[#fff8dd] px-2 py-3 text-center ring-1 ring-[#ffe9a0] transition-all duration-300 hover:-translate-y-0.5"
            >
              <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-[#ffefae] text-[#8a6a00]">
                <IoDocumentTextOutline size={16} />
              </div>
              <p className="mt-2 text-xs font-semibold text-slate-800">
                Records
              </p>
            </Link>
            <Link
              href="/patient/profile"
              className="group rounded-2xl bg-[#edf6f6] px-2 py-3 text-center ring-1 ring-[#c8dbdd] transition-all duration-300 hover:-translate-y-0.5"
            >
              <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-[#d6e6e7] text-[#045458]">
                <IoPersonCircleOutline size={17} />
              </div>
              <p className="mt-2 text-xs font-semibold text-slate-800">
                Profile
              </p>
            </Link>
          </div>
        </section>

        {loadError && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 lg:col-span-12">
            {loadError}
          </div>
        )}

        <section className="grid grid-cols-2 gap-3 lg:col-span-5 xl:col-span-4">
          <div className="rounded-2xl border border-[#c8dbdd]/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm">
            <p className="text-[11px] uppercase tracking-wider text-slate-500">
              Upcoming
            </p>
            <p className="mt-2 text-3xl font-black leading-none text-slate-900">
              {upcomingCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">Visits ahead</p>
          </div>
          <div className="rounded-2xl border border-[#ffe9a0]/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm">
            <p className="text-[11px] uppercase tracking-wider text-slate-500">
              Completed
            </p>
            <p className="mt-2 text-3xl font-black leading-none text-slate-900">
              {completedCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">Finished care</p>
          </div>
        </section>

        {nextVisit ? (
          <section className="overflow-hidden rounded-3xl border border-[#c8dbdd]/90 bg-white/90 p-4 shadow-[0_16px_35px_-30px_rgba(4,84,88,0.45)] backdrop-blur-sm lg:col-span-7 xl:col-span-8">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#045458]">
                Next Visit
              </p>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${nextVisitStatusMeta?.classes ?? "bg-slate-200 text-slate-700"}`}
              >
                {nextVisitStatusMeta && <nextVisitStatusMeta.icon />}
                {nextVisitStatusMeta?.label ?? "Unknown"}
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              {getDoctorName(nextVisit)}
            </h2>
            <div className="mt-3 grid gap-2 text-xs text-slate-700 sm:grid-cols-2">
              <span className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-2 font-medium">
                <IoCalendarOutline />
                {new Date(nextVisit.appointment_date).toLocaleDateString(
                  "en-US",
                  {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  },
                )}
              </span>
              <span className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-2 font-medium">
                <FaClock size={11} />
                {nextVisit.appointment_time}
              </span>
            </div>
          </section>
        ) : (
          <section className="rounded-3xl border border-dashed border-slate-300 bg-white/85 p-5 text-center shadow-sm backdrop-blur-sm lg:col-span-7 xl:col-span-8">
            <IoCalendarOutline size={30} className="mx-auto text-slate-400" />
            <p className="mt-2 text-sm font-semibold text-slate-800">
              No upcoming appointment yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Pick a time that works for you in just a few taps.
            </p>
            <Link
              href="/patient/appointment"
              className="mt-4 inline-flex items-center gap-1 rounded-full bg-[#045458] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0a6b70]"
            >
              Book now
              <IoChevronForwardOutline />
            </Link>
          </section>
        )}

        <section className="rounded-3xl border border-white/75 bg-white/90 p-2 shadow-[0_20px_50px_-36px_rgba(15,23,42,0.45)] backdrop-blur-sm lg:col-span-12">
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[#eaf2f2] p-1">
            <button
              onClick={() => setActiveTab("appointments")}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all ${
                activeTab === "appointments"
                  ? "bg-white text-[#045458] shadow-sm"
                  : "text-slate-500"
              }`}
            >
              <IoPulseOutline className="text-sm" />
              Schedule
            </button>
            <button
              onClick={() => setActiveTab("records")}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all ${
                activeTab === "records"
                  ? "bg-white text-[#045458] shadow-sm"
                  : "text-slate-500"
              }`}
            >
              <FaFileInvoice className="text-sm" />
              Records
            </button>
          </div>

          <div className="p-2 pt-3 sm:p-3 sm:pt-4">
            {activeTab === "appointments" && (
              <div className="space-y-3">
                {loading ? (
                  <div className="space-y-3">
                    {[1, 2].map((i) => (
                      <div
                        key={i}
                        className="h-24 animate-pulse rounded-2xl bg-slate-100"
                      />
                    ))}
                  </div>
                ) : upcomingAppointments.length > 0 ? (
                  upcomingAppointments.map((apt) => {
                    const aptDate = new Date(apt.appointment_date);
                    const aptStatusMeta = getNextVisitStatusMeta(apt.status);
                    const AptStatusIcon = aptStatusMeta.icon;

                    return (
                      <Link
                        key={apt.appointment_id}
                        href="/patient/appointment"
                        className="block rounded-2xl border border-slate-200/90 bg-white p-3 transition-all hover:bg-slate-50"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {getDoctorName(apt)}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {aptDate.toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                                weekday: "short",
                              })}
                              {" · "}
                              {apt.appointment_time}
                            </p>
                          </div>
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${aptStatusMeta.classes}`}
                          >
                            <AptStatusIcon />
                            {aptStatusMeta.label}
                          </span>
                        </div>
                      </Link>
                    );
                  })
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center">
                    <IoCalendarOutline
                      size={28}
                      className="mx-auto text-slate-400"
                    />
                    <p className="mt-2 text-sm font-semibold text-slate-700">
                      No upcoming appointments
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Tap below to book your next visit.
                    </p>
                    <Link
                      href="/patient/appointment"
                      className="mt-4 inline-flex items-center gap-1 rounded-full bg-[#045458] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0a6b70]"
                    >
                      Book appointment
                      <IoChevronForwardOutline />
                    </Link>
                  </div>
                )}
              </div>
            )}

            {activeTab === "records" && (
              <div className="space-y-3">
                {loading ? (
                  <div className="space-y-3">
                    {[1, 2].map((i) => (
                      <div
                        key={i}
                        className="h-20 animate-pulse rounded-2xl bg-slate-100"
                      />
                    ))}
                  </div>
                ) : completedCount > 0 ? (
                  <Link
                    href="/patient/records/treatment-records"
                    className="block rounded-2xl border border-[#ffe29a] bg-gradient-to-r from-[#fff8df] to-[#fff1c2] p-4 transition-all hover:shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ffefae] text-[#8a6a00]">
                          <IoDocumentTextOutline size={20} />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {completedCount}{" "}
                            {completedCount === 1 ? "record" : "records"}
                          </p>
                          <p className="text-xs text-slate-500">
                            From your completed visits
                          </p>
                        </div>
                      </div>
                      <IoChevronForwardOutline className="text-[#8a6a00]" />
                    </div>
                  </Link>
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center">
                    <IoDocumentTextOutline
                      size={28}
                      className="mx-auto text-slate-400"
                    />
                    <p className="mt-2 text-sm font-semibold text-slate-700">
                      No records yet
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Records will appear after your first treatment.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </MobilePageShell>
  );
}
