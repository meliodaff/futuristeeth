import { SupabaseClient } from "@supabase/supabase-js";
import { Appointment } from "../_components/types";

export async function getAppointments(supabase: SupabaseClient) {
  try {
    const { data, error } = await supabase
      .from("appointments")
      .select(
        "appointment_id, patient_id, display_id, appointment_date, appointment_time, type, status, doctor_id, patients(first_name, last_name, date_of_birth, display_id)",
      )
      .order("appointment_date", { ascending: true });

    if (error) throw error;

    return ((data || []) as any[]).map(apt => ({
      ...apt,
      patients: Array.isArray(apt.patients) ? apt.patients[0] : apt.patients,
    })) as Appointment[] || [];
  } catch (error) {
    console.error("Error fetching appointments:", error);
    return [];
  }
}

export async function getUpcomingAppointments(supabase: SupabaseClient) {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const queryDateStart = today.toLocaleDateString("en-CA");

    const { data, error } = await supabase
      .from("appointments")
      .select(
        "appointment_id, patient_id, display_id, appointment_date, appointment_time, type, status, doctor_id, patients(first_name, last_name, date_of_birth, display_id)",
      )
      .gte("appointment_date", queryDateStart)
      .order("appointment_date", { ascending: true })
      .order("appointment_time", { ascending: true })
      .limit(10);

    if (error) throw error;

    return ((data || []) as any[]).map(apt => ({
      ...apt,
      patients: Array.isArray(apt.patients) ? apt.patients[0] : apt.patients,
    })) as Appointment[] || [];
  } catch (error) {
    console.error("Error fetching upcoming appointments:", error);
    return [];
  }
}
