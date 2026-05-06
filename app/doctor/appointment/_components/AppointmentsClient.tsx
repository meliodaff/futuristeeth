"use client";

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { supabase } from "../../../../lib/supabase/client";
import { createAppointment } from "@/app/actions/appointments";

import {
  AppointmentView,
  NewAppointmentForm,
  BLANK_FORM,
  DEFAULT_DOCTOR_ID,
  getStatusStyle,
  toViewAppointment,
} from "@/app/doctor/appointment/types";

import AppointmentCalendar from "@/app/doctor/appointment/_components/AppointmentCalendar";
import AppointmentSidebar from "@/app/doctor/appointment/_components/AppointmentSidebar";
import AppointmentDetailModal from "@/app/doctor/appointment/_components/AppointmentDetailModal";
import AddAppointmentModal from "@/app/doctor/appointment/_components/AddAppointmentModal";
import AppointmentsSkeleton from "@/app/doctor/appointment/_components/AppointmentsSkeleton";
import AllAppointmentsTable from "./PendingAppointmentsTable";

type CalendarView = "dayGridMonth" | "timeGridWeek" | "timeGridDay";
type Breakpoint = "mobile" | "tablet" | "desktop";

// Extended appointment type for enriched data from Supabase
interface EnrichedAppointment {
  display_id: string;
  appointment_id: string;
  patient_id: string;
  doctor_id: string;
  booked_by: string | null;
  cancelled_by: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  rescheduled_by: string | null;
  rescheduled_at: string | null;
  appointment_date: string;
  appointment_time: string;
  duration_minutes: number;
  type: string;
  status: string;
  reason: string | null;
  receptionist_notes: string | null;
  patients: Array<{
    user_id?: string | null;
    first_name: string;
    last_name: string;
    phone?: string | null;
    facebook_link?: string | null;
  }>;
  receptionists?: {
    receptionist_id: string;
    first_name: string;
    last_name: string;
  } | null;
  doctors?: {
    user_id?: string;
    doctor_id?: string;
    first_name: string;
    last_name: string;
  } | null;
  cancelledBy?: string;
  rescheduledBy?: string;
}

const APPOINTMENTS_CACHE_TTL_MS = 60_000;

let appointmentsCache: {
  data: AppointmentView[];
  fetchedAt: number;
} | null = null;
let appointmentsRequestInFlight: Promise<AppointmentView[]> | null = null;

let pendingAppointmentsCache: {
  data: AppointmentView[];
  fetchedAt: number;
} | null = null;
let pendingAppointmentsRequestInFlight: Promise<AppointmentView[]> | null =
  null;

