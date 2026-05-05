"use server";

import bcrypt from "bcryptjs";
import sharp from "sharp";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const PROFILE_PHOTO_BUCKET = "profile-photos";

async function removeExistingPatientProfilePhotos(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  userId: string,
) {
  const { data: folderObjects, error: listError } = await supabase.storage
    .from(PROFILE_PHOTO_BUCKET)
    .list(userId, {
      limit: 100,
      offset: 0,
      sortBy: { column: "name", order: "asc" },
    });

  if (listError) {
    throw new Error(listError.message);
  }

  const pathsToRemove = (folderObjects || [])
    .map((entry) => entry.name)
    .filter(Boolean)
    .map((name) => `${userId}/${name}`);

  if (pathsToRemove.length === 0) {
    return;
  }

  const { error } = await supabase.storage
    .from(PROFILE_PHOTO_BUCKET)
    .remove(pathsToRemove);

  if (
    error &&
    !String(error.message || "")
      .toLowerCase()
      .includes("not found")
  ) {
    throw new Error(error.message);
  }
}

export type PatientProfileRow = {
  patient_id: string;
  display_id: string | null;
  first_name: string | null;
  last_name: string | null;
  date_of_birth: string | null;
  gender: string | null;
  occupation: string | null;
  religion: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  province: string | null;
  zip_code: string | null;
  facebook_link: string | null;
  emergency_contact_name: string | null;
  emergency_contact_number: string | null;
  emergency_contact_rel: string | null;
  profile_photo_url: string | null;
  created_at: string | null;
};

type PatientProfileDbRow = PatientProfileRow & {
  emergency_contact_phone?: string | null;
};

const normalizePatientProfileRow = (
  row: PatientProfileDbRow,
): PatientProfileRow => ({
  ...row,
  emergency_contact_number:
    row.emergency_contact_number ?? row.emergency_contact_phone ?? null,
});

export type MedicalSnapshotRow = {
  blood_type: string | null;
  allergies: string[] | null;
  has_allergies: boolean | null;
  allergy_notes: string | null;
  current_medications: string | null;
  has_diabetes: boolean | null;
  has_hypertension: boolean | null;
  has_heart_disease: boolean | null;
  has_bleeding_disorder: boolean | null;
  is_pregnant: boolean | null;
  other_conditions: string | null;
  updated_at: string | null;
};

export type ConsentDecision = "accepted" | "declined";

export type ConsentFormWithResponse = {
  consent_form_id: string;
  form_key: string;
  title: string;
  description: string | null;
  is_required: boolean;
  version: {
    consent_form_version_id: string;
    version_label: string;
    content_markdown: string;
    effective_at: string;
  };
  existing_decision: ConsentDecision | null;
  responded_at: string | null;
};

type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

async function getAuthenticatedUser() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { supabase, user: null as null, error: "Unauthorized" };
  }

  return { supabase, user, error: null as null };
}

export async function loadPatientProfileAction(): Promise<
  ActionResult<{
    patient: PatientProfileRow;
    medical: MedicalSnapshotRow | null;
    loginEmail: string;
    consentForms: ConsentFormWithResponse[];
  }>
