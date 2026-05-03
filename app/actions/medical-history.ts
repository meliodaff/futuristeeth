"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { writeRoleNotifications } from "@/lib/data/notifications";
import { writeAuditLog } from "@/lib/data/auditLogs";

interface MedicalHistoryInput {
  patient_id: string;
  blood_type: string;
  allergies: string[];
  allergy_notes: string | null;
  current_medications: string | null;
  past_illnesses: string | null;
  previous_surgeries: string | null;
  smoking_status: string;
  alcohol_use: string;
  is_pregnant: boolean;
  has_diabetes: boolean;
  has_hypertension: boolean;
  has_heart_disease: boolean;
  has_bleeding_disorder: boolean;
  has_allergies: boolean;
  other_conditions: string | null;
  general_notes: string | null;
}

// Validation function
function validateMedicalHistory(input: MedicalHistoryInput): string | null {
  // Validate patient_id
  if (!input.patient_id || typeof input.patient_id !== "string") {
    return "Invalid patient ID";
  }

  // Validate blood type if provided
  if (
    input.blood_type &&
    !["unknown", "O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"].includes(
      input.blood_type,
    )
  ) {
    return "Invalid blood type selected";
  }

  // Validate allergies array
  if (!Array.isArray(input.allergies)) {
    return "Allergies must be an array";
  }

  // Validate string fields don't exceed reasonable limits
  const MAX_LENGTH = 5000;
  const textFields = [
    "allergy_notes",
    "current_medications",
    "past_illnesses",
    "previous_surgeries",
    "other_conditions",
    "general_notes",
  ];

  for (const field of textFields) {
    const value = input[field as keyof MedicalHistoryInput];
    if (value && typeof value === "string" && value.length > MAX_LENGTH) {
      return `${field} exceeds maximum length of ${MAX_LENGTH} characters`;
    }
  }

  // Validate smoking and alcohol status
  const validSmoking = [
    "non_smoker",
    "former_smoker",
    "occasional",
    "regular",
    "heavy",
  ];
  const validAlcohol = ["none", "occasional", "moderate", "heavy"];

  if (!validSmoking.includes(input.smoking_status)) {
    return "Invalid smoking status";
  }

  if (!validAlcohol.includes(input.alcohol_use)) {
    return "Invalid alcohol use status";
  }

  // Validate boolean fields
  if (
    typeof input.is_pregnant !== "boolean" ||
    typeof input.has_diabetes !== "boolean" ||
    typeof input.has_hypertension !== "boolean" ||
    typeof input.has_heart_disease !== "boolean" ||
    typeof input.has_bleeding_disorder !== "boolean" ||
    typeof input.has_allergies !== "boolean"
  ) {
    return "Invalid health condition values";
  }

  return null;
}