const fetchAppointmentsFromSupabase = async (): Promise<AppointmentView[]> => {
  const { data: rawData, error: err } = await supabase
    .from("appointments")
    .select(
      `
        display_id,
        appointment_id,
        patient_id,
        doctor_id,
        booked_by,
        cancelled_by,
        cancelled_at,
        cancellation_reason,
        rescheduled_by,
        rescheduled_at,
        reschedule_reason,
        appointment_date,
        appointment_time,
        duration_minutes,
        type,
        status,
        reason,
        receptionist_notes,
        patients (
          user_id,
          first_name,
          last_name,
          phone,
          facebook_link
        )
      `,
    )
    .neq("status", "pending")
    .order("appointment_date", { ascending: true })
    .order("appointment_time", { ascending: true });

  const data = rawData as EnrichedAppointment[] | null;

  if (err) {
    throw err;
  }

  if (!data) {
    return [];
  }

  // Identify all IDs we need to fetch in parallel
  const bookedByIds = [
    ...new Set(
      data
        .filter((apt) => apt.booked_by && !apt.receptionists && !apt.doctors)
        .map((apt) => apt.booked_by),
    ),
  ];

  const doctorIds = [
    ...new Set(
      data
        .filter((apt) => apt.doctor_id && !apt.doctors)
        .map((apt) => apt.doctor_id),
    ),
  ];

  const rescheduledByIds = [
    ...new Set(
      data
        .filter((apt) => apt.rescheduled_by && !apt.rescheduledBy)
        .map((apt) => apt.rescheduled_by),
    ),
  ];

  const cancelledByIds = [
    ...new Set(
      data
        .filter((apt) => apt.cancelled_by && !apt.cancelledBy)
        .map((apt) => apt.cancelled_by),
    ),
  ];

  const receptionistIds = [
    ...new Set(
      data
        .filter((apt) => apt.booked_by && !apt.receptionists)
        .map((apt) => apt.booked_by),
    ),
  ];

  // Fetch all related data in parallel
  const [
    bookedByReceptionists,
    bookedByDoctors,
    doctors,
    rescheduledDoctors,
    rescheduledReceptionists,
    cancelledDoctors,
    cancelledReceptionists,
    cancelledUsers,
    legacyReceptionists,
  ] = await Promise.all([
    bookedByIds.length > 0
      ? supabase
          .from("receptionists")
          .select("receptionist_id, first_name, last_name")
          .in("receptionist_id", bookedByIds)
          .then((res) => res.data)
      : Promise.resolve([]),
    bookedByIds.length > 0
      ? supabase
          .from("doctors")
          .select("user_id, first_name, last_name")
          .in("user_id", bookedByIds)
          .then((res) => res.data)
      : Promise.resolve([]),
    doctorIds.length > 0
      ? supabase
          .from("doctors")
          .select("doctor_id, first_name, last_name")
          .in("doctor_id", doctorIds)
          .then((res) => res.data)
      : Promise.resolve([]),
    rescheduledByIds.length > 0
      ? supabase
          .from("doctors")
          .select("user_id, first_name, last_name")
          .in("user_id", rescheduledByIds)
          .then((res) => res.data)
      : Promise.resolve([]),
    rescheduledByIds.length > 0
      ? supabase
          .from("receptionists")
          .select("user_id, first_name, last_name")
          .in("user_id", rescheduledByIds)
          .then((res) => res.data)
      : Promise.resolve([]),
    cancelledByIds.length > 0
      ? supabase
          .from("doctors")
          .select("user_id, first_name, last_name")
          .in("user_id", cancelledByIds)
          .then((res) => res.data)
      : Promise.resolve([]),
    cancelledByIds.length > 0
      ? supabase
          .from("receptionists")
          .select("user_id, first_name, last_name")
          .in("user_id", cancelledByIds)
          .then((res) => res.data)
      : Promise.resolve([]),
    cancelledByIds.length > 0
      ? supabase
          .from("users")
          .select("user_id, role")
          .in("user_id", cancelledByIds)
          .then((res) => res.data)
      : Promise.resolve([]),
    receptionistIds.length > 0
      ? supabase
          .from("receptionists")
          .select("receptionist_id, first_name, last_name")
          .in("receptionist_id", receptionistIds)
          .then((res) => res.data)
      : Promise.resolve([]),
  ]);

  // Enrich appointments with fetched data
  // Enrich booked_by data (can be either receptionist or doctor)
  data.forEach((apt) => {
    if (apt.booked_by && !apt.receptionists && !apt.doctors) {
      const foundReceptionist = (bookedByReceptionists || []).find(
        (r) => r.receptionist_id === apt.booked_by,
      );
      if (foundReceptionist) {
        apt.receptionists = foundReceptionist;
      } else {
        const foundDoctor = (bookedByDoctors || []).find(
          (d) => d.user_id === apt.booked_by,
        );
        if (foundDoctor) {
          apt.doctors = foundDoctor;
        }
      }
    }
  });

  // Enrich receptionist data (legacy)
  const receptionistMap = new Map(
    (legacyReceptionists || []).map((r) => [r.receptionist_id, r]),
  );
  data.forEach((apt) => {
    if (
      apt.booked_by &&
      !apt.receptionists &&
      receptionistMap.has(apt.booked_by)
    ) {
      apt.receptionists = receptionistMap.get(apt.booked_by);
    }
  });

  // Enrich doctor data
  const doctorMap = new Map((doctors || []).map((d) => [d.doctor_id, d]));
  data.forEach((apt) => {
    if (apt.doctor_id && !apt.doctors && doctorMap.has(apt.doctor_id)) {
      apt.doctors = doctorMap.get(apt.doctor_id);
    }
  });

  // Enrich rescheduler data
  const reschedulerMap = new Map();
  (rescheduledDoctors || []).forEach((d) => reschedulerMap.set(d.user_id, d));
  (rescheduledReceptionists || []).forEach((r) =>
    reschedulerMap.set(r.user_id, r),
  );
  data.forEach((apt) => {
    if (apt.rescheduled_by && reschedulerMap.has(apt.rescheduled_by)) {
      const person = reschedulerMap.get(apt.rescheduled_by);
      apt.rescheduledBy = `${person.first_name} ${person.last_name}`.trim();
    }
  });

  const cancelledByMap = new Map();
  (cancelledDoctors || []).forEach((d) => cancelledByMap.set(d.user_id, d));
  (cancelledReceptionists || []).forEach((r) =>
    cancelledByMap.set(r.user_id, r),
  );
  const cancelledRoleMap = new Map();
  (cancelledUsers || []).forEach((u: any) => {
    if (!u?.user_id) return;
    cancelledRoleMap.set(String(u.user_id), String(u.role || "").trim());
  });
  data.forEach((apt) => {
    if (!apt.cancelled_by) return;

    const patient = Array.isArray(apt.patients)
      ? apt.patients[0]
      : apt.patients;
    if (patient?.user_id && patient.user_id === apt.cancelled_by) {
      const patientName =
        `${patient.first_name ?? ""} ${patient.last_name ?? ""}`.trim();
      apt.cancelledBy = patientName ? `${patientName} (Patient)` : "Patient";
      return;
    }

    if (cancelledByMap.has(apt.cancelled_by)) {
      const person = cancelledByMap.get(apt.cancelled_by);
      apt.cancelledBy = `${person.first_name} ${person.last_name}`.trim();
      return;
    }

    const fallbackRole = cancelledRoleMap.get(String(apt.cancelled_by));
    if (fallbackRole) {
      apt.cancelledBy = `${fallbackRole.replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase())} User`;
      return;
    }

    apt.cancelledBy = "User";
  });

  return data.map(toViewAppointment);
};

