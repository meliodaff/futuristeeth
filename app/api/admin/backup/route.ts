import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/lib/data/auditLogs";

export const runtime = "nodejs";

export async function POST() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  const { data: currentUser, error: currentUserError } = await supabase
    .from("users")
    .select("role, is_admin_doctor")
    .eq("user_id", user.id)
    .maybeSingle();

  if (currentUserError) {
    return NextResponse.json(
      { success: false, error: currentUserError.message },
      { status: 400 },
    );
  }

  const canBackupDatabase =
    currentUser?.role === "doctor" && currentUser?.is_admin_doctor === true;

  if (!canBackupDatabase) {
    return NextResponse.json(
      {
        success: false,
        error: "Only admin doctors can request database backups",
      },
      { status: 403 },
    );
  }

  const githubToken =
    process.env.GITHUB_BACKUP_TOKEN || process.env.GITHUB_TOKEN;
  const githubRepo = process.env.GITHUB_REPO;
  const workflowId =
    process.env.GITHUB_BACKUP_WORKFLOW || "supabase-backup.yml";
  const githubRef = process.env.GITHUB_BACKUP_REF || "main";

  if (!githubToken || !githubRepo) {
    return NextResponse.json(
      {
        success: false,
        error:
          "GitHub backup credentials are missing. Set GITHUB_REPO and GITHUB_BACKUP_TOKEN.",
      },
      { status: 500 },
    );
  }

  try {
    const response = await fetch(
      `https://api.github.com/repos/${githubRepo}/actions/workflows/${workflowId}/dispatches`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${githubToken}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ref: githubRef,
        }),
      },
    );

    if (!response.ok) {
      const raw = await response.text();
      const message = extractGitHubError(raw) || "Failed to dispatch backup";

      return NextResponse.json(
        {
          success: false,
          error: message,
        },
        { status: response.status },
      );
    }

    await writeAuditLog(supabase, {
      action: "backup_workflow_dispatched",
      entityType: "database",
      summary: "Admin doctor dispatched a backup workflow",
      actorUserId: user.id,
      actorRole: "doctor",
    });

    return NextResponse.json({
      success: true,
      message: "Backup workflow started",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json(
      {
        success: false,
        error: `Unexpected error while starting backup: ${message}`,
      },
      { status: 500 },
    );
  }
}

function extractGitHubError(raw: string) {
  try {
    const parsed = JSON.parse(raw) as { message?: string };
    return parsed.message || null;
  } catch {
    return raw.trim() || null;
  }
}
