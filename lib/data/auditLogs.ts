import type { SupabaseClient } from "@supabase/supabase-js";

export type AuditLogSeverity = "info" | "warning" | "error";

export type AuditLogInput = {
  action: string;
  entityType: string;
  entityId?: string | null;
  summary?: string | null;
  severity?: AuditLogSeverity;
  actorUserId?: string | null;
  actorRole?: string | null;
  patientId?: string | null;
  appointmentId?: string | null;
  metadata?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
};

export async function writeAuditLog(
  supabase: SupabaseClient,
  input: AuditLogInput,
): Promise<void> {
  const payload = {
    action: input.action,
    entity_type: input.entityType,
    entity_id: input.entityId || null,
    summary: input.summary || null,
    severity: input.severity || "info",
    actor_user_id: input.actorUserId || null,
    actor_role: input.actorRole || null,
    patient_id: input.patientId || null,
    appointment_id: input.appointmentId || null,
    metadata: input.metadata || {},
    ip_address: input.ipAddress || null,
    user_agent: input.userAgent || null,
  };

  const { error } = await supabase.from("audit_logs").insert(payload);

  if (error) {
    // Logging should never block app flows.
    console.error("[audit_logs] failed to write log", {
      message: error.message,
      action: input.action,
      entityType: input.entityType,
    });
  }
}
