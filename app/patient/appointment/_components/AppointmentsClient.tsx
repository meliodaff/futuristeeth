"use client";

import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { useSearchParams } from "next/navigation";
import { supabase } from "../../../../lib/supabase/client";
import {
  createPatientAppointment,
  deletePatientAppointment,
  checkPatientMedicalHistory,
} from "@/app/actions/appointments";
import {
  invalidatePatientHomeCache,
  optimisticallyUpdatePatientHomeAppointmentStatus,
} from "@/app/patient/home/_components/PatientDashboard";
import {
  AppointmentStatus,
  PatientAppointmentView,
  BookAppointmentForm,
  toViewAppointment,
  getStatusStyle,
} from "../types";
import BookAppointmentModal from "./BookAppointmentModal";
import MobilePageShell from "../../records/_components/MobilePageShell";
import LogoPageTransition from "../../records/_components/LogoPageTransition";

import {
  IoCalendarOutline,
  IoCheckmarkCircleOutline,
  IoSparklesOutline,
  IoTimeOutline,
  IoDocumentTextOutline,
  IoCloseOutline,
  IoAddOutline,
  IoWarningOutline,
  IoPersonCircleOutline,
} from "react-icons/io5";

interface Props {
  patientId: string;
}

const COMPLETED_PAGE_SIZE = 6;
const MOBILE_RECENT_ACTIVITY_PAGE_SIZE = 2;
const DESKTOP_RECENT_ACTIVITY_PAGE_SIZE = 4;
const BOOKING_TRANSITION_FADE_MS = 420;
const APPOINTMENTS_POST_SETUP_TRANSITION_KEY =
  "futuristeeth-appointments-post-setup-transition";
const PATIENT_APPOINTMENTS_CACHE_TTL_MS = 60_000;
const PATIENT_APPOINTMENTS_CACHE_INVALIDATED_KEY =
  "patient-appointments-cache-invalidated";

let patientAppointmentsCache: Record<
  string,
  {
    data: PatientAppointmentView[];
    fetchedAt: number;
  }
> = {};

let patientAppointmentsInFlight: Record<
  string,
  Promise<PatientAppointmentView[]>
> = {};

const mergePatientAppointmentsCache = (
  patientId: string,
  appointments: PatientAppointmentView[],
) => {
  patientAppointmentsCache[patientId] = {
    data: appointments,
    fetchedAt: Date.now(),
  };
};

const isPatientAppointmentsCacheInvalidatedAfter = (fetchedAt: number) => {
  if (typeof window === "undefined") {
    return false;
  }

  const raw = localStorage.getItem(PATIENT_APPOINTMENTS_CACHE_INVALIDATED_KEY);
  const ts = raw ? Number(raw) : 0;
  return Number.isFinite(ts) && ts > fetchedAt;
};

const invalidatePatientAppointmentsCache = (patientId?: string) => {
  if (patientId) {
    delete patientAppointmentsCache[patientId];
    delete patientAppointmentsInFlight[patientId];
  } else {
    patientAppointmentsCache = {};
    patientAppointmentsInFlight = {};
  }

  if (typeof window !== "undefined") {
    localStorage.setItem(
      PATIENT_APPOINTMENTS_CACHE_INVALIDATED_KEY,
      Date.now().toString(),
    );
  }
};

const patchPatientAppointmentsStatus = (
  appointments: PatientAppointmentView[],
  appointmentId: string,
  newStatus: AppointmentStatus,
) => {
  return appointments.map((appointment) =>
    appointment.appointment_id === appointmentId
      ? {
          ...appointment,
          status: newStatus,
          statusLabel: formatAppointmentStatusLabel(
            newStatus,
            appointment.statusLabel,
          ),
        }
      : appointment,
  );
};

