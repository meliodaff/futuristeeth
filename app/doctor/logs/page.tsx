import Link from "next/link";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type LogsPageSearchParams = Promise<{
  q?: string;
  action?: string;
  entity?: string;
  severity?: "info" | "warning" | "error";
  page?: string;
  from?: string;
  to?: string;
}>;

type AuditLogRow = {
  log_id: string;
  created_at: string;
  actor_user_id: string | null;
  actor_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string | null;
  severity: "info" | "warning" | "error";
  patient_id: string | null;
  appointment_id: string | null;
  metadata: Record<string, unknown> | null;
};

type UserRow = {
  user_id: string;
  role: string | null;
  email: string | null;
  display_id: string | null;
};

type DoctorRow = {
  user_id: string;
  display_id: string | null;
  first_name: string | null;
  last_name: string | null;
};

type ReceptionistRow = {
  user_id: string;
  first_name: string | null;
  last_name: string | null;
};

type AppointmentDisplayRow = {
  appointment_id: string;
  display_id: string | null;
};

type BillDisplayRow = {
  bill_id: string;
  display_id: string | null;
};

type TreatmentDisplayRow = {
  treatment_id: string;
  display_id: string | null;
};

const PAGE_SIZE = 20;

const ACTION_LABELS: Record<string, string> = {
  appointment_status_changed: "Appointment Status Updated",
  treatment_created: "Treatment Created",
  prescription_created: "Prescription Created",
  payment_recorded: "Payment Recorded",
  invoice_created: "Invoice Created",
  user_role_updated: "User Role Updated",
};

const ENTITY_LABELS: Record<string, string> = {
  appointment: "Appointment",
  treatment: "Treatment",
  prescription: "Prescription",
  bill: "Bill",
  invoice: "Invoice",
  user: "User",
  dashboard: "Dashboard",
};

const ROLE_LABELS: Record<string, string> = {
  doctor: "Doctor",
  receptionist: "Receptionist",
  patient: "Patient",
  admin: "Admin",
};

const severityBadgeClass = (severity: string) => {
  if (severity === "error") {
    return "bg-red-50 text-red-700 border-red-200";
  }
  if (severity === "warning") {
    return "bg-amber-50 text-amber-700 border-amber-200";
  }
  return "bg-blue-50 text-blue-700 border-blue-200";
};

const formatDateTime = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const sanitizeSearchTerm = (value: string) =>
  value.replace(/[(),]/g, " ").trim();

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );

const prettifyToken = (value: string) =>
  value
    .replace(/[_-]+/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const actionLabel = (action: string) =>
  ACTION_LABELS[action] || prettifyToken(action);

const entityLabel = (entity: string) =>
  ENTITY_LABELS[entity] || prettifyToken(entity);

const roleLabel = (role?: string | null) => {
  if (!role) return "Unknown";
  return ROLE_LABELS[role] || prettifyToken(role);
};

const readMetadataText = (
  metadata: Record<string, unknown> | null,
  key: string,
) => {
  if (!metadata) return "";
  const value = metadata[key];
  return typeof value === "string" ? value : "";
};

const humanizeStatus = (value: string) => prettifyToken(value);

const normalizeSummaryText = (text: string) => {
  const trimmed = text.trim();
  if (!trimmed) return "";

  const inProgressNormalized = trimmed
    .replace(/\bin_progress\b/gi, "in progress")
    .replace(/\bno_show\b/gi, "no show")
    .replace(/\bre_scheduled\b/gi, "rescheduled");

  const statusToMatch = inProgressNormalized.match(
    /status changed to\s+([a-z_\s-]+)/i,
  );

  if (statusToMatch?.[1]) {
    return `Appointment status was updated to ${humanizeStatus(statusToMatch[1].trim())}.`;
  }

  const capitalized =
    inProgressNormalized.charAt(0).toUpperCase() +
    inProgressNormalized.slice(1);

  return /[.!?]$/.test(capitalized) ? capitalized : `${capitalized}.`;
};

const renderSummary = (
  log: AuditLogRow,
  context?: { actorName?: string | null; entityReference?: string | null },
) => {
  const actor = context?.actorName?.trim() || "A staff member";
  const reference = context?.entityReference?.trim() || log.entity_id || "";
  const entityRef = reference
    ? ` for ${entityLabel(log.entity_type).toLowerCase()} ${reference}`
    : "";

  if (log.action === "appointment_status_changed") {
    const previousStatus = readMetadataText(log.metadata, "previousStatus");
    const nextStatus = readMetadataText(log.metadata, "nextStatus");

    if (previousStatus && nextStatus) {
      return `${actor} changed the appointment status${entityRef} from ${humanizeStatus(previousStatus)} to ${humanizeStatus(nextStatus)}.`;
    }

    return `${actor} updated an appointment status${entityRef}.`;
  }

  if (log.action === "treatment_created") {
    return `${actor} added a treatment record${entityRef}.`;
  }

  if (log.action === "prescription_created") {
    return `${actor} created a prescription${entityRef}.`;
  }

  if (log.action === "payment_recorded") {
    return `${actor} recorded a payment${entityRef}.`;
  }

  if (log.action === "invoice_created") {
    return `${actor} created an invoice${entityRef}.`;
  }

  if (log.action === "user_role_updated") {
    return `${actor} updated a user permission setting${entityRef}.`;
  }

  if (log.summary) {
    const normalized = normalizeSummaryText(log.summary);
    if (normalized) {
      return normalized;
    }
  }

  return `${actor} performed this action${entityRef}.`;
};

export default async function DoctorLogsPage({
  searchParams,
}: {
  searchParams: LogsPageSearchParams;
}) {
  const params = await searchParams;
  const q = String(params.q || "").trim();
  const action = String(params.action || "").trim();
  const entity = String(params.entity || "").trim();
  const severity = String(params.severity || "").trim();
  const from = String(params.from || "").trim();
  const to = String(params.to || "").trim();
  const page = Math.max(
    1,
    Number.parseInt(String(params.page || "1"), 10) || 1,
  );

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

  let logsQuery = supabase
    .from("audit_logs")
    .select(
      "log_id, created_at, actor_user_id, actor_role, action, entity_type, entity_id, summary, severity, patient_id, appointment_id, metadata",
      { count: "exact" },
    )
    .order("created_at", { ascending: false });

  if (action) {
    logsQuery = logsQuery.eq("action", action);
  }

  if (entity) {
    logsQuery = logsQuery.eq("entity_type", entity);
  }

  if (severity) {
    logsQuery = logsQuery.eq("severity", severity);
  }

  if (from) {
    logsQuery = logsQuery.gte("created_at", `${from}T00:00:00`);
  }

  if (to) {
    logsQuery = logsQuery.lte("created_at", `${to}T23:59:59`);
  }

  if (q) {
    const safeQ = sanitizeSearchTerm(q);
    if (safeQ) {
      logsQuery = logsQuery.or(
        `action.ilike.%${safeQ}%,entity_type.ilike.%${safeQ}%,entity_id.ilike.%${safeQ}%,summary.ilike.%${safeQ}%`,
      );
    }
  }

  const rangeStart = (page - 1) * PAGE_SIZE;
  const rangeEnd = rangeStart + PAGE_SIZE - 1;

  const [
    { data: logsData, count, error },
    { data: actionData },
    { data: entityData },
  ] = await Promise.all([
    logsQuery.range(rangeStart, rangeEnd),
    supabase
      .from("audit_logs")
      .select("action")
      .order("action", { ascending: true }),
    supabase
      .from("audit_logs")
      .select("entity_type")
      .order("entity_type", { ascending: true }),
  ]);

  const logs = (logsData || []) as AuditLogRow[];

  const actorUserIds = Array.from(
    new Set(logs.map((log) => log.actor_user_id).filter(Boolean) as string[]),
  );

  const [
    { data: actorUsers },
    { data: doctorProfiles },
    { data: receptionistProfiles },
  ] = await Promise.all([
    actorUserIds.length > 0
      ? supabase
          .from("users")
          .select("user_id, role, email, display_id")
          .in("user_id", actorUserIds)
      : Promise.resolve({ data: [] as UserRow[] }),
    actorUserIds.length > 0
      ? supabase
          .from("doctors")
          .select("user_id, display_id, first_name, last_name")
          .in("user_id", actorUserIds)
      : Promise.resolve({ data: [] as DoctorRow[] }),
    actorUserIds.length > 0
      ? supabase
          .from("receptionists")
          .select("user_id, first_name, last_name")
          .in("user_id", actorUserIds)
      : Promise.resolve({ data: [] as ReceptionistRow[] }),
  ]);

  const appointmentEntityIds = Array.from(
    new Set(
      logs
        .filter((log) => log.entity_type === "appointment" && log.entity_id)
        .map((log) => String(log.entity_id)),
    ),
  ).filter(isUuid);

  const billEntityIds = Array.from(
    new Set(
      logs
        .filter(
          (log) =>
            (log.entity_type === "bill" || log.entity_type === "invoice") &&
            log.entity_id,
        )
        .map((log) => String(log.entity_id)),
    ),
  ).filter(isUuid);

  const treatmentEntityIds = Array.from(
    new Set(
      logs
        .filter((log) => log.entity_type === "treatment" && log.entity_id)
        .map((log) => String(log.entity_id)),
    ),
  ).filter(isUuid);

  const [
    appointmentsDisplayResult,
    billsDisplayResult,
    treatmentsDisplayResult,
  ] = await Promise.all([
    appointmentEntityIds.length > 0
      ? supabase
          .from("appointments")
          .select("appointment_id, display_id")
          .in("appointment_id", appointmentEntityIds)
      : Promise.resolve({ data: [] as AppointmentDisplayRow[] }),
    billEntityIds.length > 0
      ? supabase
          .from("bills")
          .select("bill_id, display_id")
          .in("bill_id", billEntityIds)
      : Promise.resolve({ data: [] as BillDisplayRow[] }),
    treatmentEntityIds.length > 0
      ? supabase
          .from("treatments")
          .select("treatment_id, display_id")
          .in("treatment_id", treatmentEntityIds)
      : Promise.resolve({ data: [] as TreatmentDisplayRow[] }),
  ]);

  const entityDisplayIdByKey = new Map<string, string>();
  ((appointmentsDisplayResult.data || []) as AppointmentDisplayRow[]).forEach(
    (row) => {
      if (row.display_id) {
        entityDisplayIdByKey.set(
          `appointment:${row.appointment_id}`,
          row.display_id,
        );
      }
    },
  );
  ((billsDisplayResult.data || []) as BillDisplayRow[]).forEach((row) => {
    if (row.display_id) {
      entityDisplayIdByKey.set(`bill:${row.bill_id}`, row.display_id);
      entityDisplayIdByKey.set(`invoice:${row.bill_id}`, row.display_id);
    }
  });
  ((treatmentsDisplayResult.data || []) as TreatmentDisplayRow[]).forEach(
    (row) => {
      if (row.display_id) {
        entityDisplayIdByKey.set(
          `treatment:${row.treatment_id}`,
          row.display_id,
        );
      }
    },
  );

  const userById = new Map(
    ((actorUsers || []) as UserRow[]).map((row) => [row.user_id, row]),
  );
  const doctorByUserId = new Map(
    ((doctorProfiles || []) as DoctorRow[]).map((row) => [row.user_id, row]),
  );
  const receptionistByUserId = new Map(
    ((receptionistProfiles || []) as ReceptionistRow[]).map((row) => [
      row.user_id,
      row,
    ]),
  );
  const totalCount = count || 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const actionOptions = Array.from(
    new Set(
      (actionData || [])
        .map((item) => String(item.action || ""))
        .filter(Boolean),
    ),
  );
  const entityOptions = Array.from(
    new Set(
      (entityData || [])
        .map((item) => String(item.entity_type || ""))
        .filter(Boolean),
    ),
  );

  const buildPageHref = (nextPage: number) => {
    const search = new URLSearchParams();
    if (q) search.set("q", q);
    if (action) search.set("action", action);
    if (entity) search.set("entity", entity);
    if (severity) search.set("severity", severity);
    if (from) search.set("from", from);
    if (to) search.set("to", to);
    search.set("page", String(nextPage));
    return `/doctor/logs?${search.toString()}`;
  };

  const summaryLabel =
    totalCount === 0
      ? "Showing 0 of 0"
      : `Showing ${rangeStart + 1}-${Math.min(rangeEnd + 1, totalCount)} of ${totalCount}`;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900">
          Audit Logs
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-1">
          Doctor-admin activity and system events
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3 sm:px-6">
          <h2 className="text-base sm:text-lg font-semibold text-slate-900">
            Filters
          </h2>
        </div>

        <form className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6 sm:p-6">
          <input
            name="q"
            defaultValue={q}
            placeholder="Search action, entity, summary"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-slate-500 lg:col-span-2"
          />

          <select
            name="action"
            defaultValue={action}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-slate-500"
          >
            <option value="">All Actions</option>
            {actionOptions.map((item) => (
              <option key={item} value={item}>
                {actionLabel(item)}
              </option>
            ))}
          </select>

          <select
            name="entity"
            defaultValue={entity}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-slate-500"
          >
            <option value="">All Entities</option>
            {entityOptions.map((item) => (
              <option key={item} value={item}>
                {entityLabel(item)}
              </option>
            ))}
          </select>

          <select
            name="severity"
            defaultValue={severity}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-slate-500"
          >
            <option value="">All Severity</option>
            <option value="info">Info</option>
            <option value="warning">Warning</option>
            <option value="error">Error</option>
          </select>

          <div className="flex gap-2 lg:justify-end">
            <button
              type="submit"
              className="inline-flex items-center rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Apply
            </button>
            <Link
              href="/doctor/logs"
              className="inline-flex items-center rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Reset
            </Link>
          </div>

          <div className="sm:col-span-1">
            <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">
              From
            </label>
            <input
              type="date"
              name="from"
              defaultValue={from}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-slate-500"
            />
          </div>

          <div className="sm:col-span-1">
            <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">
              To
            </label>
            <input
              type="date"
              name="to"
              defaultValue={to}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-slate-500"
            />
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {error ? (
          <div className="p-4 text-sm text-red-700 bg-red-50 border-b border-red-100">
            Failed to load audit logs: {error.message}
          </div>
        ) : null}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px]">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Timestamp
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Action
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Entity
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Actor
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Severity
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Summary
                </th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-sm text-slate-600"
                  >
                    No logs found for the selected filters.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const actorId = log.actor_user_id || "";
                  const baseUser = actorId ? userById.get(actorId) : null;
                  const doctor = actorId ? doctorByUserId.get(actorId) : null;
                  const receptionist = actorId
                    ? receptionistByUserId.get(actorId)
                    : null;
                  const actorName = doctor
                    ? [doctor.first_name, doctor.last_name]
                        .filter(Boolean)
                        .join(" ")
                    : receptionist
                      ? [receptionist.first_name, receptionist.last_name]
                          .filter(Boolean)
                          .join(" ")
                      : baseUser?.email || "Unknown user";
                  const actorDisplayId =
                    doctor?.display_id || baseUser?.display_id || "";

                  const entityDisplayId = log.entity_id
                    ? entityDisplayIdByKey.get(
                        `${log.entity_type}:${log.entity_id}`,
                      )
                    : undefined;
                  const entityReference =
                    entityDisplayId || log.entity_id || null;

                  return (
                    <tr
                      key={log.log_id}
                      className="border-b border-slate-100 last:border-b-0"
                    >
                      <td className="px-4 py-3 text-sm text-slate-700 whitespace-nowrap">
                        {formatDateTime(log.created_at)}
                      </td>
                      <td className="px-4 py-3 text-sm font-medium text-slate-900">
                        {actionLabel(log.action)}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700">
                        <div className="space-y-0.5">
                          <div>{entityLabel(log.entity_type)}</div>
                          {entityReference ? (
                            <div className="text-xs text-slate-500">
                              Ref: {entityReference}
                            </div>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700">
                        <div className="space-y-0.5">
                          <div>{actorName}</div>
                          <div className="text-xs text-slate-500">
                            {roleLabel(log.actor_role || baseUser?.role)}
                            {actorDisplayId ? ` • ${actorDisplayId}` : ""}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${severityBadgeClass(log.severity)}`}
                        >
                          {prettifyToken(log.severity)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700">
                        <div className="space-y-1">
                          <div>
                            {renderSummary(log, {
                              actorName,
                              entityReference,
                            })}
                          </div>
                          {log.metadata &&
                          Object.keys(log.metadata).length > 0 ? (
                            <details>
                              <summary className="cursor-pointer text-xs text-slate-500 hover:text-slate-700">
                                View metadata
                              </summary>
                              <pre className="mt-1 max-h-36 overflow-auto rounded bg-slate-50 p-2 text-[11px] text-slate-700">
                                {JSON.stringify(log.metadata, null, 2)}
                              </pre>
                            </details>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 m-3">
          <div className="text-xs text-slate-600">{summaryLabel}</div>
          <div className="flex gap-2">
            <Link
              href={buildPageHref(1)}
              aria-disabled={safePage === 1}
              className={`px-2 py-1.5 text-xs border border-slate-300 rounded-md ${
                safePage === 1
                  ? "pointer-events-none opacity-50 text-slate-400"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              First
            </Link>
            <Link
              href={buildPageHref(Math.max(1, safePage - 1))}
              aria-disabled={safePage === 1}
              className={`px-2 py-1.5 text-xs border border-slate-300 rounded-md ${
                safePage === 1
                  ? "pointer-events-none opacity-50 text-slate-400"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              Previous
            </Link>
            <div className="flex items-center gap-1">
              <span className="text-xs text-slate-600">
                Page {safePage} of {totalPages}
              </span>
            </div>
            <Link
              href={buildPageHref(Math.min(totalPages, safePage + 1))}
              aria-disabled={safePage === totalPages}
              className={`px-2 py-1.5 text-xs border border-slate-300 rounded-md ${
                safePage === totalPages
                  ? "pointer-events-none opacity-50 text-slate-400"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              Next
            </Link>
            <Link
              href={buildPageHref(totalPages)}
              aria-disabled={safePage === totalPages}
              className={`px-2 py-1.5 text-xs border border-slate-300 rounded-md ${
                safePage === totalPages
                  ? "pointer-events-none opacity-50 text-slate-400"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              Last
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
