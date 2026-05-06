"use server";

import { revalidatePath } from "next/cache";
import { getClinicDateTime } from "@/lib/date/clinicTime";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/lib/data/auditLogs";
import { writeRoleNotifications } from "@/lib/data/notifications";

interface CreateAppointmentInput {
  patient_id: string;
  doctor_id: string;
  appointment_date: string;
  appointment_time: string;
  duration_minutes: number;
  type: string;
  reason: string | null;
  receptionist_notes: string | null;
  source?: string;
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

  const appointmentTimestamp = new Date(
    `${input.appointment_date}T${appointmentTime}`,
  ).getTime();
  if (
    Number.isFinite(appointmentTimestamp) &&
    appointmentTimestamp < Date.now()
  ) {
    return {
      error:
        "Appointments cannot be scheduled in the past. Please choose a future time.",
    };
  }

  // Check for conflicts with confirmed appointments only
  const { data: conflictingAppointment, error: conflictError } = await supabase
    .from("appointments")
    .select("appointment_id")
    .eq("doctor_id", input.doctor_id)
    .eq("appointment_date", input.appointment_date)
    .eq("appointment_time", appointmentTime)
    .eq("status", "confirmed")
    .maybeSingle();

  if (conflictError) {
    return { error: conflictError.message };
  }

  if (conflictingAppointment) {
    return {
      error:
        "This time slot is no longer available. Another confirmed appointment exists at this time.",
    };
  }

  // Insert appointment
  const { data: createdAppointment, error: insertErr } = await supabase
    .from("appointments")
    .insert([
      {
        patient_id: input.patient_id.trim(),
        doctor_id: input.doctor_id.trim(),
        booked_by: user.id,
        appointment_date: input.appointment_date,
        appointment_time: appointmentTime,
        duration_minutes: input.duration_minutes,
        type: input.type,
        status: "confirmed",
        reason: input.reason?.trim() || null,
        receptionist_notes: input.receptionist_notes?.trim() || null,
      },
    ])
    .select("appointment_id, patient_id")
    .single();

  if (insertErr) {
    return { error: insertErr.message };
  }

  const { data: actorUser } = await supabase
    .from("users")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  await writeAuditLog(supabase, {
    action: "appointment_created",
    entityType: "appointment",
    entityId: createdAppointment?.appointment_id || null,
    actorUserId: user.id,
    actorRole: actorUser?.role || null,
    patientId: createdAppointment?.patient_id || input.patient_id || null,
    appointmentId: createdAppointment?.appointment_id || null,
    severity: "info",
    summary: "Appointment created",
    metadata: {
      status: "confirmed",
      appointmentDate: input.appointment_date,
      appointmentTime,
      durationMinutes: input.duration_minutes,
      type: input.type,
      source: input.source || "appointments_module",
    },
  });

  // Revalidate cache
  revalidatePath("/doctor/home");
  revalidatePath("/doctor/appointment");

  return { success: true };
}

interface CreatePatientAppointmentInput {
  patient_id: string;
  doctor_id: string;
  appointment_date: string;
  appointment_time: string;
  duration_minutes: number;
  type: string;
  reason: string | null;
}