const formatAppointmentStatusLabel = (status: string, statusLabel: string) => {
  const normalizedStatus = String(status || "")
    .trim()
    .toLowerCase();
  const normalizedLabel = String(statusLabel || "")
    .trim()
    .toLowerCase();

  if (
    normalizedStatus === "re_scheduled" ||
    normalizedStatus === "rescheduled" ||
    normalizedLabel.includes("re sched") ||
    normalizedLabel.includes("resched") ||
    normalizedLabel.includes("scheduly")
  ) {
    return "Rescheduled";
  }

  if (statusLabel?.trim()) {
    return statusLabel;
  }

  return String(status || "")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const toTitleCase = (value: string) =>
  value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const withRoleSuffix = (name: string, role: string) => {
  const normalizedName = String(name || "").trim();
  const normalizedRole = String(role || "").trim();
  if (!normalizedRole) return normalizedName || "User";
  if (!normalizedName) return toTitleCase(normalizedRole);
  return `${normalizedName} (${toTitleCase(normalizedRole)})`;
};

const resolveStatusKey = (status: string, statusLabel?: string) => {
  const normalizedStatus = String(status || "")
    .trim()
    .toLowerCase();
  const normalizedLabel = String(statusLabel || "")
    .trim()
    .toLowerCase();

  if (
    normalizedStatus === "rescheduled" ||
    normalizedStatus === "re_scheduled" ||
    normalizedLabel.includes("re sched") ||
    normalizedLabel.includes("resched")
  ) {
    return "re_scheduled";
  }

  return normalizedStatus;
};

const getStatusBadgeClasses = (status: string, statusLabel?: string) => {
  const style = getStatusStyle(resolveStatusKey(status, statusLabel));
  return `${style.bg} ${style.text} ${style.ring}`;
};

const getRecentActivityStatusClasses = (
  status: string,
  statusLabel: string,
) => {
  return getStatusBadgeClasses(status, statusLabel);
};

type NamedUserRow = {
  user_id: string | null;
  first_name: string | null;
  last_name: string | null;
};

type PatientUserRow = NamedUserRow & {
  patient_id: string | null;
};

type RoleUserRow = {
  user_id: string | null;
  role: string | null;
};

async function fetchPatientAppointments(
  patientId: string,
): Promise<PatientAppointmentView[]> {
  const { data, error } = await supabase
    .from("appointments")
    .select(
      `
      display_id,
      appointment_id,
      patient_id,
      doctor_id,
      appointment_date,
      appointment_time,
      duration_minutes,
      type,
      status,
      reason,
      cancelled_by,
      cancelled_at,
      cancellation_reason,
      rescheduled_by,
      rescheduled_at,
      reschedule_reason,
      doctors (
        first_name,
        last_name
      )
    `,
    )
    .eq("patient_id", patientId)
    .order("appointment_date", { ascending: false });

  if (error) {
    throw new Error(
      error.message || "Failed to load appointments. Please try again.",
    );
  }

  const viewAppointments = (data ?? []).map(toViewAppointment);

  const actorIds = Array.from(
    new Set(
      viewAppointments
        .flatMap((apt) => [apt.cancelledByUserId, apt.rescheduledByUserId])
        .filter((id): id is string => Boolean(id)),
    ),
  );

  if (actorIds.length > 0) {
    const [doctorsByUser, receptionistsByUser, patientsByUser, usersById] =
      await Promise.all([
        supabase
          .from("doctors")
          .select("user_id, first_name, last_name")
          .in("user_id", actorIds)
          .then((res) => res.data || []),
        supabase
          .from("receptionists")
          .select("user_id, first_name, last_name")
          .in("user_id", actorIds)
          .then((res) => res.data || []),
        supabase
          .from("patients")
          .select("user_id, patient_id, first_name, last_name")
          .in("user_id", actorIds)
          .then((res) => res.data || []),
        supabase
          .from("users")
          .select("user_id, role")
          .in("user_id", actorIds)
          .then((res) => res.data || []),
      ]);

    const doctorByUserId = new Map(
      (doctorsByUser as NamedUserRow[]).map((d) => [String(d.user_id), d]),
    );
    const receptionistByUserId = new Map(
      (receptionistsByUser as NamedUserRow[]).map((r) => [
        String(r.user_id),
        r,
      ]),
    );
    const patientByUserId = new Map(
      (patientsByUser as PatientUserRow[]).map((p) => [String(p.user_id), p]),
    );
    const userRoleByUserId = new Map(
      (usersById as RoleUserRow[]).map((u) => [
        String(u.user_id),
        String(u.role || ""),
      ]),
    );

    const resolveActorLabel = (actorId?: string | null) => {
      const normalizedActorId = String(actorId || "").trim();
      if (!normalizedActorId) return null;

      if (doctorByUserId.has(normalizedActorId)) {
        const doctor = doctorByUserId.get(normalizedActorId);
        if (!doctor) return "Doctor";
        const doctorName =
          `${doctor.first_name || ""} ${doctor.last_name || ""}`.trim() ||
          "Doctor";
        return withRoleSuffix(doctorName, "doctor");
      }

      if (receptionistByUserId.has(normalizedActorId)) {
        const receptionist = receptionistByUserId.get(normalizedActorId);
        if (!receptionist) return "Receptionist";
        const receptionistName =
          `${receptionist.first_name || ""} ${receptionist.last_name || ""}`.trim() ||
          "Receptionist";
        return withRoleSuffix(receptionistName, "receptionist");
      }

      if (patientByUserId.has(normalizedActorId)) {
        const patient = patientByUserId.get(normalizedActorId);
        if (!patient) return "Patient";
        if (String(patient.patient_id || "") === String(patientId)) {
          return "You (Patient)";
        }
        const patientName =
          `${patient.first_name || ""} ${patient.last_name || ""}`.trim() ||
          "Patient";
        return withRoleSuffix(patientName, "patient");
      }

      const fallbackRole = userRoleByUserId.get(normalizedActorId);
      return fallbackRole ? toTitleCase(fallbackRole) : "User";
    };

    for (const apt of viewAppointments) {
      apt.cancelledByLabel = resolveActorLabel(apt.cancelledByUserId);
      apt.rescheduledByLabel = resolveActorLabel(apt.rescheduledByUserId);
    }
  }

  return viewAppointments;
}

export default function AppointmentsClient({ patientId }: Props) {
  const searchParams = useSearchParams();
  const [appointments, setAppointments] = useState<PatientAppointmentView[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [activeTab, setActiveTab] = useState<"upcoming" | "completed">(
    "upcoming",
  );
  const [completedPage, setCompletedPage] = useState(1);
  const [recentActivityPage, setRecentActivityPage] = useState(1);
  const [recentActivityPageSize, setRecentActivityPageSize] = useState(
    MOBILE_RECENT_ACTIVITY_PAGE_SIZE,
  );
  const [deleting, setDeleting] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] =
    useState<PatientAppointmentView | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelReasonError, setCancelReasonError] = useState<string | null>(
    null,
  );
  const [hasMedicalHistory, setHasMedicalHistory] = useState(true);
  const [medicalHistoryLoading, setMedicalHistoryLoading] = useState(true);
  const [isBookingTransitionVisible, setIsBookingTransitionVisible] =
    useState(false);
  const [isBookingTransitionMounted, setIsBookingTransitionMounted] =
    useState(false);
  const [isBookingTransitionActive, setIsBookingTransitionActive] =
    useState(false);

  const tabParam = searchParams.get("tab");
  const hasLoadedAppointmentsRef = useRef(false);

  useEffect(() => {
    if (tabParam === "completed") {
      setActiveTab("completed");
      return;
    }

    setActiveTab("upcoming");
  }, [tabParam]);

  const applyAppointments = useCallback(
    (nextAppointments: PatientAppointmentView[]) => {
      hasLoadedAppointmentsRef.current = true;
      setAppointments(nextAppointments);
    },
    [],
  );

  const checkMedicalHistory = async () => {
    setMedicalHistoryLoading(true);
    try {
      const result = await checkPatientMedicalHistory(patientId);
      setHasMedicalHistory(result.hasHistory);
    } catch {
      // Fail open to avoid blocking page interactions on transient checks.
      setHasMedicalHistory(true);
    } finally {
      setMedicalHistoryLoading(false);
    }
  };

  const openBookingModal = () => {
    if (medicalHistoryLoading) {
      return;
    }

    if (!hasMedicalHistory) {
      return;
    }

    setSaveError(null);
    setSaveSuccess(false);
    setIsModalOpen(true);
  };

  const loadAppointments = useCallback(
    async ({ forceRefresh = false } = {}) => {
      const cacheEntry = patientAppointmentsCache[patientId];
      const nowTs = Date.now();
      const hasFreshCache =
        !forceRefresh &&
        cacheEntry &&
        nowTs - cacheEntry.fetchedAt < PATIENT_APPOINTMENTS_CACHE_TTL_MS &&
        !isPatientAppointmentsCacheInvalidatedAfter(cacheEntry.fetchedAt);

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
        if (!patientAppointmentsInFlight[patientId]) {
          patientAppointmentsInFlight[patientId] =
            fetchPatientAppointments(patientId);
        }

        const freshAppointments = await patientAppointmentsInFlight[patientId];
        mergePatientAppointmentsCache(patientId, freshAppointments);
        applyAppointments(freshAppointments);
        setLoadError(null);
      } catch (err) {
        const errorMessage =
          err instanceof Error
            ? err.message
            : "An unexpected error occurred while loading appointments.";
        console.error("Exception loading appointments:", err);
        setLoadError(errorMessage);
      } finally {
        delete patientAppointmentsInFlight[patientId];
        if (shouldShowLoading) {
          setLoading(false);
        }
      }
    },
    [applyAppointments, patientId],
  );

  // Load appointments
  useEffect(() => {
    const existing = patientAppointmentsCache[patientId];
    if (existing) {
      applyAppointments(existing.data);
      setLoading(false);
    }

    void loadAppointments();
    checkMedicalHistory();
  }, [applyAppointments, loadAppointments, patientId]);

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key !== PATIENT_APPOINTMENTS_CACHE_INVALIDATED_KEY) {
        return;
      }

      delete patientAppointmentsCache[patientId];
      delete patientAppointmentsInFlight[patientId];
      void loadAppointments({ forceRefresh: true });
    };

    window.addEventListener("storage", handleStorageChange);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [loadAppointments, patientId]);

  const handleBookAppointment = async (form: BookAppointmentForm) => {
    flushSync(() => {
      setIsBookingTransitionVisible(true);
    });
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(false);

    // Re-check before submit to avoid stale UI state.
    const latestMedicalHistoryCheck =
      await checkPatientMedicalHistory(patientId);
    const bookingAllowed = latestMedicalHistoryCheck.hasHistory;
    setHasMedicalHistory(bookingAllowed);

    if (!bookingAllowed) {
      setSaveError(
        "Please complete your medical history first before booking an appointment.",
      );
      setIsBookingTransitionVisible(false);
      setSaving(false);
      return;
    }

    try {
      const result = await createPatientAppointment({
        patient_id: patientId,
        doctor_id: form.doctor_id,
        appointment_date: form.appointment_date,
        appointment_time: form.appointment_time,
        duration_minutes: form.duration_minutes,
        type: form.type,
        reason: form.reason || null,
      });

      if (result.error) {
        setSaveError(result.error);
        setIsBookingTransitionVisible(false);
      } else {
        invalidatePatientAppointmentsCache(patientId);
        invalidatePatientHomeCache(patientId);
        setSaveSuccess(false);
        setIsModalOpen(false);
        await loadAppointments({ forceRefresh: true });

        // Ensure refreshed content has painted behind the transition first.
        await new Promise<void>((resolve) => {
          window.requestAnimationFrame(() => {
            window.requestAnimationFrame(() => resolve());
          });
        });

        await new Promise<void>((resolve) => {
          window.setTimeout(() => resolve(), 2000);
        });
        setIsBookingTransitionVisible(false);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to book appointment";
      setSaveError(message);
      setIsBookingTransitionVisible(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAppointment = async (
    appointmentId: string,
    cancellationReason: string,
  ) => {
    const normalizedReason = String(cancellationReason || "").trim();
    if (!normalizedReason) {
      setCancelReasonError("Please provide a cancellation reason.");
      return;
    }

    setDeleting(appointmentId);
    try {
      const result = await deletePatientAppointment(
        appointmentId,
        patientId,
        normalizedReason,
      );

      if (result.error) {
      } else {
        setAppointments((previous) => {
          const nextAppointments = patchPatientAppointmentsStatus(
            previous,
            appointmentId,
            "cancelled",
          );
          mergePatientAppointmentsCache(patientId, nextAppointments);
          return nextAppointments;
        });
        optimisticallyUpdatePatientHomeAppointmentStatus(
          patientId,
          appointmentId,
          "cancelled",
        );
        invalidatePatientHomeCache(patientId);
        localStorage.setItem(
          PATIENT_APPOINTMENTS_CACHE_INVALIDATED_KEY,
          Date.now().toString(),
        );
        setCancelTarget(null);
        setCancelReason("");
        setCancelReasonError(null);
        void loadAppointments({ forceRefresh: true });
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to cancel appointment";
    } finally {
      setDeleting(null);
    }
  };

  const openCancelModal = (appointment: PatientAppointmentView) => {
    setCancelTarget(appointment);
    setCancelReason("");
    setCancelReasonError(null);
  };

  const closeCancelModal = () => {
    if (deleting) return;
    setCancelTarget(null);
    setCancelReason("");
    setCancelReasonError(null);
  };

  // Hydration-safe: move date/time rendering to state after mount
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const date = new Date();
    setNow(date);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    if (isBookingTransitionVisible) {
      setIsBookingTransitionMounted(true);
      const frameId = window.requestAnimationFrame(() => {
        setIsBookingTransitionActive(true);
      });

      return () => {
        window.cancelAnimationFrame(frameId);
      };
    }

    setIsBookingTransitionActive(false);
    const timer = window.setTimeout(() => {
      setIsBookingTransitionMounted(false);
    }, BOOKING_TRANSITION_FADE_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [isBookingTransitionVisible]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    document.body.classList.toggle(
      "patient-booking-transition-active",
      isBookingTransitionMounted,
    );

    return () => {
      document.body.classList.remove("patient-booking-transition-active");
    };
  }, [isBookingTransitionMounted]);

  // Calculate stats using full date-time so same-day past appointments are not treated as upcoming.
  const toAppointmentDateTime = (date: string, time: string) => {
    const normalizedTime =
      (time || "00:00:00").length === 5 ? `${time}:00` : time || "00:00:00";
    return new Date(`${date}T${normalizedTime}`);
  };

  const normalizeStatus = (status: string) =>
    String(status || "").trim().toLowerCase();

  const isUpcomingStatus = (status: string) =>
    !["cancelled", "no_show", "completed"].includes(normalizeStatus(status));

  const isNextVisitEligibleStatus = (status: string) =>
    ["confirmed", "re_scheduled", "rescheduled"].includes(
      normalizeStatus(status),
    );

  // Only compute time-based values after mount (when now is set)
  const upcomingAppts = now
    ? appointments
        .filter((apt) => {
          const aptDateTime = toAppointmentDateTime(
            apt.appointment_date,
            apt.appointment_time,
          );
          return (
            aptDateTime.getTime() >= now.getTime() &&
            isUpcomingStatus(apt.status)
          );
        })
        .sort(
          (a, b) =>
            toAppointmentDateTime(
              a.appointment_date,
              a.appointment_time,
            ).getTime() -
            toAppointmentDateTime(
              b.appointment_date,
              b.appointment_time,
            ).getTime(),
        )
    : [];

  const upcomingPendingAppts = upcomingAppts.filter(
    (apt) => normalizeStatus(apt.status) === "pending",
  );
  const upcomingConfirmedAppts = upcomingAppts.filter((apt) =>
    isNextVisitEligibleStatus(apt.status),
  );

  const completedAppts = appointments.filter(
    (apt) => apt.status === "completed",
  );

  const totalCompletedPages = Math.max(
    1,
    Math.ceil(completedAppts.length / COMPLETED_PAGE_SIZE),
  );
  const safeCompletedPage = Math.min(completedPage, totalCompletedPages);
  const completedStartIndex = (safeCompletedPage - 1) * COMPLETED_PAGE_SIZE;
  const paginatedCompletedAppts = completedAppts.slice(
    completedStartIndex,
    completedStartIndex + COMPLETED_PAGE_SIZE,
  );

  useEffect(() => {
    if (completedPage > totalCompletedPages) {
      setCompletedPage(totalCompletedPages);
    }
  }, [completedPage, totalCompletedPages]);

  useEffect(() => {
    const updateRecentActivityPageSize = () => {
      if (window.innerWidth >= 1024) {
        setRecentActivityPageSize(DESKTOP_RECENT_ACTIVITY_PAGE_SIZE);
      } else {
        setRecentActivityPageSize(MOBILE_RECENT_ACTIVITY_PAGE_SIZE);
      }
    };

    updateRecentActivityPageSize();
    window.addEventListener("resize", updateRecentActivityPageSize);
    return () =>
      window.removeEventListener("resize", updateRecentActivityPageSize);
  }, []);

  const pendingAppts = appointments.filter((apt) => apt.status === "pending");
  const cancelledAppts = appointments.filter((apt) =>
    ["cancelled", "no_show"].includes(apt.status),
  );

  const recentActivities = useMemo(() => {
    return appointments
      .filter((a) =>
        ["completed", "cancelled", "no_show", "re_scheduled"].includes(
          a.status,
        ),
      )
      .sort(
        (a, b) =>
          new Date(`${b.appointment_date}T${b.appointment_time}`).getTime() -
          new Date(`${a.appointment_date}T${a.appointment_time}`).getTime(),
      );
  }, [appointments]);

  const nextVisit = now
    ? [...upcomingConfirmedAppts].sort(
        (a, b) =>
          toAppointmentDateTime(
            a.appointment_date,
            a.appointment_time,
          ).getTime() -
          toAppointmentDateTime(
            b.appointment_date,
            b.appointment_time,
          ).getTime(),
      )[0]
    : undefined;

  const nextPendingRequest = now
    ? [...upcomingPendingAppts].sort(
        (a, b) =>
          toAppointmentDateTime(
            a.appointment_date,
            a.appointment_time,
          ).getTime() -
          toAppointmentDateTime(
            b.appointment_date,
            b.appointment_time,
          ).getTime(),
      )[0]
    : undefined;

  const recentActivitiesExcludingTopCard = useMemo(() => {
    if (!nextVisit?.appointment_id) {
      return recentActivities;
    }

    return recentActivities.filter(
      (activity) => activity.appointment_id !== nextVisit.appointment_id,
    );
  }, [recentActivities, nextVisit?.appointment_id]);

  const totalRecentActivityPages = Math.max(
    1,
    Math.ceil(recentActivitiesExcludingTopCard.length / recentActivityPageSize),
  );
  const safeRecentActivityPage = Math.min(
    recentActivityPage,
    totalRecentActivityPages,
  );
  const recentActivityStartIndex =
    (safeRecentActivityPage - 1) * recentActivityPageSize;
  const paginatedRecentActivities = recentActivitiesExcludingTopCard.slice(
    recentActivityStartIndex,
    recentActivityStartIndex + recentActivityPageSize,
  );

  useEffect(() => {
    if (recentActivityPage > totalRecentActivityPages) {
      setRecentActivityPage(totalRecentActivityPages);
    }
  }, [recentActivityPage, totalRecentActivityPages]);

  const [nextVisitDateLabel, setNextVisitDateLabel] = useState<string | null>(
    null,
  );
  useEffect(() => {
    if (nextVisit) {
      setNextVisitDateLabel(
        new Date(nextVisit.appointment_date).toLocaleDateString("en-PH", {
          weekday: "short",
          month: "short",
          day: "numeric",
        }),
      );
    } else {
      setNextVisitDateLabel(null);
    }
  }, [nextVisit]);

  const nextPendingRequestDateLabel = useMemo(() => {
    if (!nextPendingRequest) return null;

    return new Date(nextPendingRequest.appointment_date).toLocaleDateString(
      "en-PH",
      {
        weekday: "short",
        month: "short",
        day: "numeric",
      },
    );
  }, [nextPendingRequest]);

  const filteredAppointments =
    activeTab === "upcoming" ? upcomingAppts : paginatedCompletedAppts;

  const showCancellationDetails = (status: string) => {
    const normalizedStatus = String(status || "")
      .trim()
      .toLowerCase();
    return normalizedStatus === "cancelled" || normalizedStatus === "no_show";
  };

  const showRescheduleDetails = (status: string) => {
    const normalizedStatus = String(status || "")
      .trim()
      .toLowerCase();
    return (
      normalizedStatus === "re_scheduled" || normalizedStatus === "rescheduled"
    );
  };

  return (
    <MobilePageShell
      id="patient-appointments-page-shell"
      className="relative min-h-screen overflow-x-hidden bg-[linear-gradient(160deg,#fffdf3_0%,#f8fbfb_35%,#edf5f5_100%)] p-4 font-['Sora',_'Nunito_Sans',_sans-serif] sm:p-6 lg:p-8"
    >
      <div className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-[#ffcd08]/25 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 top-24 h-56 w-56 rounded-full bg-[#045458]/20 blur-3xl" />

      <div className="relative mx-auto max-w-5xl space-y-6 sm:space-y-8">
        {/* Page Header */}
        <div className="mb-6 flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            {/* <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#045458]/70">
              Patient Appointments
            </p> */}
            <h1 className="text-2xl font-black tracking-tight text-[#045458]/70 sm:text-3xl">
              Appointments
            </h1>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm md:text-base">
              {now && nextVisit
                ? `Your next visit is on ${nextVisitDateLabel} at ${nextVisit.appointment_time}.`
                : now && nextPendingRequest
                  ? `Your request for ${nextPendingRequestDateLabel} at ${nextPendingRequest.appointment_time} is still pending approval.`
                  : "Manage your dental appointments."}
            </p>
          </div>
          <button
            onClick={openBookingModal}
            disabled={!hasMedicalHistory || medicalHistoryLoading}
            className="hidden sm:flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#045458] to-[#0a6b70] px-4 py-2.5 text-xs font-bold tracking-wide text-white shadow-md transition-all hover:scale-105 hover:shadow-lg disabled:pointer-events-none disabled:opacity-50"
          >
            <IoAddOutline className="text-sm" />
            <span>Book Appointment</span>
          </button>
        </div>

        {medicalHistoryLoading && (
          <div className="flex animate-pulse items-center gap-3 rounded-2xl border border-[#c8dbdd]/80 bg-white/90 p-4 shadow-sm">
            <div className="h-5 w-5 rounded-full bg-slate-200" />
            <div className="h-4 w-48 rounded bg-slate-200" />
          </div>
        )}

        {!medicalHistoryLoading && !hasMedicalHistory && (
          <div className="rounded-2xl border-l-4 border-amber-400 bg-gradient-to-r from-amber-50 to-white p-4 shadow-sm sm:p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600">
                <IoWarningOutline className="text-lg" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-amber-900">
                  Complete Medical History Before Booking
                </h3>
                <p className="mt-1 text-xs text-amber-700 sm:text-sm">
                  To keep your care safe and personalized, please complete your
                  medical history first. You can book your appointment right
                  away after that.
                </p>
                <Link
                  href="/patient/records/medical-history"
                  className="mt-2 inline-flex text-xs font-semibold text-amber-800 underline underline-offset-2 hover:text-amber-900 sm:text-sm"
                >
                  Complete Medical History
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3 sm:gap-4 md:gap-5">
          <div className="rounded-3xl border border-[#c8dbdd]/60 bg-white/80 p-4 shadow-[0_8px_30px_-20px_rgba(4,84,88,0.2)] backdrop-blur-md sm:p-5">
            <div className="mb-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 sm:text-xs">
                All Visits
              </p>
            </div>
            <p className="text-2xl font-black text-slate-800 sm:text-3xl">
              {appointments.length}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">Lifetime records</p>
          </div>

          <div className="rounded-3xl border border-[#c8dbdd]/60 bg-white/80 p-4 shadow-[0_8px_30px_-20px_rgba(4,84,88,0.2)] backdrop-blur-md sm:p-5">
            <div className="mb-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 sm:text-xs">
                Upcoming
              </p>
            </div>
            <p className="text-2xl font-black text-[#045458] sm:text-3xl">
              {upcomingAppts.length}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {pendingAppts.length} waiting approval
            </p>
          </div>

          <div className="rounded-3xl border border-[#c8dbdd]/60 bg-white/80 p-4 shadow-[0_8px_30px_-20px_rgba(4,84,88,0.2)] backdrop-blur-md sm:p-5">
            <div className="mb-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 sm:text-xs">
                Completed
              </p>
            </div>
            <p className="text-2xl font-black text-emerald-600 sm:text-3xl">
              {completedAppts.length}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {cancelledAppts.length} cancelled or missed
            </p>
          </div>
        </div>

        {!loading && (
          <div className="rounded-3xl border border-[#c8dbdd]/70 bg-white/85 p-4 shadow-[0_18px_40px_-35px_rgba(4,84,88,0.45)] backdrop-blur sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#045458]/70">
                  Next Visit
                </p>
                {nextVisit ? (
                  <>
                    <h3 className="mt-1 text-base font-black text-slate-800 sm:text-lg">
                      {nextVisit.typeLabel} with {nextVisit.doctor}
                    </h3>
                    <p className="text-xs text-slate-600 sm:text-sm">
                      {nextVisitDateLabel} at {nextVisit.appointment_time} •{" "}
                      {nextVisit.duration}
                    </p>
                  </>
                ) : nextPendingRequest ? (
                  <>
                    <h3 className="mt-1 text-base font-black text-slate-800 sm:text-lg">
                      No confirmed visit yet
                    </h3>
                    <p className="text-xs text-slate-600 sm:text-sm">
                      Your {nextPendingRequest.typeLabel.toLowerCase()} request
                      on {nextPendingRequestDateLabel} at{" "}
                      {nextPendingRequest.appointment_time} is waiting for
                      approval.
                    </p>
                  </>
                ) : (
                  <>
                    <h3 className="mt-1 text-base font-black text-slate-800 sm:text-lg">
                      No upcoming visits yet
                    </h3>
                    <p className="text-xs text-slate-600 sm:text-sm">
                      Book your next checkup to stay on track with your dental
                      care plan.
                    </p>
                  </>
                )}
              </div>
              {nextVisit ? (
                <span
                  className={`inline-flex w-fit items-center rounded-full px-3 py-1 text-[11px] font-bold ring-1 ${getStatusBadgeClasses(
                    String(nextVisit.status),
                    nextVisit.statusLabel,
                  )}`}
                >
                  {formatAppointmentStatusLabel(
                    String(nextVisit.status),
                    nextVisit.statusLabel,
                  )}
                </span>
              ) : nextPendingRequest ? (
                <span
                  className={`inline-flex w-fit items-center rounded-full px-3 py-1 text-[11px] font-bold ring-1 ${getStatusBadgeClasses(
                    String(nextPendingRequest.status),
                    nextPendingRequest.statusLabel,
                  )}`}
                >
                  Pending Approval
                </span>
              ) : (
                <button
                  onClick={openBookingModal}
                  disabled={!hasMedicalHistory || medicalHistoryLoading}
                  className="inline-flex w-fit items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#045458] ring-1 ring-[#c8dbdd] transition hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-50"
                >
                  <IoAddOutline className="text-sm" />
                  Book now
                </button>
              )}
            </div>
          </div>
        )}

        {loadError && (
          <div className="rounded-2xl border-l-4 border-rose-400 bg-rose-50 p-4 shadow-sm sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-100 text-rose-600">
                    <IoWarningOutline className="text-lg" />
                  </div>
                  <h3 className="text-sm font-bold text-rose-900 sm:text-base">
                    Failed to Load Appointments
                  </h3>
                </div>
                <p className="text-xs text-rose-700 sm:text-sm mb-3">
                  {loadError}
                </p>
              </div>
              <button
                onClick={() => void loadAppointments()}
                className="flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-6 py-2.5 text-xs font-bold tracking-wide text-white transition-all hover:bg-rose-700"
              >
                🔄 Retry
              </button>
            </div>
          </div>
        )}

        {/* First Visit Callout */}
        {appointments.length === 0 && !loading && (
          <div className="rounded-3xl border-2 border-dashed border-[#c8dbdd] bg-white/70 p-8 text-center flex flex-col items-center justify-center mb-6">
            <IoCalendarOutline size={40} className="text-[#045458] mb-3" />
            <h2 className="text-lg font-black text-slate-800 mb-2">
              No appointments yet?
            </h2>
            <p className="text-sm text-slate-600 mb-4">
              Book your first dental visit to get started on your care journey.
            </p>
            <button
              onClick={openBookingModal}
              disabled={!hasMedicalHistory || medicalHistoryLoading}
              title={
                !medicalHistoryLoading && !hasMedicalHistory
                  ? "Please complete your medical history first to book an appointment."
                  : undefined
              }
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#045458] to-[#0a6b70] px-5 py-2.5 text-sm font-bold text-white shadow-md transition-all hover:scale-105 hover:shadow-lg disabled:pointer-events-none disabled:opacity-50"
            >
              <IoAddOutline /> Book Your First Appointment
            </button>
            {!medicalHistoryLoading && !hasMedicalHistory && (
              <p className="mt-3 text-xs text-amber-700">
                Please complete your medical history first before booking.
              </p>
            )}
          </div>
        )}

        {/* Tab Panel */}
        <div className="rounded-3xl border border-[#c8dbdd]/70 bg-white/85 shadow-[0_18px_40px_-35px_rgba(4,84,88,0.5)] backdrop-blur overflow-hidden">
          {/* Tab Navigation */}
          <div className="flex border-b border-[#c8dbdd]/60 px-2 pt-2">
            <button
              onClick={() => setActiveTab("upcoming")}
              className={`relative flex flex-1 items-center justify-center gap-2 px-3 py-3 text-xs sm:text-sm font-bold transition-all ${
                activeTab === "upcoming"
                  ? "text-[#045458]"
                  : "text-slate-400 hover:text-slate-600 hover:bg-slate-50/50 rounded-t-xl"
              }`}
            >
              <IoSparklesOutline />
              <span className="hidden sm:inline">Upcoming</span>
              <span className="sm:hidden">{upcomingAppts.length}</span>
              {activeTab === "upcoming" && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#045458] rounded-t-full shadow-[0_-2px_10px_rgba(4,84,88,0.8)]" />
              )}
            </button>
            <button
              onClick={() => {
                setActiveTab("completed");
                setCompletedPage(1);
              }}
              className={`relative flex flex-1 items-center justify-center gap-2 px-3 py-3 text-xs sm:text-sm font-bold transition-all ${
                activeTab === "completed"
                  ? "text-[#045458]"
                  : "text-slate-400 hover:text-slate-600 hover:bg-slate-50/50 rounded-t-xl"
              }`}
            >
              <IoCheckmarkCircleOutline />
              <span className="hidden sm:inline">Completed</span>
              <span className="sm:hidden">{completedAppts.length}</span>
              {activeTab === "completed" && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#045458] rounded-t-full shadow-[0_-2px_10px_rgba(4,84,88,0.8)]" />
              )}
            </button>
          </div>

          {/* Tab Content */}
          <div className="p-4 sm:p-5">
            {loading ? (
              <div className="grid gap-3 sm:gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="rounded-[1.25rem] border border-[#c8dbdd]/80 bg-white/70 p-4 sm:p-5 shadow-sm backdrop-blur-sm animate-pulse flex flex-col gap-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-slate-200" />
                        <div>
                          <div className="h-3 w-20 bg-slate-200 rounded mb-1" />
                          <div className="h-4 w-28 bg-slate-200 rounded" />
                        </div>
                      </div>
                      <div className="h-5 w-16 bg-slate-200 rounded-full" />
                    </div>
                    <div className="grid grid-cols-2 gap-2 bg-slate-50/50 rounded-xl p-2.5 ring-1 ring-slate-100">
                      <div>
                        <div className="h-3 w-10 bg-slate-200 rounded mb-1" />
                        <div className="h-4 w-16 bg-slate-200 rounded" />
                      </div>
                      <div>
                        <div className="h-3 w-10 bg-slate-200 rounded mb-1" />
                        <div className="h-4 w-12 bg-slate-200 rounded" />
                      </div>
                    </div>
                    <div className="h-4 w-32 bg-slate-200 rounded mt-2" />
                    <div className="h-9 w-full bg-slate-200 rounded-xl mt-auto" />
                  </div>
                ))}
              </div>
            ) : filteredAppointments.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-[#c8dbdd] bg-white/50 p-8 sm:p-12 text-center flex flex-col items-center justify-center min-h-[250px]">
                <div className="w-16 h-16 rounded-full bg-[#f3f8f8] flex items-center justify-center text-[#9ebabc] mb-4">
                  <IoCalendarOutline size={28} />
                </div>
                <h3 className="text-sm font-bold text-slate-700 mb-1">
                  {appointments.length === 0
                    ? "No appointments yet"
                    : `No ${activeTab} appointments`}
                </h3>
                <p className="text-xs text-slate-500 max-w-[250px]">
                  {appointments.length === 0
                    ? "Book your first appointment to see it here."
                    : activeTab === "upcoming"
                      ? "You don't have any upcoming visits scheduled."
                      : "We couldn't find any appointments matching this view."}
                </p>

                {/* Support Link */}
                <div className="mt-8 text-center">
                  <a
                    href="/patient/support"
                    className="inline-block text-xs font-semibold text-[#045458] underline underline-offset-2 hover:text-[#0a6b70]"
                  >
                    Need help? Contact our support team
                  </a>
                </div>

                {activeTab === "upcoming" && (
                  <button
                    onClick={openBookingModal}
                    disabled={!hasMedicalHistory || medicalHistoryLoading}
                    title={
                      !medicalHistoryLoading && !hasMedicalHistory
                        ? "Please complete your medical history first to book an appointment."
                        : undefined
                    }
                    className="mt-4 flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#045458] shadow-sm ring-1 ring-[#c8dbdd] hover:bg-slate-50 transition disabled:pointer-events-none disabled:opacity-50"
                  >
                    <IoAddOutline />
                    <span>Book an Appointment</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid gap-4 sm:gap-5 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
                  {filteredAppointments.map((apt) => {
                    const statusClasses = getStatusBadgeClasses(
                      String(apt.status),
                      apt.statusLabel,
                    );

                    const aptDate = new Date(apt.appointment_date);

                    // Hydration-safe: only compute isToday/isTomorrow after mount
                    let isToday = false;
                    let isTomorrow = false;
                    if (now) {
                      isToday = now.toDateString() === aptDate.toDateString();
                      isTomorrow =
                        new Date(now.getTime() + 86400000).toDateString() ===
                        aptDate.toDateString();
                    }

                    return (
                      <div
                        key={apt.appointment_id}
                        className="group relative flex flex-col rounded-[1.25rem] border border-[#c8dbdd]/80 bg-white/70 p-4 shadow-sm backdrop-blur-sm transition-all hover:-translate-y-1 hover:shadow-[0_12px_30px_-15px_rgba(4,84,88,0.3)] hover:border-[#a0c5c8] sm:p-5"
                      >
                        <div className="mb-3 flex items-start justify-between gap-3">
                          <div className="flex-1 overflow-hidden">
                            <div className="flex items-center gap-1.5 mb-1 text-[10px] sm:text-xs font-bold uppercase tracking-widest text-[#045458]/70">
                              <IoPersonCircleOutline className="text-sm shrink-0" />
                              <span className="truncate">{apt.doctor}</span>
                            </div>
                            <h3 className="text-sm sm:text-base font-black text-slate-900 leading-tight">
                              {apt.typeLabel}
                            </h3>
                          </div>
                          <span
                            className={`text-[10px] font-bold px-2.5 py-1 rounded-full ring-1 ring-inset uppercase tracking-widest shrink-0 shadow-sm ${statusClasses}`}
                          >
                            {formatAppointmentStatusLabel(
                              String(apt.status),
                              apt.statusLabel,
                            )}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 mb-4 bg-slate-50/50 rounded-xl p-2.5 ring-1 ring-slate-100 mt-auto">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 shrink-0 rounded-lg bg-white flex items-center justify-center text-slate-400 shadow-sm ring-1 ring-slate-100">
                              <IoCalendarOutline />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[10px] font-bold uppercase text-slate-400">
                                Date
                              </p>
                              <p className="text-xs font-semibold text-slate-700 truncate">
                                {isToday
                                  ? "Today"
                                  : isTomorrow
                                    ? "Tomorrow"
                                    : aptDate.toLocaleDateString("en-US", {
                                        month: "short",
                                        day: "numeric",
                                      })}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 shrink-0 rounded-lg bg-white flex items-center justify-center text-slate-400 shadow-sm ring-1 ring-slate-100">
                              <IoTimeOutline />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[10px] font-bold uppercase text-slate-400">
                                Time
                              </p>
                              <p className="text-xs font-semibold text-slate-700 truncate">
                                {apt.appointment_time}
                              </p>
                            </div>
                          </div>
                        </div>

                        {apt.reason && (
                          <div className="mb-4">
                            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">
                              <IoDocumentTextOutline className="text-sm shrink-0" />
                              <span>Notes</span>
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed line-clamp-2 p-2.5 bg-white rounded-xl shadow-sm ring-1 ring-slate-100">
                              {apt.reason}
                            </p>
                          </div>
                        )}

                        {showCancellationDetails(apt.status) && (
                          <div className="mb-4 rounded-xl border border-rose-100 bg-rose-50/70 p-2.5">
                            <p className="text-[11px] text-rose-800">
                              <span className="font-semibold">
                                Cancelled by:
                              </span>{" "}
                              {apt.cancelledByLabel || "User"}
                            </p>
                            <p className="mt-1 text-[11px] text-rose-800">
                              <span className="font-semibold">Reason:</span>{" "}
                              {apt.cancellationReason ||
                                "No cancellation reason provided."}
                            </p>
                          </div>
                        )}

                        {showRescheduleDetails(apt.status) && (
                          <div className="mb-4 rounded-xl border border-violet-100 bg-violet-50/70 p-2.5">
                            <p className="text-[11px] text-violet-800">
                              <span className="font-semibold">
                                Rescheduled by:
                              </span>{" "}
                              {apt.rescheduledByLabel || "User"}
                            </p>
                            <p className="mt-1 text-[11px] text-violet-800">
                              <span className="font-semibold">
                                Rescheduled at:
                              </span>{" "}
                              {apt.rescheduledAt
                                ? new Date(apt.rescheduledAt).toLocaleString(
                                    "en-PH",
                                    {
                                      year: "numeric",
                                      month: "short",
                                      day: "numeric",
                                      hour: "numeric",
                                      minute: "2-digit",
                                    },
                                  )
                                : "Not available"}
                            </p>
                            <p className="mt-1 text-[11px] text-violet-800">
                              <span className="font-semibold">Reason:</span>{" "}
                              {apt.rescheduleReason ||
                                "No reschedule reason provided."}
                            </p>
                          </div>
                        )}

                        {["pending", "confirmed", "re_scheduled"].includes(
                          apt.status,
                        ) && (
                          <div className="pt-3 mt-auto border-t border-slate-100/80">
                            <button
                              onClick={() => openCancelModal(apt)}
                              disabled={deleting === apt.appointment_id}
                              className="flex items-center justify-center w-full gap-2 rounded-xl bg-white px-3 py-2 text-xs font-bold text-rose-600 shadow-sm ring-1 ring-rose-200 transition-all hover:bg-rose-50 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              <IoCloseOutline className="text-sm" />
                              <span>
                                {deleting === apt.appointment_id
                                  ? "Cancelling..."
                                  : "Cancel Appointment"}
                              </span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {activeTab === "completed" &&
                  completedAppts.length > COMPLETED_PAGE_SIZE && (
                    <div className="flex flex-col gap-3 rounded-2xl border border-[#c8dbdd]/70 bg-white/80 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between sm:text-sm">
                      <p className="text-slate-600">
                        Page {safeCompletedPage} of {totalCompletedPages}
                      </p>
                      <div className="flex w-full items-center gap-2 sm:w-auto">
                        <button
                          type="button"
                          onClick={() =>
                            setCompletedPage((page) => Math.max(1, page - 1))
                          }
                          disabled={safeCompletedPage === 1}
                          className="flex-1 rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
                        >
                          Previous
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setCompletedPage((page) =>
                              Math.min(totalCompletedPages, page + 1),
                            )
                          }
                          disabled={safeCompletedPage === totalCompletedPages}
                          className="flex-1 rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
              </div>
            )}

            {!loading && appointments.length > 0 && (
              <div className="mt-8 border-t border-[#c8dbdd]/50 pt-6">
                <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">
                  Recent Activity
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  {paginatedRecentActivities.map((a) => (
                    <div
                      key={a.appointment_id}
                      className="rounded-xl border border-slate-100 bg-white p-4 flex flex-col gap-1 shadow-sm"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <IoCalendarOutline className="text-slate-400" />
                        <span className="text-xs font-bold text-slate-700">
                          {a.appointment_date} {a.appointment_time}
                        </span>
                        <span
                          className={`ml-auto text-[11px] font-bold uppercase px-2 py-0.5 rounded-full ring-1 ring-inset ${getRecentActivityStatusClasses(
                            String(a.status),
                            a.statusLabel,
                          )}`}
                        >
                          {formatAppointmentStatusLabel(
                            String(a.status),
                            a.statusLabel,
                          )}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600">
                        {a.typeLabel} with {a.doctor}
                      </div>
                      {a.reason && (
                        <div className="text-xs text-slate-400 italic">
                          “{a.reason}”
                        </div>
                      )}
                      {showCancellationDetails(a.status) && (
                        <div className="mt-1 space-y-1 rounded-lg border border-rose-100 bg-rose-50/70 px-2.5 py-2 text-[11px] text-rose-800">
                          <p>
                            <span className="font-semibold">Cancelled by:</span>{" "}
                            {a.cancelledByLabel || "User"}
                          </p>
                          <p>
                            <span className="font-semibold">Reason:</span>{" "}
                            {a.cancellationReason ||
                              "No cancellation reason provided."}
                          </p>
                        </div>
                      )}
                      {showRescheduleDetails(a.status) && (
                        <div className="mt-1 space-y-1 rounded-lg border border-violet-100 bg-violet-50/70 px-2.5 py-2 text-[11px] text-violet-800">
                          <div className="mb-1 inline-flex items-center rounded-full border border-violet-200 bg-violet-100/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-violet-800">
                            <span>Rescheduled</span>
                          </div>
                          <p>
                            <span className="font-semibold">
                              Rescheduled by:
                            </span>{" "}
                            {a.rescheduledByLabel || "User"}
                          </p>
                          <p>
                            <span className="font-semibold">
                              Rescheduled at:
                            </span>{" "}
                            {a.rescheduledAt
                              ? new Date(a.rescheduledAt).toLocaleString(
                                  "en-PH",
                                  {
                                    year: "numeric",
                                    month: "short",
                                    day: "numeric",
                                    hour: "numeric",
                                    minute: "2-digit",
                                  },
                                )
                              : "Not available"}
                          </p>
                          <p>
                            <span className="font-semibold">Reason:</span>{" "}
                            {a.rescheduleReason ||
                              "No reschedule reason provided."}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {recentActivitiesExcludingTopCard.length >
                  recentActivityPageSize && (
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-white/80 px-3 py-2 text-xs text-slate-600">
                    <p>
                      Page {safeRecentActivityPage} of{" "}
                      {totalRecentActivityPages}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setRecentActivityPage((page) => Math.max(1, page - 1))
                        }
                        disabled={safeRecentActivityPage === 1}
                        className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRecentActivityPage((page) =>
                            Math.min(totalRecentActivityPages, page + 1),
                          )
                        }
                        disabled={
                          safeRecentActivityPage === totalRecentActivityPages
                        }
                        className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Mobile Book Button */}
        <div className="sm:hidden pt-4 pb-8">
          <button
            onClick={openBookingModal}
            disabled={!hasMedicalHistory || medicalHistoryLoading}
            className="flex w-full items-center justify-center gap-2 rounded-[1.25rem] bg-gradient-to-r from-[#045458] to-[#0a6b70] p-4 text-sm font-bold tracking-wide text-white shadow-lg transition-transform active:scale-95 disabled:pointer-events-none disabled:opacity-50"
          >
            <IoAddOutline className="text-lg" />
            <span>Book Appointment</span>
          </button>
        </div>

        {/* Modal */}
        <BookAppointmentModal
          patientId={patientId}
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setSaveError(null);
            setSaveSuccess(false);
          }}
          onSave={handleBookAppointment}
          saving={saving}
          saveError={saveError}
          saveSuccess={saveSuccess}
        />

        {isBookingTransitionMounted &&
          typeof document !== "undefined" &&
          createPortal(
            <div
              className={`fixed inset-0 z-[999] grid place-items-center bg-[radial-gradient(circle_at_center,rgba(255,255,255,1)_0%,rgba(240,248,248,0.95)_100%)] transition-all duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isBookingTransitionActive
                  ? "opacity-100 backdrop-blur-md"
                  : "opacity-0 backdrop-blur-0"
              }`}
            >
              <div
                className={`flex flex-col items-center gap-6 text-center transition-all duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isBookingTransitionActive
                    ? "translate-y-0 scale-100 opacity-100"
                    : "translate-y-3 scale-[0.98] opacity-0"
                }`}
              >
                <div className="grid place-items-center rounded-[2.25rem] bg-[linear-gradient(135deg,#ffffff_0%,#f0f7f8_100%)] p-7 shadow-[0_24px_50px_-12px_rgba(4,84,88,0.25),0_0_0_1px_rgba(4,84,88,0.08)]">
                  <Image
                    src="/futuristeeth-logo-2.png"
                    alt="Futuristeeth"
                    width={140}
                    height={140}
                    priority
                  />
                </div>
                <p className="text-[13px] font-extrabold uppercase tracking-[0.15em] text-[#045458]">
                  Booking submitted. Please wait...
                </p>
              </div>
            </div>,
            document.body,
          )}

        <LogoPageTransition
          storageKey={APPOINTMENTS_POST_SETUP_TRANSITION_KEY}
          durationMs={2000}
          label="Preparing your appointments..."
        />

        {cancelTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-3 backdrop-blur-[2px] sm:p-4">
            <div className="w-full max-w-md rounded-3xl border border-[#f4caca] bg-white shadow-[0_18px_44px_-18px_rgba(2,38,40,0.45)]">
              <div className="border-b border-slate-100 px-5 py-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-rose-100 text-rose-600">
                      <IoWarningOutline className="text-base" />
                    </span>
                    <h3 className="text-base font-black text-slate-800">
                      Cancel Appointment?
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={closeCancelModal}
                    disabled={Boolean(deleting)}
                    className="grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 disabled:opacity-50"
                    aria-label="Close cancel modal"
                  >
                    <IoCloseOutline className="text-base" />
                  </button>
                </div>
              </div>

              <div className="space-y-3 px-5 py-4">
                <p className="text-sm text-slate-600">
                  This action will cancel your appointment request.
                </p>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                  <p>
                    <span className="font-semibold text-slate-800">ID:</span>{" "}
                    {cancelTarget.display_id}
                  </p>
                  <p>
                    <span className="font-semibold text-slate-800">Date:</span>{" "}
                    {new Date(cancelTarget.appointment_date).toLocaleDateString(
                      "en-PH",
                      {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      },
                    )}
                  </p>
                  <p>
                    <span className="font-semibold text-slate-800">Time:</span>{" "}
                    {cancelTarget.appointment_time}
                  </p>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Cancellation Reason
                  </label>
                  <textarea
                    value={cancelReason}
                    onChange={(event) => {
                      setCancelReason(event.target.value);
                      if (cancelReasonError) {
                        setCancelReasonError(null);
                      }
                    }}
                    placeholder="Please tell us why you are cancelling this appointment."
                    maxLength={300}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
                    rows={3}
                    disabled={Boolean(deleting)}
                  />
                  <div className="mt-1 flex items-center justify-between">
                    {cancelReasonError ? (
                      <p className="text-xs text-rose-600">
                        {cancelReasonError}
                      </p>
                    ) : (
                      <span />
                    )}
                    <p className="text-[11px] text-slate-400">
                      {cancelReason.length}/300
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 px-5 py-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeCancelModal}
                  disabled={Boolean(deleting)}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 sm:w-auto"
                >
                  Keep Appointment
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleDeleteAppointment(
                      cancelTarget.appointment_id,
                      cancelReason,
                    )
                  }
                  disabled={deleting === cancelTarget.appointment_id}
                  className="w-full rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-rose-700 disabled:opacity-50 sm:w-auto"
                >
                  {deleting === cancelTarget.appointment_id
                    ? "Cancelling..."
                    : "Yes, Cancel"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </MobilePageShell>
  );
}
