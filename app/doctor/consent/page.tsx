import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import ConsentAdminClient from "./_components/ConsentAdminClient";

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

export default async function DoctorConsentPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser?.id) {
    redirect("/login");
  }

  const { data: currentUser } = await supabase
    .from("users")
    .select("role, is_admin_doctor")
    .eq("user_id", authUser.id)
    .maybeSingle();

  const isAdminDoctor =
    currentUser?.role === "doctor" && currentUser?.is_admin_doctor === true;

  if (!isAdminDoctor) {
    redirect("/doctor/home");
  }

  const { data: formsData } = await supabase
    .from("consent_forms")
    .select(
      "consent_form_id, display_id, form_key, title, description, is_required, is_active, created_at",
    )
    .order("created_at", { ascending: false });

  const forms = (formsData || []) as ConsentFormRow[];
  const formIds = forms.map((form) => form.consent_form_id);

  const { data: versionsData } = formIds.length
    ? await supabase
        .from("consent_form_versions")
        .select(
          "consent_form_version_id, consent_form_id, display_id, version_label, is_active, effective_at, created_at",
        )
        .in("consent_form_id", formIds)
        .order("created_at", { ascending: false })
    : { data: [] as ConsentVersionRow[] };

  const versionsByFormId = new Map<string, ConsentVersionRow[]>();
  for (const version of (versionsData || []) as ConsentVersionRow[]) {
    const bucket = versionsByFormId.get(version.consent_form_id) || [];
    bucket.push(version);
    versionsByFormId.set(version.consent_form_id, bucket);
  }

  const initialForms = forms.map((form) => ({
    ...form,
    versions: versionsByFormId.get(form.consent_form_id) || [],
  }));

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900">
          Consent Management
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-1">
          Admin-doctor only controls for consent forms and versions.
        </p>
      </div>
      <ConsentAdminClient
        authUserId={authUser.id}
        initialFormsFromServer={initialForms}
      />
    </div>
  );
}