> {
  const { supabase, user, error } = await getAuthenticatedUser();
  if (error || !user) {
    return { ok: false, error: "Unable to load profile. Please log in again." };
  }

  const { data: patient, error: patientError } = await supabase
    .from("patients")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (patientError || !patient) {
    return {
      ok: false,
      error: patientError?.message || "Patient profile not found.",
    };
  }

  const { data: medical } = await supabase
    .from("medical_history")
    .select(
      "blood_type, allergies, allergy_notes, current_medications, has_diabetes, has_hypertension, has_heart_disease, has_bleeding_disorder, has_allergies, is_pregnant, other_conditions, updated_at",
    )
    .eq("patient_id", patient.patient_id)
    .maybeSingle();

  const { data: formsData, error: formsError } = await supabase
    .from("consent_forms")
    .select("consent_form_id, form_key, title, description, is_required")
    .eq("is_active", true)
    .order("title", { ascending: true });

  if (formsError) {
    return { ok: false, error: formsError.message };
  }

  const formIds = (formsData || []).map((form) => form.consent_form_id);
  let consentForms: ConsentFormWithResponse[] = [];

  if (formIds.length > 0) {
    const { data: versionsData, error: versionsError } = await supabase
      .from("consent_form_versions")
      .select(
        "consent_form_version_id, consent_form_id, version_label, content_markdown, effective_at",
      )
      .eq("is_active", true)
      .in("consent_form_id", formIds)
      .order("effective_at", { ascending: false });

    if (versionsError) {
      return { ok: false, error: versionsError.message };
    }

    const latestVersionByForm = new Map<
      string,
      {
        consent_form_version_id: string;
        consent_form_id: string;
        version_label: string;
        content_markdown: string;
        effective_at: string;
      }
    >();

    for (const version of versionsData || []) {
      if (!latestVersionByForm.has(version.consent_form_id)) {
        latestVersionByForm.set(version.consent_form_id, version);
      }
    }

    const activeVersionIds = Array.from(latestVersionByForm.values()).map(
      (version) => version.consent_form_version_id,
    );

    let responsesByVersion = new Map<
      string,
      { decision: ConsentDecision; responded_at: string | null }
    >();

    if (activeVersionIds.length > 0) {
      const { data: responsesData, error: responsesError } = await supabase
        .from("patient_consent_responses")
        .select("consent_form_version_id, decision, responded_at")
        .eq("patient_id", patient.patient_id)
        .in("consent_form_version_id", activeVersionIds);

      if (responsesError) {
        return { ok: false, error: responsesError.message };
      }

      responsesByVersion = new Map(
        (responsesData || []).map((row) => [
          row.consent_form_version_id,
          {
            decision: row.decision as ConsentDecision,
            responded_at: row.responded_at,
          },
        ]),
      );
    }

    consentForms = (formsData || [])
      .map((form) => {
        const version = latestVersionByForm.get(form.consent_form_id);
        if (!version) return null;

        const response = responsesByVersion.get(
          version.consent_form_version_id,
        );

        return {
          consent_form_id: form.consent_form_id,
          form_key: form.form_key,
          title: form.title,
          description: form.description,
          is_required: Boolean(form.is_required),
          version: {
            consent_form_version_id: version.consent_form_version_id,
            version_label: version.version_label,
            content_markdown: version.content_markdown,
            effective_at: version.effective_at,
          },
          existing_decision: response?.decision || null,
          responded_at: response?.responded_at || null,
        } as ConsentFormWithResponse;
      })
      .filter((item): item is ConsentFormWithResponse => Boolean(item));
  }

  return {
    ok: true,
    data: {
      patient: normalizePatientProfileRow(patient as PatientProfileDbRow),
      medical: (medical as MedicalSnapshotRow | null) || null,
      loginEmail: user.email || "",
      consentForms,
    },
  };
}

export async function submitPatientConsentResponsesAction(input: {
  responses: Array<{ consent_form_id: string; decision: ConsentDecision }>;
}): Promise<ActionResult<{ insertedCount: number; message: string }>> {
  const { supabase, user, error } = await getAuthenticatedUser();
  if (error || !user) {
    return { ok: false, error: "Unauthorized" };
  }

  const normalizedResponses = (input.responses || []).filter(
    (response) =>
      response?.consent_form_id &&
      (response.decision === "accepted" || response.decision === "declined"),
  );

  if (normalizedResponses.length === 0) {
    return { ok: false, error: "No consent responses to submit." };
  }

  const uniqueFormIds = Array.from(
    new Set(normalizedResponses.map((response) => response.consent_form_id)),
  );

  const decisionByFormId = new Map<string, ConsentDecision>();
  for (const response of normalizedResponses) {
    decisionByFormId.set(response.consent_form_id, response.decision);
  }

  const { data: patient, error: patientLookupError } = await supabase
    .from("patients")
    .select("patient_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (patientLookupError || !patient?.patient_id) {
    return { ok: false, error: "Patient profile not found." };
  }

  const { data: requiredForms, error: requiredFormsError } = await supabase
    .from("consent_forms")
    .select("consent_form_id")
    .eq("is_active", true)
    .eq("is_required", true);

  if (requiredFormsError) {
    return { ok: false, error: requiredFormsError.message };
  }

  const requiredFormIds = new Set(
    (requiredForms || []).map((form) => form.consent_form_id),
  );

  const hasAllRequiredResponses = Array.from(requiredFormIds).every((formId) =>
    decisionByFormId.has(formId),
  );

  if (!hasAllRequiredResponses) {
    return { ok: false, error: "Please answer all required consent forms." };
  }

  const { data: versionsData, error: versionsError } = await supabase
    .from("consent_form_versions")
    .select("consent_form_version_id, consent_form_id, effective_at")
    .eq("is_active", true)
    .in("consent_form_id", uniqueFormIds)
    .order("effective_at", { ascending: false });

  if (versionsError) {
    return { ok: false, error: versionsError.message };
  }

  const latestVersionByForm = new Map<
    string,
    { consent_form_version_id: string; consent_form_id: string }
  >();

  for (const version of versionsData || []) {
    if (!latestVersionByForm.has(version.consent_form_id)) {
      latestVersionByForm.set(version.consent_form_id, version);
    }
  }

  if (latestVersionByForm.size !== uniqueFormIds.length) {
    return {
      ok: false,
      error:
        "Some consent forms do not have active versions yet. Please contact clinic staff.",
    };
  }

  const targetVersionIds = Array.from(latestVersionByForm.values()).map(
    (version) => version.consent_form_version_id,
  );

  const { data: existingRows, error: existingRowsError } = await supabase
    .from("patient_consent_responses")
    .select("consent_form_version_id")
    .eq("patient_id", patient.patient_id)
    .in("consent_form_version_id", targetVersionIds);

  if (existingRowsError) {
    return { ok: false, error: existingRowsError.message };
  }

  const existingVersionIds = new Set(
    (existingRows || []).map((row) => row.consent_form_version_id),
  );

  const rowsToInsert = Array.from(latestVersionByForm.values())
    .filter(
      (version) => !existingVersionIds.has(version.consent_form_version_id),
    )
    .map((version) => ({
      patient_id: patient.patient_id,
      consent_form_id: version.consent_form_id,
      consent_form_version_id: version.consent_form_version_id,
      decision: decisionByFormId.get(
        version.consent_form_id,
      ) as ConsentDecision,
      responded_by: user.id,
      response_source: "patient_portal",
      responded_at: new Date().toISOString(),
    }));

  if (rowsToInsert.length === 0) {
    return {
      ok: true,
      data: {
        insertedCount: 0,
        message:
          "Consent responses were already submitted for current versions.",
      },
    };
  }

  const { error: insertError } = await supabase
    .from("patient_consent_responses")
    .insert(rowsToInsert);

  if (insertError) {
    return { ok: false, error: insertError.message };
  }

  return {
    ok: true,
    data: {
      insertedCount: rowsToInsert.length,
      message: "Consent responses submitted successfully.",
    },
  };
}

