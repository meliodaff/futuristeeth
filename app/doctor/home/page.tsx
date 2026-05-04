import { createServerSupabaseClient } from "@/lib/supabase/server";
import HomeClient from "./_components/HomeClient";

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

const CLINIC_TIME_ZONE = "Asia/Manila";

const getCurrentClinicMonthBounds = () => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CLINIC_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());

  const year = Number(parts.find((part) => part.type === "year")?.value || 0);
  const month = Number(parts.find((part) => part.type === "month")?.value || 0);

  if (!year || !month) {
    const fallbackNow = new Date();
    return {
      monthStartIso: new Date(
        Date.UTC(fallbackNow.getUTCFullYear(), fallbackNow.getUTCMonth(), 1),
      ).toISOString(),
      nextMonthStartIso: new Date(
        Date.UTC(
          fallbackNow.getUTCFullYear(),
          fallbackNow.getUTCMonth() + 1,
          1,
        ),
      ).toISOString(),
    };
  }

  return {
    monthStartIso: new Date(Date.UTC(year, month - 1, 1)).toISOString(),
    nextMonthStartIso: new Date(Date.UTC(year, month, 1)).toISOString(),
  };
};

const capitalizeFirstLetter = (value?: string | null) => {
  if (!value) return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
};

const resolveRelationRow = <T,>(value: T | T[] | null | undefined) =>
  (Array.isArray(value) ? value[0] : value) ?? null;

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<{ scope?: string }>;
}) {
  const resolvedSearchParams = (await searchParams) ?? {};
  const scope = (resolvedSearchParams.scope === "all" ? "all" : "mine") as
    | "mine"
    | "all";

  const supabase = await createServerSupabaseClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  let doctorId = "";
  let doctorName = "";
  let role: string | null = null;

  if (authUser?.id) {
    const { data: userData } = await supabase
      .from("users")
      .select("role, is_admin_doctor")
      .eq("user_id", authUser.id)
      .maybeSingle();

    role = userData?.role ?? null;

    const isDoctor = role === "doctor";
    const canViewAllDoctors = role === "doctor" || role === "receptionist";
    const needsDoctorId = isDoctor || !canViewAllDoctors || scope === "mine";

    if (needsDoctorId) {
      const { data: doctorData } = await supabase
        .from("doctors")
        .select("doctor_id, first_name, last_name")
        .eq("user_id", authUser.id)
        .maybeSingle();

      doctorId = doctorData?.doctor_id ?? "";
      doctorName = [doctorData?.first_name, doctorData?.last_name]
        .filter(Boolean)
        .join(" ");
    }
  }

  const canViewAllDoctors = role === "doctor" || role === "receptionist";

  const clinicToday = new Intl.DateTimeFormat("en-CA", {
    timeZone: CLINIC_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const { monthStartIso, nextMonthStartIso } = getCurrentClinicMonthBounds();

  let initialDashboardData: HomeDashboardData = {
    appointments: [],
    pendingNotes: [],
    outstandingBills: [],
    outstandingBillsTotal: 0,
    outstandingBillsCount: 0,
  };

  try {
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

    const pendingNotesQuery = supabase
      .from("appointments")
      .select(
        "appointment_id, appointment_date, display_id, type, appointment_time, patients(first_name, last_name, display_id)",
      )
      .eq("status", "completed")
      .eq("doctor_id", doctorId)
      .order("appointment_date", { ascending: false })
      .order("appointment_time", { ascending: false })
      .limit(50);

    const outstandingBillsQuery = supabase
      .from("bills")
      .select(
        "bill_id, display_id, total_amount, amount_paid, payment_status, issued_at, patients(first_name, last_name), appointments(type)",
      )
      .in("payment_status", ["unpaid", "partial"])
      .gte("issued_at", monthStartIso)
      .lt("issued_at", nextMonthStartIso)
      .order("issued_at", { ascending: false });

    const [
      { data: appointments = [] },
      { data: pendingAppointmentsList = [] },
      { data: outstandingBillsList = [] },
    ] = await Promise.all([
      appointmentsQuery,
      pendingNotesQuery,
      outstandingBillsQuery,
    ]);

    const pendingAppointmentIds = (pendingAppointmentsList || [])
      .map((apt: any) => apt.appointment_id)
      .filter(Boolean);

    let completedNoteAppointmentIds = new Set<string>();
    if (pendingAppointmentIds.length > 0) {
      const { data: noteRows = [] } = await supabase
        .from("doctor_notes")
        .select("appointment_id")
        .in("appointment_id", pendingAppointmentIds)
        .not("note_text", "is", null)
        .neq("note_text", "");

      completedNoteAppointmentIds = new Set(
        (noteRows || [])
          .map((note: any) => note.appointment_id)
          .filter(Boolean),
      );
    }

    const pendingNotes = (pendingAppointmentsList || [])
      .filter(
        (apt: any) => !completedNoteAppointmentIds.has(apt.appointment_id),
      )
      .map((apt: any) => {
        const patient = resolveRelationRow<{
          first_name?: string | null;
          last_name?: string | null;
          display_id?: string | null;
        }>(apt.patients);

        return {
          appointment_id: apt.appointment_id,
          appointment_date: apt.appointment_date,
          appointment_display_id: String(apt.display_id || "").trim() || null,
          patient_name:
            [
              capitalizeFirstLetter(patient?.first_name),
              capitalizeFirstLetter(patient?.last_name),
            ]
              .filter(Boolean)
              .join(" ") || "Unknown Patient",
          patient_display_id: String(patient?.display_id || "").trim() || null,
          appointment_type: apt.type,
          appointment_time: apt.appointment_time,
        };
      }) as PendingNoteRow[];

    const outstandingBillsAll = (outstandingBillsList || []).map(
      (bill: any) => ({
        bill_id: bill.bill_id,
        display_id: bill.display_id,
        patient_name:
          [
            capitalizeFirstLetter(bill.patients?.first_name),
            capitalizeFirstLetter(bill.patients?.last_name),
          ]
            .filter(Boolean)
            .join(" ") || "Unknown Patient",
        appointment_type: bill.appointments?.type || "Appointment",
        amount_due: bill.total_amount - (bill.amount_paid || 0),
        total_amount: bill.total_amount,
        amount_paid: bill.amount_paid || 0,
        payment_status: bill.payment_status,
        issued_at: bill.issued_at || null,
        days_old: Math.floor(
          (new Date().getTime() - new Date(bill.issued_at).getTime()) /
            (1000 * 60 * 60 * 24),
        ),
      }),
    ) as OutstandingBillRow[];

    const outstandingBillsTotal = outstandingBillsAll.reduce(
      (sum, bill) =>
        sum + (Number.isFinite(bill.amount_due) ? bill.amount_due : 0),
      0,
    );

    const outstandingBillsCount = outstandingBillsAll.length;
    const outstandingBills = outstandingBillsAll;

    initialDashboardData = {
      appointments: (appointments as HomeAppointmentRow[]) || [],
      pendingNotes,
      outstandingBills,
      outstandingBillsTotal,
      outstandingBillsCount,
    };
  } catch {
    initialDashboardData = {
      appointments: [],
      pendingNotes: [],
      outstandingBills: [],
      outstandingBillsTotal: 0,
      outstandingBillsCount: 0,
    };
  }

  return (
    <HomeClient
      initialScope={scope}
      authUserId={authUser?.id || ""}
      canViewAllDoctors={canViewAllDoctors}
      doctorId={doctorId}
      doctorName={doctorName}
      role={role}
      clinicToday={clinicToday}
      initialDashboardData={initialDashboardData}
    />
  );
}