const fetchPendingAppointmentsFromSupabase = async (): Promise<
  AppointmentView[]
> => {
  const { data: rawData, error: err } = await supabase
    .from("appointments")
    .select(
      `
        display_id,
        appointment_id,
        patient_id,
        doctor_id,
        booked_by,
        cancelled_by,
        cancelled_at,
        cancellation_reason,
        rescheduled_by,
        rescheduled_at,
        reschedule_reason,
        appointment_date,
        appointment_time,
        duration_minutes,
        type,
        status,
        reason,
        receptionist_notes,
        patients (
          user_id,
          first_name,
          last_name,
          phone,
          facebook_link
        )
      `,
    )
    .eq("status", "pending")
    .order("appointment_date", { ascending: false })
    .order("appointment_time", { ascending: true });

  const data = rawData as EnrichedAppointment[] | null;

  if (err) {
    throw err;
  }

  if (!data) {
    return [];
  }

  // Identify all IDs we need to fetch in parallel
  const bookedByIds = [
    ...new Set(
      data
        .filter((apt) => apt.booked_by && !apt.receptionists && !apt.doctors)
        .map((apt) => apt.booked_by),
    ),
  ];

  const doctorIds = [
    ...new Set(
      data
        .filter((apt) => apt.doctor_id && !apt.doctors)
        .map((apt) => apt.doctor_id),
    ),
  ];

  const rescheduledByIds = [
    ...new Set(
      data
        .filter((apt) => apt.rescheduled_by && !apt.rescheduledBy)
        .map((apt) => apt.rescheduled_by),
    ),
  ];

  const cancelledByIds = [
    ...new Set(
      data
        .filter((apt) => apt.cancelled_by && !apt.cancelledBy)
        .map((apt) => apt.cancelled_by),
    ),
  ];

  const receptionistIds = [
    ...new Set(
      data
        .filter((apt) => apt.booked_by && !apt.receptionists)
        .map((apt) => apt.booked_by),
    ),
  ];

  // Fetch all related data in parallel
  const [
    bookedByReceptionists,
    bookedByDoctors,
    doctors,
    rescheduledDoctors,
    rescheduledReceptionists,
    cancelledDoctors,
    cancelledReceptionists,
    cancelledUsers,
    legacyReceptionists,
  ] = await Promise.all([
    bookedByIds.length > 0
      ? supabase
          .from("receptionists")
          .select("receptionist_id, first_name, last_name")
          .in("receptionist_id", bookedByIds)
          .then((res) => res.data)
      : Promise.resolve([]),
    bookedByIds.length > 0
      ? supabase
          .from("doctors")
          .select("user_id, first_name, last_name")
          .in("user_id", bookedByIds)
          .then((res) => res.data)
      : Promise.resolve([]),
    doctorIds.length > 0
      ? supabase
          .from("doctors")
          .select("doctor_id, first_name, last_name")
          .in("doctor_id", doctorIds)
          .then((res) => res.data)
      : Promise.resolve([]),
    rescheduledByIds.length > 0
      ? supabase
          .from("doctors")
          .select("user_id, first_name, last_name")
          .in("user_id", rescheduledByIds)
          .then((res) => res.data)
      : Promise.resolve([]),
    rescheduledByIds.length > 0
      ? supabase
          .from("receptionists")
          .select("user_id, first_name, last_name")
          .in("user_id", rescheduledByIds)
          .then((res) => res.data)
      : Promise.resolve([]),
    cancelledByIds.length > 0
      ? supabase
          .from("doctors")
          .select("user_id, first_name, last_name")
          .in("user_id", cancelledByIds)
          .then((res) => res.data)
      : Promise.resolve([]),
    cancelledByIds.length > 0
      ? supabase
          .from("receptionists")
          .select("user_id, first_name, last_name")
          .in("user_id", cancelledByIds)
          .then((res) => res.data)
      : Promise.resolve([]),
    cancelledByIds.length > 0
      ? supabase
          .from("users")
          .select("user_id, role")
          .in("user_id", cancelledByIds)
          .then((res) => res.data)
      : Promise.resolve([]),
    receptionistIds.length > 0
      ? supabase
          .from("receptionists")
          .select("receptionist_id, first_name, last_name")
          .in("receptionist_id", receptionistIds)
          .then((res) => res.data)
      : Promise.resolve([]),
  ]);

  // Enrich appointments with fetched data
  // Enrich booked_by data (can be either receptionist or doctor)
  data.forEach((apt) => {
    if (apt.booked_by && !apt.receptionists && !apt.doctors) {
      const foundReceptionist = (bookedByReceptionists || []).find(
        (r) => r.receptionist_id === apt.booked_by,
      );
      if (foundReceptionist) {
        apt.receptionists = foundReceptionist;
      } else {
        const foundDoctor = (bookedByDoctors || []).find(
          (d) => d.user_id === apt.booked_by,
        );
        if (foundDoctor) {
          apt.doctors = foundDoctor;
        }
      }
    }
  });

  // Enrich receptionist data (legacy)
  const receptionistMap = new Map(
    (legacyReceptionists || []).map((r) => [r.receptionist_id, r]),
  );
  data.forEach((apt) => {
    if (
      apt.booked_by &&
      !apt.receptionists &&
      receptionistMap.has(apt.booked_by)
    ) {
      apt.receptionists = receptionistMap.get(apt.booked_by);
    }
  });

  // Enrich doctor data
  const doctorMap = new Map((doctors || []).map((d) => [d.doctor_id, d]));
  data.forEach((apt) => {
    if (apt.doctor_id && !apt.doctors && doctorMap.has(apt.doctor_id)) {
      apt.doctors = doctorMap.get(apt.doctor_id);
    }
  });

  // Enrich rescheduler data
  const reschedulerMap = new Map();
  (rescheduledDoctors || []).forEach((d) => reschedulerMap.set(d.user_id, d));
  (rescheduledReceptionists || []).forEach((r) =>
    reschedulerMap.set(r.user_id, r),
  );
  data.forEach((apt) => {
    if (apt.rescheduled_by && reschedulerMap.has(apt.rescheduled_by)) {
      const person = reschedulerMap.get(apt.rescheduled_by);
      apt.rescheduledBy = `${person.first_name} ${person.last_name}`.trim();
    }
  });

  const cancelledByMap = new Map();
  (cancelledDoctors || []).forEach((d) => cancelledByMap.set(d.user_id, d));
  (cancelledReceptionists || []).forEach((r) =>
    cancelledByMap.set(r.user_id, r),
  );
  const cancelledRoleMap = new Map();
  (cancelledUsers || []).forEach((u: any) => {
    if (!u?.user_id) return;
    cancelledRoleMap.set(String(u.user_id), String(u.role || "").trim());
  });
  data.forEach((apt) => {
    if (!apt.cancelled_by) return;

    const patient = Array.isArray(apt.patients)
      ? apt.patients[0]
      : apt.patients;
    if (patient?.user_id && patient.user_id === apt.cancelled_by) {
      const patientName =
        `${patient.first_name ?? ""} ${patient.last_name ?? ""}`.trim();
      apt.cancelledBy = patientName ? `${patientName} (Patient)` : "Patient";
      return;
    }

    if (cancelledByMap.has(apt.cancelled_by)) {
      const person = cancelledByMap.get(apt.cancelled_by);
      apt.cancelledBy = `${person.first_name} ${person.last_name}`.trim();
      return;
    }

    const fallbackRole = cancelledRoleMap.get(String(apt.cancelled_by));
    if (fallbackRole) {
      apt.cancelledBy = `${fallbackRole.replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase())} User`;
      return;
    }

    apt.cancelledBy = "User";
  });

  return data.map(toViewAppointment);
};

