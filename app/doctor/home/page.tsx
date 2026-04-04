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

  let initialAppointments: HomeAppointmentRow[] = [];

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

    const { data: appointments = [] } = await appointmentsQuery;
    initialAppointments = (appointments as HomeAppointmentRow[]) || [];
  } catch {
    initialAppointments = [];
  }

  return (
    <HomeClient
      initialScope={scope}
      authUserId={authUser?.id || ""}
      canViewAllDoctors={canViewAllDoctors}
      doctorId={doctorId}
      role={role}
      clinicToday={clinicToday}
      initialAppointments={initialAppointments}
    />
  );
}
