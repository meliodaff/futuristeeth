"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export type SaveMedicalHistoryInput = {
  patientId: string;
  allergies?: string[] | null;
  bloodType: string | null;
  // Backward compatibility: retained in input but no longer persisted.
  allergyNotes: string | null;
  currentMedications: string | null;
  otherConditions: string | null;
  smokingStatus: string | null;
  alcoholUse: string | null;
  generalNotes: string | null;
  pastIllnesses: string | null;
  previousSurgeries: string | null;
  isPregnant: boolean;
  hasDiabetes: boolean;
  hasHypertension: boolean;
  hasHeartDisease: boolean;
  hasBleedingDisorder: boolean;
};

function normalizeAllergiesFromInput(input: SaveMedicalHistoryInput): string[] {
  const directAllergies = Array.isArray(input.allergies)
    ? input.allergies.map((entry) => String(entry || "").trim()).filter(Boolean)
    : [];

  if (directAllergies.length > 0) {
    return directAllergies;
  }

  return String(input.allergyNotes || "")
    .split(/[\n,]/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export async function saveMedicalHistory(input: SaveMedicalHistoryInput) {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { error: "Authentication failed. Please log in again." };
  }

  const now = new Date().toISOString();
  const normalizedAllergies = normalizeAllergiesFromInput(input);

  const payload = {
    blood_type: input.bloodType || "unknown",
    allergies: normalizedAllergies,
    current_medications: input.currentMedications,
    other_conditions: input.otherConditions,
    smoking_status: input.smokingStatus || "non_smoker",
    alcohol_use: input.alcoholUse || "none",
    general_notes: input.generalNotes,
    past_illnesses: input.pastIllnesses,
    previous_surgeries: input.previousSurgeries,
    is_pregnant: input.isPregnant,
    has_diabetes: input.hasDiabetes,
    has_hypertension: input.hasHypertension,
    has_heart_disease: input.hasHeartDisease,
    has_bleeding_disorder: input.hasBleedingDisorder,
    updated_at: now,
    updated_by: user.id,
  };

  const upsertResult = await supabase
    .from("medical_history")
    .upsert(
      { patient_id: input.patientId, ...payload },
      { onConflict: "patient_id" },
    )
    .select("updated_at")
    .maybeSingle();

  if (upsertResult.error?.code === "42P10") {
    // Fallback: no unique index on patient_id for upsert conflict resolution
    const updateResult = await supabase
      .from("medical_history")
      .update(payload)
      .eq("patient_id", input.patientId)
      .select("updated_at");

    if (updateResult.error) {
      return { error: updateResult.error.message };
    }

    if (!updateResult.data || updateResult.data.length === 0) {
      const insertResult = await supabase
        .from("medical_history")
        .insert({ patient_id: input.patientId, ...payload })
        .select("updated_at")
        .maybeSingle();

      if (insertResult.error) return { error: insertResult.error.message };

      revalidatePath(`/doctor/patients/${input.patientId}`);
      return { success: true, updatedAt: insertResult.data?.updated_at ?? now };
    }

    revalidatePath(`/doctor/patients/${input.patientId}`);
    return {
      success: true,
      updatedAt: updateResult.data[0]?.updated_at ?? now,
    };
  }

  if (upsertResult.error) {
    return { error: upsertResult.error.message };
  }

  revalidatePath(`/doctor/patients/${input.patientId}`);
  return { success: true, updatedAt: upsertResult.data?.updated_at ?? now };
}