export async function createPatientAppointment(
  input: CreatePatientAppointmentInput,
) {
  const supabase = await createServerSupabaseClient();
  const durationMinutes = 30;

  // Get current user from server-side auth
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { error: "Authentication failed. Please log in again." };
  }

  // Verify the patient belongs to the authenticated user.
  const { data: patientOwnership, error: patientOwnershipError } =
    await supabase
      .from("patients")
      .select("patient_id")
      .eq("patient_id", input.patient_id)
      .eq("user_id", user.id)
      .maybeSingle();

  if (patientOwnershipError) {
    return { error: patientOwnershipError.message };
  }

  if (!patientOwnership) {
    return { error: "Unauthorized: patient record mismatch." };
  }

  // Hard validation: a medical history record must exist before booking.
  const { data: medicalHistory, error: medicalHistoryError } = await supabase
    .from("medical_history")
    .select("history_id")
    .eq("patient_id", input.patient_id)
    .maybeSingle();

  if (medicalHistoryError) {
    return { error: medicalHistoryError.message };
  }

  if (!medicalHistory) {
    return {
      error:
        "Please complete your medical history before booking an appointment.",
    };
  }

  // Format appointment time
  const appointmentTime =
    input.appointment_time.length === 5
      ? input.appointment_time + ":00"
      : input.appointment_time;

  const appointmentTimestamp = new Date(
    `${input.appointment_date}T${appointmentTime}`,
  ).getTime();
  if (
    Number.isFinite(appointmentTimestamp) &&
    appointmentTimestamp < Date.now()
  ) {
    return {
      error:
        "Appointments cannot be scheduled in the past. Please choose a future time.",
    };
  }

  // Validate clinic hours (10am - 6pm)
  const [hours, minutes] = appointmentTime.split(":").map(Number);
  const totalMinutes = hours * 60 + minutes;
  const CLINIC_START = 10 * 60; // 10:00 AM
  const CLINIC_END = 18 * 60; // 6:00 PM

  if (
    totalMinutes < CLINIC_START ||
    totalMinutes + durationMinutes > CLINIC_END
  ) {
    return {
      error:
        "Appointments must be between 10:00 AM and 6:00 PM. Please select a different time.",
    };
  }

  // Check for conflicts with confirmed appointments only
  const { data: conflictingAppointment, error: conflictError } = await supabase
    .from("appointments")
    .select("appointment_id")
    .eq("doctor_id", input.doctor_id)
    .eq("appointment_date", input.appointment_date)
    .eq("appointment_time", appointmentTime)
    .eq("status", "confirmed")
    .maybeSingle();

  if (conflictError) {
    return { error: conflictError.message };
  }

  if (conflictingAppointment) {
    return {
      error:
        "This time slot is no longer available. Another confirmed appointment exists at this time.",
    };
  }

  // Prevent duplicate active bookings of the same slot for the same patient.
  const { data: existingPatientSlotBooking, error: existingPatientSlotError } =
    await supabase
      .from("appointments")
      .select("appointment_id")
      .eq("doctor_id", input.doctor_id)
      .eq("patient_id", input.patient_id)
      .eq("appointment_date", input.appointment_date)
      .eq("appointment_time", appointmentTime)
      .in("status", ["pending", "confirmed", "re_scheduled", "in_progress"])
      .limit(1)
      .maybeSingle();

  if (existingPatientSlotError) {
    return { error: existingPatientSlotError.message };
  }

  if (existingPatientSlotBooking) {
    return {
      error:
        "You already have an active appointment request for this time slot.",
    };
  }

  // Insert appointment with pending status
  const { data: insertedAppointment, error: insertErr } = await supabase
    .from("appointments")
    .insert([
      {
        patient_id: input.patient_id.trim(),
        doctor_id: input.doctor_id.trim(),
        booked_by: user.id,
        appointment_date: input.appointment_date,
        appointment_time: appointmentTime,
        duration_minutes: durationMinutes,
        type: input.type,
        status: "pending",
        reason: input.reason?.trim() || null,
        receptionist_notes: null,
      },
    ])
    .select("appointment_id, display_id")
    .single();

  if (insertErr) {
    return { error: insertErr.message };
  }

  const { data: patientRow } = await supabase
    .from("patients")
    .select("first_name,last_name")
    .eq("patient_id", input.patient_id)
    .maybeSingle();

  const patientName = [patientRow?.first_name, patientRow?.last_name]
    .map((value) => String(value || "").trim())
    .filter(Boolean)
    .join(" ")
    .trim();
  const appointmentRef = String(insertedAppointment?.display_id || "").trim();

  await writeRoleNotifications(supabase, {
    role: "receptionist",
    type: "appointment_reminder",
    title: "Pending Appointment Request",
    message: `New pending appointment${appointmentRef ? ` (${appointmentRef})` : ""} needs confirmation.${patientName ? ` Patient: ${patientName}` : ""} | Date: ${input.appointment_date} | Time: ${appointmentTime} | Type: ${input.type}.`,
    relatedId: insertedAppointment.appointment_id,
    relatedType: "appointment",
  });

  // Revalidate cache
  revalidatePath("/patient/appointment");
  revalidatePath("/patient/home");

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

  // Fetch doctor profile and appointment details in parallel to reduce latency.
  const [doctorResult, appointmentResult] = await Promise.all([
    supabase
      .from("doctors")
      .select("doctor_id")
      .eq("user_id", user.id)
      .single(),
    supabase
      .from("appointments")
      .select(
        "appointment_date, appointment_time, duration_minutes, status, doctor_id, patient_id",
      )
      .eq("appointment_id", appointmentId)
      .single(),
  ]);

  const { data: userDoctorData, error: doctorFetchErr } = doctorResult;
  const { data: appointment, error: fetchErr } = appointmentResult;

  if (doctorFetchErr || !userDoctorData) {
    return { error: "Doctor profile not found." };
  }

  const userDoctorId = userDoctorData.doctor_id;

  if (fetchErr || !appointment) {
    return { error: "Appointment not found." };
  }

  // Validate status
  if (!["pending", "confirmed", "re_scheduled"].includes(appointment.status)) {
    return {
      error: `Cannot start appointment with status: ${appointment.status}`,
    };
  }

  // Validate doctor authorization
  if (appointment.doctor_id !== userDoctorId) {
    return { error: "You are not authorized to start this appointment." };
  }

  // Validate time window: opens 15 minutes before the scheduled start.
  const appointmentDateTime = getClinicDateTime(
    appointment.appointment_date,
    appointment.appointment_time,
  );
  const now = new Date();

  if (!appointmentDateTime) {
    return { error: "Appointment time details are missing." };
  }

  const windowStart = new Date(appointmentDateTime.getTime() - 15 * 60000);

  if (now < windowStart) {
    const minutesBeforeWindow = (windowStart.getTime() - now.getTime()) / 60000;
    return {
      error: `Appointment window opens in ${Math.ceil(minutesBeforeWindow)} minutes.`,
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

  await writeAuditLog(supabase, {
    action: "appointment_status_changed",
    entityType: "appointment",
    entityId: appointmentId,
    actorUserId: user.id,
    actorRole: "doctor",
    patientId: appointment.patient_id || null,
    appointmentId,
    severity: "info",
    summary: "Appointment marked as in progress",
    metadata: {
      previousStatus: appointment.status,
      nextStatus: "in_progress",
      source: "doctor_home_next_appointment",
    },
  });

  // Revalidate cache
  revalidatePath("/doctor/home");
  revalidatePath("/doctor/appointment");

  return { success: true };
}

// Check if patient has medical history records
export async function checkPatientMedicalHistory(patientId: string) {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return {
      hasHistory: false,
      error: "Authentication failed. Please log in again.",
    };
  }

  try {
    const { data: patientOwnership, error: patientOwnershipError } =
      await supabase
        .from("patients")
        .select("patient_id")
        .eq("patient_id", patientId)
        .eq("user_id", user.id)
        .maybeSingle();

    if (patientOwnershipError) {
      return { hasHistory: false, error: patientOwnershipError.message };
    }

    if (!patientOwnership) {
      return {
        hasHistory: false,
        error: "Unauthorized: patient record mismatch.",
      };
    }

    const { data: medicalHistory, error } = await supabase
      .from("medical_history")
      .select("history_id")
      .eq("patient_id", patientId)
      .maybeSingle();

    if (error) {
      return { hasHistory: false, error: error.message };
    }

    return { hasHistory: !!medicalHistory };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to check medical history";
    return { hasHistory: false, error: message };
  }
}

