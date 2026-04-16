"use server";

import { createServerSupabaseClient } from "@/lib/supabase/server";

type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

async function requireAdminDoctor() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user?.id) {
    return { supabase, userId: null as null, error: "Unauthorized" };
  }

  const { data: currentUser, error: userError } = await supabase
    .from("users")
    .select("role, is_admin_doctor")
    .eq("user_id", user.id)
    .maybeSingle();

  if (
    userError ||
    !currentUser ||
    currentUser.role !== "doctor" ||
    currentUser.is_admin_doctor !== true
  ) {
    return {
      supabase,
      userId: null as null,
      error: "Only admin doctors can manage consent forms.",
    };
  }

  return { supabase, userId: user.id, error: null as null };
}

export async function createConsentFormAction(input: {
  formKey: string;
  title: string;
  description?: string;
  isRequired: boolean;
}): Promise<ActionResult<{ message: string }>> {
  const { supabase, error } = await requireAdminDoctor();
  if (error) return { ok: false, error };

  const formKey = input.formKey.trim().toLowerCase();
  const title = input.title.trim();
  if (!formKey || !title) {
    return { ok: false, error: "Form key and title are required." };
  }

  const { error: insertError } = await supabase.from("consent_forms").insert({
    form_key: formKey,
    title,
    description: input.description?.trim() || null,
    is_required: input.isRequired,
    is_active: true,
  });

  if (insertError) {
    return { ok: false, error: insertError.message };
  }

  return { ok: true, data: { message: "Consent form created." } };
}

export async function createConsentFormVersionAction(input: {
  consentFormId: string;
  versionLabel: string;
  contentMarkdown: string;
  activateVersion: boolean;
}): Promise<ActionResult<{ message: string }>> {
  const { supabase, userId, error } = await requireAdminDoctor();
  if (error || !userId) return { ok: false, error: error || "Unauthorized" };

  const versionLabel = input.versionLabel.trim();
  const contentMarkdown = input.contentMarkdown.trim();

  if (!input.consentFormId || !versionLabel || !contentMarkdown) {
    return { ok: false, error: "Form, version label, and content are required." };
  }

  const { data: insertedVersion, error: insertError } = await supabase
    .from("consent_form_versions")
    .insert({
      consent_form_id: input.consentFormId,
      version_label: versionLabel,
      content_markdown: contentMarkdown,
      content_hash: null,
      is_active: input.activateVersion,
      created_by: userId,
      effective_at: new Date().toISOString(),
    })
    .select("consent_form_version_id")
    .maybeSingle();

  if (insertError || !insertedVersion?.consent_form_version_id) {
    return { ok: false, error: insertError?.message || "Unable to create version." };
  }

  if (input.activateVersion) {
    const { error: deactivateError } = await supabase
      .from("consent_form_versions")
      .update({ is_active: false })
      .eq("consent_form_id", input.consentFormId)
      .neq("consent_form_version_id", insertedVersion.consent_form_version_id);

    if (deactivateError) {
      return { ok: false, error: deactivateError.message };
    }
  }

  return { ok: true, data: { message: "Consent form version created." } };
}

export async function setConsentFormRequiredAction(input: {
  consentFormId: string;
  isRequired: boolean;
}): Promise<ActionResult<{ message: string }>> {
  const { supabase, error } = await requireAdminDoctor();
  if (error) return { ok: false, error };

  const { error: updateError } = await supabase
    .from("consent_forms")
    .update({ is_required: input.isRequired })
    .eq("consent_form_id", input.consentFormId);

  if (updateError) {
    return { ok: false, error: updateError.message };
  }

  return { ok: true, data: { message: "Consent required flag updated." } };
}

export async function setConsentFormActiveAction(input: {
  consentFormId: string;
  isActive: boolean;
}): Promise<ActionResult<{ message: string }>> {
  const { supabase, error } = await requireAdminDoctor();
  if (error) return { ok: false, error };

  const { error: updateError } = await supabase
    .from("consent_forms")
    .update({ is_active: input.isActive })
    .eq("consent_form_id", input.consentFormId);

  if (updateError) {
    return { ok: false, error: updateError.message };
  }

  return { ok: true, data: { message: "Consent active status updated." } };
}

export async function setConsentVersionActiveAction(input: {
  consentFormId: string;
  consentFormVersionId: string;
}): Promise<ActionResult<{ message: string }>> {
  const { supabase, error } = await requireAdminDoctor();
  if (error) return { ok: false, error };

  const { error: deactivateError } = await supabase
    .from("consent_form_versions")
    .update({ is_active: false })
    .eq("consent_form_id", input.consentFormId);

  if (deactivateError) {
    return { ok: false, error: deactivateError.message };
  }

  const { error: activateError } = await supabase
    .from("consent_form_versions")
    .update({ is_active: true, effective_at: new Date().toISOString() })
    .eq("consent_form_version_id", input.consentFormVersionId)
    .eq("consent_form_id", input.consentFormId);

  if (activateError) {
    return { ok: false, error: activateError.message };
  }

  return { ok: true, data: { message: "Active consent version updated." } };
}
