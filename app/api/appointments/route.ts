import { createServerSupabaseClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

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

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get user role and doctor id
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

    // Get today's date in Manila timezone
    const clinicToday = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Manila",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    // Get scope from query params
    const scope = request.nextUrl.searchParams.get("scope") || "mine";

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

    return NextResponse.json(appointments as HomeAppointmentRow[]);
  } catch (error) {
    console.error("Error fetching appointments:", error);
    return NextResponse.json(
      { error: "Failed to fetch appointments" },
      { status: 500 },
    );
  }
}