function useBreakpoint(): Breakpoint | null {
  const [bp, setBp] = useState<Breakpoint | null>(null);

  useEffect(() => {
    const compute = (): Breakpoint => {
      const w = window.innerWidth;
      if (w < 768) return "mobile";
      if (w < 1536) return "tablet";
      return "desktop";
    };

    setBp(compute());

    const handler = () => setBp(compute());
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);

  return bp;
}

export default function AppointmentsClient({
  initialAppointmentId,
  initialOpenTreatment,
}: {
  initialAppointmentId?: string;
  initialOpenTreatment?: boolean;
}) {
  const breakpoint = useBreakpoint();

  // ── State ────────────────────────────────────────────────────────────────
  const [appointments, setAppointments] = useState<AppointmentView[]>([]);
  const [pendingAppointments, setPendingAppointments] = useState<
    AppointmentView[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [pendingLoading, setPendingLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentView, setCurrentView] = useState<CalendarView>("dayGridMonth");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedAppointment, setSelectedAppointment] =
    useState<AppointmentView | null>(null);
  const [shouldAutoOpenTreatment, setShouldAutoOpenTreatment] = useState(
    Boolean(initialOpenTreatment),
  );
  const [viewMode, setViewMode] = useState<"calendar" | "table">("calendar");

  // Add modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState<NewAppointmentForm>(BLANK_FORM);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // ── Data fetching ────────────────────────────────────────────────────────
  const loadAppointments = async ({
    forceRefresh = false,
  }: {
    forceRefresh?: boolean;
  } = {}) => {
    const now = Date.now();
    const hasFreshCache =
      !forceRefresh &&
      appointmentsCache &&
      now - appointmentsCache.fetchedAt < APPOINTMENTS_CACHE_TTL_MS;

    if (hasFreshCache && appointmentsCache) {
      setAppointments(appointmentsCache.data);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      if (!appointmentsRequestInFlight) {
        appointmentsRequestInFlight = fetchAppointmentsFromSupabase();
      }

      const freshAppointments = await appointmentsRequestInFlight;

      appointmentsCache = {
        data: freshAppointments,
        fetchedAt: Date.now(),
      };
      setAppointments(freshAppointments);
    } catch (err) {
      console.error("Appointments query error:", err);
      const message =
        err && typeof err === "object" && "message" in err
          ? String(err.message)
          : "Failed to load appointments.";
      setError(message);
      setAppointments([]);
    } finally {
      appointmentsRequestInFlight = null;
      setLoading(false);
    }
  };

  const loadPendingAppointments = async ({
    forceRefresh = false,
  }: {
    forceRefresh?: boolean;
  } = {}) => {
    const now = Date.now();
    const hasFreshCache =
      !forceRefresh &&
      pendingAppointmentsCache &&
      now - pendingAppointmentsCache.fetchedAt < APPOINTMENTS_CACHE_TTL_MS;

    if (hasFreshCache && pendingAppointmentsCache) {
      setPendingAppointments(pendingAppointmentsCache.data);
      setPendingLoading(false);
      return;
    }

    setPendingLoading(true);
    try {
      if (!pendingAppointmentsRequestInFlight) {
        pendingAppointmentsRequestInFlight =
          fetchPendingAppointmentsFromSupabase();
      }

      const freshPendingAppointments = await pendingAppointmentsRequestInFlight;
      pendingAppointmentsCache = {
        data: freshPendingAppointments,
        fetchedAt: Date.now(),
      };
      setPendingAppointments(freshPendingAppointments);
    } catch (err) {
      console.error("Pending appointments query error:", err);
      setPendingAppointments([]);
    } finally {
      pendingAppointmentsRequestInFlight = null;
      setPendingLoading(false);
    }
  };

  useEffect(() => {
    loadAppointments();
    loadPendingAppointments();
  }, []);

  // Auto-open detail modal if appointmentId is in query params
  useEffect(() => {
    if (!initialAppointmentId || loading) {
      return;
    }

    const appointmentToOpen =
      appointments.find((apt) => apt.id === initialAppointmentId) ||
      pendingAppointments.find((apt) => apt.id === initialAppointmentId);
    if (appointmentToOpen) {
      setSelectedAppointment(appointmentToOpen);
      setShouldAutoOpenTreatment(Boolean(initialOpenTreatment));
    }
  }, [
    initialAppointmentId,
    initialOpenTreatment,
    appointments,
    pendingAppointments,
    loading,
  ]);

  // ── Derived data ─────────────────────────────────────────────────────────
  const sidebarAppointments = useMemo(() => {
    if (selectedDate) {
      return appointments.filter((a) => a.time.startsWith(selectedDate));
    }
    const now = new Date();
    return appointments
      .filter(
        (a) =>
          new Date(a.time) >= now && a.status?.toLowerCase() !== "cancelled",
      )
      .slice(0, 8);
  }, [appointments, selectedDate]);

  const pendingAppointmentsCount = useMemo(() => {
    return pendingAppointments.length;
  }, [pendingAppointments]);

  // ── Modal helpers ────────────────────────────────────────────────────────
  const openAddModal = (dateStr?: string) => {
    setSaveError(null);
    setSaveSuccess(false);
    setForm({
      ...BLANK_FORM,
      doctor_id: DEFAULT_DOCTOR_ID,
      appointment_date: dateStr ?? "",
    });
    setShowAddModal(true);
  };

  const handleFormChange = (
    field: keyof NewAppointmentForm,
    value: string | number,
  ) => setForm((prev: NewAppointmentForm) => ({ ...prev, [field]: value }));

  const handleSave = async () => {
    if (!form.patient_id.trim()) {
      setSaveError("Patient is required.");
      return;
    }
    if (!form.doctor_id.trim()) {
      setSaveError("Doctor is required.");
      return;
    }
    if (!form.appointment_date) {
      setSaveError("Date is required.");
      return;
    }
    if (!form.appointment_time) {
      setSaveError("Time is required.");
      return;
    }

    setSaving(true);
    setSaveError(null);

    try {
      // Call Server Action to create appointment
      const result = await createAppointment({
        patient_id: form.patient_id,
        doctor_id: form.doctor_id,
        appointment_date: form.appointment_date,
        appointment_time: form.appointment_time,
        duration_minutes: Number(form.duration_minutes),
        type: form.type,
        reason: form.reason.trim() || null,
        receptionist_notes: form.receptionist_notes.trim() || null,
        source: "doctor_appointment_page",
      });

      if (result.error) {
        setSaveError(result.error);
        toast.error(result.error);
        return;
      }

      setSaveSuccess(true);
      toast.success("Appointment added successfully.");
      await loadAppointments({ forceRefresh: true });
      setTimeout(() => {
        setShowAddModal(false);
        setSaveSuccess(false);
      }, 1200);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to add appointment. Please try again.";
      setSaveError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const sharedSidebarProps = {
    appointments: sidebarAppointments,
    selectedDate,
    loading,
    onAppointmentClick: setSelectedAppointment,
    onClearDate: () => setSelectedDate(null),
    onAddClick: () => openAddModal(selectedDate ?? undefined),
  };

  const calendarProps = {
    appointments,
    currentView,
    loading,
    selectedDate,
    onViewChange: setCurrentView,
    onEventClick: setSelectedAppointment,
    onDateClick: (dateStr: string) =>
      setSelectedDate((prev) => (prev === dateStr ? null : dateStr)),
  };

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-slate-900">
          Appointments
        </h1>
        <p className="text-xs sm:text-sm  mt-0.5 text-slate-600">
          Manage your patient appointments
        </p>
      </div>

      {error && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-amber-800 text-sm">
          {error}
        </div>
      )}

      {/* View Mode Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setViewMode("calendar")}
          className={`cursor-pointer px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            viewMode === "calendar"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-600 hover:text-slate-900"
          }`}
        >
          Calendar
        </button>
        <button
          onClick={() => setViewMode("table")}
          className={`cursor-pointer relative px-4 py-2 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${
            viewMode === "table"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-600 hover:text-slate-900"
          }`}
        >
          Pending Appointments
          {pendingAppointmentsCount > 0 && (
            <span className="bg-red-500 text-white text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center absolute -top-2 -right-2">
              {pendingAppointmentsCount}
            </span>
          )}
        </button>
      </div>

      {breakpoint === null ? (
        <AppointmentsSkeleton />
      ) : (
        <>
          {viewMode === "calendar" && (
            <>
              {/* ── Desktop ── */}
              {breakpoint === "desktop" && (
                <div className="flex flex-row gap-6">
                  <AppointmentCalendar {...calendarProps} />
                  <AppointmentSidebar variant="list" {...sharedSidebarProps} />
                </div>
              )}

              {/* ── Tablet ── */}
              {breakpoint === "tablet" && (
                <div className="flex flex-col gap-4">
                  <AppointmentCalendar {...calendarProps} />
                  <AppointmentSidebar variant="cards" {...sharedSidebarProps} />
                </div>
              )}

              {/* ── Mobile ── */}
              {breakpoint === "mobile" && (
                <div className="flex flex-col gap-4">
                  <AppointmentCalendar {...calendarProps} />
                </div>
              )}
            </>
          )}

          {viewMode === "table" && (
            <AllAppointmentsTable
              appointments={pendingAppointments}
              onEditAppointment={(appointmentId: string) => {
                const target = pendingAppointments.find(
                  (apt) => apt.appointment_id === appointmentId,
                );

                if (!target) {
                  return;
                }

                setViewMode("calendar");
                setSelectedAppointment(target);
                setShouldAutoOpenTreatment(false);
              }}
              onAppointmentUpdated={(
                appointmentId: string,
                newStatus: string,
              ) => {
                const statusLabel = getStatusStyle(newStatus).label;
                setPendingAppointments((prev) =>
                  newStatus === "pending"
                    ? prev.map((apt) =>
                        apt.appointment_id === appointmentId
                          ? {
                              ...apt,
                              status: newStatus,
                              statusLabel,
                            }
                          : apt,
                      )
                    : prev.filter(
                        (apt) => apt.appointment_id !== appointmentId,
                      ),
                );
                toast.success(`Appointment status changed to ${statusLabel}.`);
                // Keep calendar list in sync when a pending item moves to a non-pending status.
                if (newStatus !== "pending") {
                  loadAppointments({ forceRefresh: true });
                }
                loadPendingAppointments({ forceRefresh: true });
              }}
            />
          )}
        </>
      )}

      {/* Detail modal */}
      {selectedAppointment && (
        <AppointmentDetailModal
          appointment={selectedAppointment}
          autoOpenTreatment={shouldAutoOpenTreatment}
          onStatusUpdated={(status) => {
            const targetId = selectedAppointment.appointment_id;
            const statusLabel = getStatusStyle(status).label;

            // Calendar view should only contain non-pending appointments.
            setAppointments((prev) => {
              if (status === "pending") {
                return prev.filter((item) => item.appointment_id !== targetId);
              }

              const exists = prev.some(
                (item) => item.appointment_id === targetId,
              );
              if (exists) {
                return prev.map((item) =>
                  item.appointment_id === targetId
                    ? {
                        ...item,
                        status,
                        statusLabel,
                      }
                    : item,
                );
              }

              return [
                ...prev,
                {
                  ...selectedAppointment,
                  status,
                  statusLabel,
                },
              ];
            });

            // Pending tab + badge should track pending status immediately.
            setPendingAppointments((prev) => {
              if (status !== "pending") {
                return prev.filter((item) => item.appointment_id !== targetId);
              }

              const exists = prev.some(
                (item) => item.appointment_id === targetId,
              );
              if (exists) {
                return prev.map((item) =>
                  item.appointment_id === targetId
                    ? {
                        ...item,
                        status,
                        statusLabel,
                      }
                    : item,
                );
              }

              return [
                ...prev,
                {
                  ...selectedAppointment,
                  status,
                  statusLabel,
                },
              ];
            });

            setSelectedAppointment((prev) =>
              prev
                ? {
                    ...prev,
                    status,
                    statusLabel,
                  }
                : prev,
            );

            // Refresh both sources to avoid stale cache edge cases.
            loadAppointments({ forceRefresh: true });
            loadPendingAppointments({ forceRefresh: true });
            toast.success(`Appointment status changed to ${statusLabel}.`);
          }}
          onRescheduled={(updated) => {
            const targetId = selectedAppointment.appointment_id;
            // Reload appointments to get enriched rescheduledBy data
            setAppointments((prev) =>
              prev.map((item) =>
                item.appointment_id === targetId
                  ? {
                      ...item,
                      ...updated,
                    }
                  : item,
              ),
            );
            // Keep pending table and badge in sync after reschedule.
            setPendingAppointments((prev) => {
              if (updated.status !== "pending") {
                return prev.filter((item) => item.appointment_id !== targetId);
              }

              const exists = prev.some(
                (item) => item.appointment_id === targetId,
              );
              if (exists) {
                return prev.map((item) =>
                  item.appointment_id === targetId
                    ? {
                        ...item,
                        ...updated,
                      }
                    : item,
                );
              }

              return prev;
            });
            setSelectedAppointment((prev) =>
              prev
                ? {
                    ...prev,
                    ...updated,
                  }
                : prev,
            );
            // Reload both sources to enrich rescheduledBy with name and avoid stale pending cache.
            loadAppointments({ forceRefresh: true });
            loadPendingAppointments({ forceRefresh: true });
            toast.success("Appointment rescheduled successfully.");
            // Auto-close modal after successful reschedule
            setTimeout(() => {
              setSelectedAppointment(null);
            }, 1500);
          }}
          onExtended={(updated) => {
            const targetId = selectedAppointment.appointment_id;
            setAppointments((prev) =>
              prev.map((item) =>
                item.appointment_id === targetId
                  ? {
                      ...item,
                      durationMinutes: updated.durationMinutes,
                      duration: updated.duration,
                    }
                  : item,
              ),
            );
            setSelectedAppointment((prev) =>
              prev
                ? {
                    ...prev,
                    durationMinutes: updated.durationMinutes,
                    duration: updated.duration,
                  }
                : prev,
            );
            loadAppointments({ forceRefresh: true });
            loadPendingAppointments({ forceRefresh: true });
            toast.success(
              updated.rescheduledCount > 0
                ? `Appointment extended. ${updated.rescheduledCount} appointment(s) moved.`
                : "Appointment extended.",
            );
          }}
          onClose={() => setSelectedAppointment(null)}
          onAutoOpenTreatmentHandled={() => setShouldAutoOpenTreatment(false)}
        />
      )}

      {/* Add appointment modal */}
      {showAddModal && (
        <AddAppointmentModal
          form={form}
          saving={saving}
          saveError={saveError}
          saveSuccess={saveSuccess}
          onClose={() => setShowAddModal(false)}
          onSave={handleSave}
          onChange={handleFormChange}
        />
      )}
    </div>
  );
}
