import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type ConsentVersionRow = {
  consent_form_version_id: string;
  consent_form_id: string;
  display_id: string | null;
  version_label: string;
  is_active: boolean;
  effective_at: string;
  created_at: string;
};

type ConsentFormRow = {
  consent_form_id: string;
  display_id: string | null;
  form_key: string;
  title: string;
  description: string | null;
  is_required: boolean;
  is_active: boolean;
  created_at: string;
};

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (!authUser?.id) {
      return NextResponse.json(
        { success: false, error: "Unauthorized." },
        { status: 401 },
      );
    }

    const { data: currentUser } = await supabase
      .from("users")
      .select("role, is_admin_doctor")
      .eq("user_id", authUser.id)
      .maybeSingle();

    const isAdminDoctor =
      currentUser?.role === "doctor" && currentUser?.is_admin_doctor === true;

    if (!isAdminDoctor) {
      return NextResponse.json(
        { success: false, error: "Only admin doctors can view consent forms." },
        { status: 403 },
      );
    }

    const { data: formsData, error: formsError } = await supabase
      .from("consent_forms")
      .select(
        "consent_form_id, display_id, form_key, title, description, is_required, is_active, created_at",
      )
      .order("created_at", { ascending: false });

    if (formsError) {
      return NextResponse.json(
        { success: false, error: formsError.message },
        { status: 400 },
      );
    }

    const forms = (formsData || []) as ConsentFormRow[];
    const formIds = forms.map((form) => form.consent_form_id);

    const { data: versionsData, error: versionsError } = formIds.length
      ? await supabase
          .from("consent_form_versions")
          .select(
            "consent_form_version_id, consent_form_id, display_id, version_label, is_active, effective_at, created_at",
          )
          .in("consent_form_id", formIds)
          .order("created_at", { ascending: false })
      : { data: [] as ConsentVersionRow[], error: null as string | null };

    if (versionsError) {
      return NextResponse.json(
        { success: false, error: versionsError },
        { status: 400 },
      );
    }

    const versionsByFormId = new Map<string, ConsentVersionRow[]>();
    for (const version of (versionsData || []) as ConsentVersionRow[]) {
      const bucket = versionsByFormId.get(version.consent_form_id) || [];
      bucket.push(version);
      versionsByFormId.set(version.consent_form_id, bucket);
    }

    const formsWithVersions = forms.map((form) => ({
      ...form,
      versions: versionsByFormId.get(form.consent_form_id) || [],
    }));

    return NextResponse.json({
      success: true,
      data: formsWithVersions,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch consent forms.",
      },
      { status: 500 },
    );
  }
}
