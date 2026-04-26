import { SupabaseClient } from "@supabase/supabase-js";
import { TodayAppointmentRow, PendingAppointmentRow } from "../_components/types";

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
    })) as any[];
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
    })) as any[];
  } catch (error) {
    console.error("Error fetching upcoming appointments:", error);
    return [];
  }
}

export async function getTodayAppointments(supabase: SupabaseClient): Promise<TodayAppointmentRow[]> {
  try {
    const clinicToday = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Manila",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const { data, error } = await supabase
      .from("appointments")
      .select(
        "appointment_id, display_id, appointment_time, type, status, patient_id, patients(first_name, last_name, display_id, patient_id), doctors(first_name, last_name)",
      )
      .eq("appointment_date", clinicToday)
      .order("appointment_time", { ascending: true });

    if (error) throw error;

    return ((data || []) as any[]).map(apt => {
      const patient = Array.isArray(apt.patients) ? apt.patients[0] : apt.patients;
      const doctor = Array.isArray(apt.doctors) ? apt.doctors[0] : apt.doctors;

      return {
        appointment_id: apt.appointment_id,
        display_id: apt.display_id,
        appointment_time: apt.appointment_time,
        type: apt.type,
        status: apt.status,
        patient_id: apt.patient_id,
        patient_name: patient ? `${patient.first_name} ${patient.last_name}` : "Unknown",
        patient_display_id: patient?.display_id ?? "",
        doctor_name: doctor ? `${doctor.first_name} ${doctor.last_name}` : "Unassigned",
      } satisfies TodayAppointmentRow;
    });
  } catch (error) {
    console.error("Error fetching today's appointments:", error);
    return [];
  }
}

export async function getPendingAppointments(supabase: SupabaseClient): Promise<PendingAppointmentRow[]> {
  try {
    const now = new Date();
    const clinicToday = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Manila",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
    const clinicNowTime = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Manila",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(now);

    const { data, error } = await supabase
      .from("appointments")
      .select(
        "appointment_id, display_id, appointment_date, appointment_time, type, status, patient_id, patients(first_name, last_name, patient_id)",
      )
      .eq("status", "pending")
      .or(
        `appointment_date.gt.${clinicToday},and(appointment_date.eq.${clinicToday},appointment_time.gt.${clinicNowTime})`,
      )
      .order("appointment_date", { ascending: true })
      .order("appointment_time", { ascending: true })
      .limit(11);

    if (error) throw error;

    return ((data || []) as any[]).map(apt => {
      const patient = Array.isArray(apt.patients) ? apt.patients[0] : apt.patients;

      return {
        appointment_id: apt.appointment_id,
        display_id: apt.display_id,
        appointment_date: apt.appointment_date,
        appointment_time: apt.appointment_time,
        type: apt.type,
        status: apt.status,
        patient_id: apt.patient_id,
        patient_name: patient ? `${patient.first_name} ${patient.last_name}` : "Unknown",
      } satisfies PendingAppointmentRow;
    });
  } catch (error) {
    console.error("Error fetching pending appointments:", error);
    return [];
  }
}
