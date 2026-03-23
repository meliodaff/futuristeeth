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

export async function markAppointmentInProgress(appointmentId: string) {
  const supabase = await createServerSupabaseClient();

  // Get current user from server-side auth
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { error: "Authentication failed. Please log in again." };
  }

  // Fetch appointment details
  const { data: appointment, error: fetchErr } = await supabase
    .from("appointments")
    .select("appointment_date, appointment_time, status, doctor_id")
    .eq("appointment_id", appointmentId)
    .single();

  if (fetchErr || !appointment) {
    return { error: "Appointment not found." };
  }

  // Validate status
  if (
    !["scheduled", "confirmed", "re_scheduled"].includes(appointment.status)
  ) {
    return {
      error: `Cannot start appointment with status: ${appointment.status}`,
    };
  }

  // Validate doctor authorization
  if (appointment.doctor_id !== user.id) {
    return { error: "You are not authorized to start this appointment." };
  }

  // Validate time window: -15 minutes to +30 minutes
  const appointmentDateTime = new Date(
    `${appointment.appointment_date}T${appointment.appointment_time}`,
  );
  const now = new Date();

  const minutesBefore = (appointmentDateTime.getTime() - now.getTime()) / 60000;
  const minutesAfter = (now.getTime() - appointmentDateTime.getTime()) / 60000;

  if (minutesBefore > 15) {
    return {
      error: `Appointment starts in ${Math.ceil(minutesBefore)} minutes. Please wait.`,
    };
  }

  if (minutesAfter > 30) {
    return {
      error: "Appointment start time has passed by more than 30 minutes.",
    };
  }

  // Update appointment status
  const { error: updateErr } = await supabase
    .from("appointments")
    .update({ status: "in_progress" })
    .eq("appointment_id", appointmentId);

  if (updateErr) {
    return { error: updateErr.message };
  }

  return { success: true };
}
