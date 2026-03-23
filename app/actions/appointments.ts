"use server";

import { createServerSupabaseClient } from "@/lib/supabase/server";

interface CreateAppointmentInput {
  patient_id: string;
  doctor_id: string;
  appointment_date: string;
  appointment_time: string;
  duration_minutes: number;
  type: string;
  reason: string | null;
  receptionist_notes: string | null;
}

export async function createAppointment(input: CreateAppointmentInput) {
  const supabase = await createServerSupabaseClient();

  // Get current user from server-side auth
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { error: "Authentication failed. Please log in again." };
  }

  console.log(user);

  // Format appointment time
  const appointmentTime =
    input.appointment_time.length === 5
      ? input.appointment_time + ":00"
      : input.appointment_time;

  // Insert appointment
  const { error: insertErr } = await supabase.from("appointments").insert([
    {
      patient_id: input.patient_id.trim(),
      doctor_id: input.doctor_id.trim(),
      booked_by: user.id,
      appointment_date: input.appointment_date,
      appointment_time: appointmentTime,
      duration_minutes: input.duration_minutes,
      type: input.type,
      status: "scheduled",
      reason: input.reason?.trim() || null,
      receptionist_notes: input.receptionist_notes?.trim() || null,
    },
  ]);

  if (insertErr) {
    return { error: insertErr.message };
  }

  return { success: true };
}