// Delete/Cancel appointment from patient side
export async function deletePatientAppointment(
  appointmentId: string,
  patientId: string,
  cancellationReason: string,
) {
  const supabase = await createServerSupabaseClient();

  // Get current user from server-side auth
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { error: "Authentication failed. Please log in again." };
  }

  // Verify appointment belongs to patient
  const { data: appointment, error: fetchErr } = await supabase
    .from("appointments")
    .select("patient_id, status")
    .eq("appointment_id", appointmentId)
    .single();

  if (fetchErr || !appointment) {
    return { error: "Appointment not found." };
  }

  if (appointment.patient_id !== patientId) {
    return { error: "You are not authorized to cancel this appointment." };
  }

  // Can only cancel pending, confirmed, or re-scheduled appointments
  if (!["pending", "confirmed", "re_scheduled"].includes(appointment.status)) {
    return {
      error: `Cannot cancel appointment with status: ${appointment.status}`,
    };
  }

  const normalizedReason = String(cancellationReason || "").trim();
  if (!normalizedReason) {
    return { error: "Cancellation reason is required." };
  }

  // Update appointment status to cancelled
  const { error: updateErr } = await supabase
    .from("appointments")
    .update({
      status: "cancelled",
      cancelled_by: user.id,
      cancelled_at: new Date().toISOString(),
      cancellation_reason: normalizedReason,
    })
    .eq("appointment_id", appointmentId);

  if (updateErr) {
    return { error: updateErr.message };
  }

  // Revalidate cache
  revalidatePath("/patient/appointment");
  revalidatePath("/patient/home");

  return { success: true };
}