export async function saveMedicalHistory(input: MedicalHistoryInput) {
  const supabase = await createServerSupabaseClient();

  // Get current user from server-side auth
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { error: "Authentication failed. Please log in again." };
  }

  // Validate input
  const validationError = validateMedicalHistory(input);
  if (validationError) {
    return { error: validationError };
  }

  try {
    // Verify patient ownership
    const { data: patientData } = await supabase
      .from("patients")
      .select("patient_id")
      .eq("patient_id", input.patient_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!patientData) {
      return { error: "Unauthorized: Cannot access this patient's records" };
    }

    // Check if medical history already exists
    const { data: existingHistory } = await supabase
      .from("medical_history")
      .select("history_id")
      .eq("patient_id", input.patient_id)
      .maybeSingle();

    const now = new Date().toISOString();

    if (existingHistory) {
      // Update existing record
      const { error: updateErr } = await supabase
        .from("medical_history")
        .update({
          blood_type: input.blood_type || "unknown",
          allergies: input.allergies,
          allergy_notes: input.allergy_notes?.trim() || null,
          current_medications: input.current_medications?.trim() || null,
          past_illnesses: input.past_illnesses?.trim() || null,
          previous_surgeries: input.previous_surgeries?.trim() || null,
          smoking_status: input.smoking_status || "non_smoker",
          alcohol_use: input.alcohol_use || "none",
          is_pregnant: input.is_pregnant,
          has_diabetes: input.has_diabetes,
          has_hypertension: input.has_hypertension,
          has_heart_disease: input.has_heart_disease,
          has_bleeding_disorder: input.has_bleeding_disorder,
          has_allergies: input.has_allergies,
          other_conditions: input.other_conditions?.trim() || null,
          general_notes: input.general_notes?.trim() || null,
          updated_at: now,
        })
        .eq("patient_id", input.patient_id);

      if (updateErr) {
        return { error: updateErr.message };
      }
    } else {
      // Insert new record
      const { error: insertErr } = await supabase
        .from("medical_history")
        .insert([
          {
            patient_id: input.patient_id,
            blood_type: input.blood_type || "unknown",
            allergies: input.allergies,
            allergy_notes: input.allergy_notes?.trim() || null,
            current_medications: input.current_medications?.trim() || null,
            past_illnesses: input.past_illnesses?.trim() || null,
            previous_surgeries: input.previous_surgeries?.trim() || null,
            smoking_status: input.smoking_status || "non_smoker",
            alcohol_use: input.alcohol_use || "none",
            is_pregnant: input.is_pregnant,
            has_diabetes: input.has_diabetes,
            has_hypertension: input.has_hypertension,
            has_heart_disease: input.has_heart_disease,
            has_bleeding_disorder: input.has_bleeding_disorder,
            has_allergies: input.has_allergies,
            other_conditions: input.other_conditions?.trim() || null,
            general_notes: input.general_notes?.trim() || null,
            created_at: now,
            updated_at: now,
          },
        ]);

      if (insertErr) {
        return { error: insertErr.message };
      }
    }

    // Revalidate cache
    revalidatePath("/patient/records");
    revalidatePath("/patient/appointment");
    revalidatePath("/patient/home");

    // Get patient name for the notification
    const { data: nameData } = await supabase
      .from("patients")
      .select("first_name, last_name, display_id")
      .eq("patient_id", input.patient_id)
      .maybeSingle();

    const patientName = nameData
      ? `${nameData.first_name} ${nameData.last_name}`.trim()
      : "A patient";
    const patientDisplayId = nameData?.display_id || input.patient_id;

    // Notify all doctors
    await writeRoleNotifications(supabase, {
      role: "doctor",
      type: "general",
      title: "Medical History Updated",
      message: `${patientName} (${patientDisplayId}) has updated their medical history.`,
      relatedId: input.patient_id,
      relatedType: "patient",
      excludeUserId: user.id,
    });

    // Write audit log
    await writeAuditLog(supabase, {
      action: "medical_history_updated",
      entityType: "patient",
      entityId: input.patient_id,
      actorUserId: user.id,
      actorRole: "patient",
      patientId: input.patient_id,
      severity: "info",
      summary: "Patient updated their medical history",
      metadata: {
        patientDisplayId,
      },
    });

    return { success: true };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to save medical history";
    return { error: message };
  }
}

export async function getMedicalHistory(patientId: string) {
  const supabase = await createServerSupabaseClient();

  // Get current user to verify ownership
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { history: null, error: "Authentication failed" };
  }

  try {
    // Verify patient ownership
    const { data: patientData } = await supabase
      .from("patients")
      .select("patient_id")
      .eq("patient_id", patientId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!patientData) {
      return {
        history: null,
        error: "Unauthorized: Cannot access this patient's records",
      };
    }

    const { data: history, error } = await supabase
      .from("medical_history")
      .select("*")
      .eq("patient_id", patientId)
      .maybeSingle();

    if (error) {
      return { history: null, error: error.message };
    }

    return { history, error: null };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch medical history";
    return { history: null, error: message };
  }
}