export async function updatePatientProfileSectionAction(input: {
  fields: Record<string, string | null>;
}): Promise<ActionResult<{ patient: PatientProfileRow }>> {
  const { supabase, user, error } = await getAuthenticatedUser();
  if (error || !user) {
    return { ok: false, error: "Unauthorized" };
  }

  const { data: patient, error: patientLookupError } = await supabase
    .from("patients")
    .select("patient_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (patientLookupError || !patient?.patient_id) {
    return { ok: false, error: "Patient profile not found." };
  }

  const fieldsToUpdate = { ...input.fields };
  if ("emergency_contact_number" in fieldsToUpdate) {
    fieldsToUpdate.emergency_contact_phone =
      fieldsToUpdate.emergency_contact_number;
    delete fieldsToUpdate.emergency_contact_number;
  }

  const { data: updatedPatient, error: updateError } = await supabase
    .from("patients")
    .update({ ...fieldsToUpdate, updated_at: new Date().toISOString() })
    .eq("patient_id", patient.patient_id)
    .select("*")
    .maybeSingle();

  if (updateError || !updatedPatient) {
    return { ok: false, error: updateError?.message || "Update failed." };
  }

  return {
    ok: true,
    data: {
      patient: normalizePatientProfileRow(
        updatedPatient as PatientProfileDbRow,
      ),
    },
  };
}

