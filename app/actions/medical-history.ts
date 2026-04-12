"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";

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
  other_conditions: string | null;
  general_notes: string | null;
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

  try {
    // Check if medical history already exists
    const { data: existingHistory } = await supabase
      .from("medical_history")
      .select("history_id")
      .eq("patient_id", input.patient_id)
      .maybeSingle();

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
          other_conditions: input.other_conditions?.trim() || null,
          general_notes: input.general_notes?.trim() || null,
          updated_by: user.id,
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
            other_conditions: input.other_conditions?.trim() || null,
            general_notes: input.general_notes?.trim() || null,
            updated_by: user.id,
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

    return { success: true };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to save medical history";
    return { error: message };
  }
}

export async function getMedicalHistory(patientId: string) {
  const supabase = await createServerSupabaseClient();

  try {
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