export async function uploadPatientProfilePhotoAction(
  formData: FormData,
): Promise<ActionResult<{ patient: PatientProfileRow }>> {
  const file = formData.get("file") as File | null;
  if (!file) {
    return { ok: false, error: "No file selected." };
  }

  if (!file.type.startsWith("image/")) {
    return { ok: false, error: "Only image files are allowed." };
  }

  const { supabase, user, error } = await getAuthenticatedUser();
  if (error || !user) {
    return { ok: false, error: "Unauthorized" };
  }

  const { data: patient, error: patientLookupError } = await supabase
    .from("patients")
    .select("patient_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (patientLookupError || !patient?.patient_id) {
    return { ok: false, error: "Patient profile not found." };
  }

  const inputBuffer = Buffer.from(await file.arrayBuffer());
  let webpBuffer: Buffer;

  try {
    webpBuffer = await sharp(inputBuffer)
      .rotate()
      .resize({
        width: 1200,
        height: 1200,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 80, effort: 4 })
      .toBuffer();
  } catch {
    return {
      ok: false,
      error: "Failed to process image. Please upload a valid photo.",
    };
  }

  try {
    await removeExistingPatientProfilePhotos(supabase, user.id);
  } catch (removeError) {
    return {
      ok: false,
      error:
        removeError instanceof Error
          ? removeError.message
          : "Failed to remove previous profile photo.",
    };
  }

  const storagePath = `${user.id}/${Date.now()}.webp`;

  const { error: uploadError } = await supabase.storage
    .from(PROFILE_PHOTO_BUCKET)
    .upload(storagePath, webpBuffer, {
      upsert: false,
      contentType: "image/webp",
    });

  if (uploadError) {
    return { ok: false, error: uploadError.message };
  }

  const { data: publicUrlData } = supabase.storage
    .from(PROFILE_PHOTO_BUCKET)
    .getPublicUrl(storagePath);

  const { data: updatedPatient, error: updateError } = await supabase
    .from("patients")
    .update({
      profile_photo_url: publicUrlData.publicUrl || null,
      updated_at: new Date().toISOString(),
    })
    .eq("patient_id", patient.patient_id)
    .select("*")
    .maybeSingle();

  if (updateError || !updatedPatient) {
    return {
      ok: false,
      error:
        updateError?.message ||
        "Profile photo saved but profile update failed.",
    };
  }

  return {
    ok: true,
    data: {
      patient: normalizePatientProfileRow(
        updatedPatient as PatientProfileDbRow,
      ),
    },
  };
}

export async function deletePatientProfilePhotoAction(): Promise<
  ActionResult<{ patient: PatientProfileRow }>
> {
  const { supabase, user, error } = await getAuthenticatedUser();
  if (error || !user) {
    return { ok: false, error: "Unauthorized" };
  }

  const { data: patient, error: patientLookupError } = await supabase
    .from("patients")
    .select("patient_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (patientLookupError || !patient?.patient_id) {
    return { ok: false, error: "Patient profile not found." };
  }

  try {
    await removeExistingPatientProfilePhotos(supabase, user.id);
  } catch (removeError) {
    return {
      ok: false,
      error:
        removeError instanceof Error
          ? removeError.message
          : "Failed to remove profile photo.",
    };
  }

  const { data: updatedPatient, error: updateError } = await supabase
    .from("patients")
    .update({
      profile_photo_url: null,
      updated_at: new Date().toISOString(),
    })
    .eq("patient_id", patient.patient_id)
    .select("*")
    .maybeSingle();

  if (updateError || !updatedPatient) {
    return {
      ok: false,
      error:
        updateError?.message ||
        "Profile photo removed but profile update failed.",
    };
  }

  return {
    ok: true,
    data: {
      patient: normalizePatientProfileRow(
        updatedPatient as PatientProfileDbRow,
      ),
    },
  };
}

export async function changePatientPasswordAction(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<ActionResult<{ message: string }>> {
  const { supabase, user, error } = await getAuthenticatedUser();
  if (error || !user) {
    return { ok: false, error: "Unauthorized" };
  }

  if (!input.newPassword || input.newPassword.length < 8) {
    return {
      ok: false,
      error: "New password must be at least 8 characters.",
    };
  }

  if (input.newPassword !== input.confirmPassword) {
    return {
      ok: false,
      error: "New password and confirmation do not match.",
    };
  }

  const { data: dbUser, error: dbUserError } = await supabase
    .from("users")
    .select("password_hash")
    .eq("user_id", user.id)
    .maybeSingle();

  if (dbUserError) {
    return { ok: false, error: dbUserError.message };
  }

  const storedHash = String(dbUser?.password_hash || "").trim();
  if (!storedHash) {
    return {
      ok: false,
      error: "Cannot verify current password at the moment.",
    };
  }

  const isCurrentPasswordValid = await bcrypt.compare(
    input.currentPassword,
    storedHash,
  );

  if (!isCurrentPasswordValid) {
    return { ok: false, error: "Current password is incorrect." };
  }

  const { error: authUpdateError } = await supabase.auth.updateUser({
    password: input.newPassword,
  });

  if (authUpdateError) {
    return { ok: false, error: authUpdateError.message };
  }

  const nextHash = await bcrypt.hash(input.newPassword, 12);
  const { error: hashUpdateError } = await supabase
    .from("users")
    .update({ password_hash: nextHash, updated_at: new Date().toISOString() })
    .eq("user_id", user.id);

  if (hashUpdateError) {
    return {
      ok: false,
      error: "Password updated, but local password sync failed.",
    };
  }

  return { ok: true, data: { message: "Password updated successfully." } };
}
