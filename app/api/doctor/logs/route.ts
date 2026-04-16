import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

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
  doctor_id?: string | null;
  display_id: string | null;
  first_name: string | null;
  last_name: string | null;
};

type DoctorByIdRow = {
  doctor_id: string;
  first_name: string | null;
  last_name: string | null;
};

type ReceptionistRow = {
  user_id: string;
  display_id: string | null;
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

type PrescriptionDisplayRow = {
  prescription_id: string;
  display_id: string | null;
};

type InventoryItemDisplayRow = {
  item_id: string;
  display_id: string | null;
};

type SupplierDisplayRow = {
  supplier_id: string;
  display_id: string | null;
};

type PurchaseOrderDisplayRow = {
  order_id: string;
  display_id: string | null;
};

type RestockRequestDisplayRow = {
  request_id: string;
  display_id: string | null;
};

type UserEntityDisplayRow = {
  user_id: string;
  display_id: string | null;
};

type PatientDisplayRow = {
  patient_id: string;
  display_id: string | null;
  first_name: string | null;
  last_name: string | null;
};

type LocationDisplayRow = {
  location_id: string;
  location_name: string | null;
};

type ApiRow = {
  logId: string;
  createdAtLabel: string;
  action: string;
  actionLabel: string;
  entityType: string;
  entityLabel: string;
  entityReference: string | null;
  actorName: string;
  actorRoleLabel: string;
  actorDisplayId: string;
  severity: "info" | "warning" | "error";
  severityLabel: string;
  summaryText: string;
  metadata: Record<string, unknown>;
  previousStatus: string | null;
  nextStatus: string | null;
};

const PAGE_SIZE = 20;

const ACTION_LABELS: Record<string, string> = {
  appointment_created: "Appointment Created",
  appointment_rescheduled: "Appointment Rescheduled",
  appointment_status_changed: "Appointment Status Updated",
  treatment_created: "Treatment Created",
  prescription_created: "Prescription Created",
  inventory_item_created: "Inventory Item Created",
  inventory_item_approved: "Inventory Item Approved",
  inventory_item_rejected: "Inventory Item Rejected",
  inventory_supplier_created: "Supplier Created",
  inventory_supplier_approved: "Supplier Approved",
  inventory_supplier_rejected: "Supplier Rejected",
  purchase_order_created: "Purchase Order Created",
  purchase_order_updated: "Purchase Order Updated",
  purchase_order_approved: "Purchase Order Approved",
  purchase_order_rejected: "Purchase Order Rejected",
  purchase_order_received: "Purchase Order Received",
  inventory_stock_restocked: "Stock Restocked",
  inventory_restock_requested: "Restock Requested",
  inventory_restock_request_approved: "Restock Request Approved",
  inventory_restock_request_rejected: "Restock Request Rejected",
  payment_recorded: "Payment Recorded",
  invoice_created: "Invoice Created",
  staff_account_created: "Staff Account Created",
  staff_account_updated: "Staff Account Updated",
  staff_account_status_updated: "Staff Account Status Updated",
  doctor_admin_access_updated: "Doctor Admin Access Updated",
  user_role_updated: "User Role Updated",
};

const ENTITY_LABELS: Record<string, string> = {
  appointment: "Appointment",
  treatment: "Treatment",
  prescription: "Prescription",
  inventory_item: "Inventory Item",
  inventory_supplier: "Supplier",
  purchase_order: "Purchase Order",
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

const sanitizeSearchTerm = (value: string) =>
  value.replace(/[(),]/g, " ").trim();

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

const toRequestDisplayId = (requestId: string) => {
  const cleaned = String(requestId || "").trim();
  if (!isUuid(cleaned)) return "";
  return `REQ-${cleaned.slice(0, 8).toUpperCase()}`;
};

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

const formatShortDate = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
};

const formatTime = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return value;

  const timeMatch = trimmed.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!timeMatch) return value;

  const hours = Number(timeMatch[1]);
  const minutes = Number(timeMatch[2]);
  const seconds = Number(timeMatch[3] || "0");

  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    !Number.isInteger(seconds) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59 ||
    seconds < 0 ||
    seconds > 59
  ) {
    return value;
  }

  const date = new Date(2000, 0, 1, hours, minutes, seconds);
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
};

const formatAppointmentDateTime = (dateValue: string, timeValue: string) => {
  const dateText = formatShortDate(dateValue);
  const timeText = formatTime(timeValue);

  if (dateText && timeText) {
    return `${dateText}, ${timeText}`;
  }

  return `${dateValue} ${timeValue}`.trim();
};

const formatPersonName = (
  firstName?: string | null,
  lastName?: string | null,
) => [firstName, lastName].filter(Boolean).join(" ").trim();

const formatDoctorName = (
  firstName?: string | null,
  lastName?: string | null,
) => {
  const fullName = formatPersonName(firstName, lastName);
  if (!fullName) return "Dr.";
  if (/^dr\.?\s+/i.test(fullName)) return fullName;
  return `Dr. ${fullName}`;
};

const readMetadataText = (
  metadata: Record<string, unknown> | null,
  key: string,
) => {
  if (!metadata) return "";
  const value = metadata[key];
  return typeof value === "string" ? value : "";
};

const readMetadataNumber = (
  metadata: Record<string, unknown> | null,
  key: string,
) => {
  if (!metadata) return null;
  const value = Number(metadata[key]);
  if (!Number.isFinite(value)) return null;
  return value;
};

const readMetadataBoolean = (
  metadata: Record<string, unknown> | null,
  key: string,
) => {
  if (!metadata) return null;
  const value = metadata[key];
  if (typeof value !== "boolean") return null;
  return value;
};

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  }).format(value);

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
  context?: {
    actorName?: string | null;
    entityReference?: string | null;
    patientName?: string | null;
    patientDisplayId?: string | null;
    patientId?: string | null;
  },
) => {
  const actor = context?.actorName?.trim() || "A staff member";
  const reference = context?.entityReference?.trim() || log.entity_id || "";
  const entityRef = reference
    ? ` for ${entityLabel(log.entity_type).toLowerCase()} ${reference}`
    : "";
  const targetRole = readMetadataText(log.metadata, "targetRole").toLowerCase();
  const targetStaffDisplayId =
    (targetRole === "doctor"
      ? readMetadataText(log.metadata, "doctorDisplayId")
      : targetRole === "receptionist"
        ? readMetadataText(log.metadata, "receptionistDisplayId")
        : "") || readMetadataText(log.metadata, "targetStaffDisplayId");
  const targetStaffRef = targetStaffDisplayId
    ? ` (${targetStaffDisplayId})`
    : "";

  if (log.action === "appointment_status_changed") {
    const previousStatus = readMetadataText(log.metadata, "previousStatus");
    const nextStatus = readMetadataText(log.metadata, "nextStatus");
    const patientName = context?.patientName?.trim() || "";
    const statusTarget = patientName ? ` for ${patientName}` : entityRef;

    if (previousStatus && nextStatus) {
      if (
        previousStatus.toLowerCase() === "pending" &&
        nextStatus.toLowerCase() === "confirmed"
      ) {
        const appointmentTarget = patientName
          ? ` of ${patientName}`
          : reference
            ? ` ${reference}`
            : "";
        const appointmentDateRaw =
          readMetadataText(log.metadata, "appointmentDate") ||
          readMetadataText(log.metadata, "nextAppointmentDate");
        const dateSuffix = appointmentDateRaw
          ? ` for ${formatShortDate(appointmentDateRaw)}`
          : "";
        return `${actor} confirmed the appointment${appointmentTarget}${dateSuffix}.`;
      }

      return `${actor} changed the appointment status${statusTarget} from ${humanizeStatus(previousStatus)} to ${humanizeStatus(nextStatus)}.`;
    }

    return `${actor} updated an appointment status${statusTarget}.`;
  }

  if (log.action === "appointment_created") {
    const patientName = context?.patientName?.trim() || "";
    const patientDisplayId = context?.patientDisplayId?.trim() || "";
    const patientId = context?.patientId?.trim() || "";

    if (patientName && patientDisplayId) {
      return `${actor} created an appointment for ${patientName} (${patientDisplayId}).`;
    }

    if (patientName && patientId) {
      return `${actor} created an appointment for ${patientName} (${patientId}).`;
    }

    if (patientName) {
      return `${actor} created an appointment for ${patientName}.`;
    }

    if (patientDisplayId || patientId) {
      return `${actor} created an appointment for patient ${patientDisplayId || patientId}.`;
    }

    return `${actor} created an appointment${entityRef}.`;
  }

  if (log.action === "appointment_rescheduled") {
    const patientName = context?.patientName?.trim() || "";
    const appointmentTarget = patientName
      ? ` of ${patientName}`
      : reference
        ? ` ${reference}`
        : "";
    const previousDate = readMetadataText(
      log.metadata,
      "previousAppointmentDate",
    );
    const previousTime = readMetadataText(
      log.metadata,
      "previousAppointmentTime",
    );
    const nextDate = readMetadataText(log.metadata, "nextAppointmentDate");
    const nextTime = readMetadataText(log.metadata, "nextAppointmentTime");

    if (previousDate && previousTime && nextDate && nextTime) {
      const previousDateTime = formatAppointmentDateTime(
        previousDate,
        previousTime,
      );
      const nextDateTime = formatAppointmentDateTime(nextDate, nextTime);
      return `${actor} rescheduled the appointment${appointmentTarget} from ${previousDateTime} to ${nextDateTime}.`;
    }

    return `${actor} rescheduled the appointment${appointmentTarget}.`;
  }

  if (log.action === "treatment_created") {
    const patientName = context?.patientName?.trim() || "";
    const patientDisplayId = context?.patientDisplayId?.trim() || "";
    const patientId = context?.patientId?.trim() || "";

    if (patientName && patientDisplayId) {
      return `${actor} created a treatment for ${patientName} (${patientDisplayId}).`;
    }

    if (patientName && patientId) {
      return `${actor} created a treatment for ${patientName} (${patientId}).`;
    }

    if (patientName) {
      return `${actor} created a treatment for ${patientName}.`;
    }

    if (patientDisplayId || patientId) {
      return `${actor} created a treatment for patient ${patientDisplayId || patientId}.`;
    }

    return `${actor} created a treatment${entityRef}.`;
  }

  if (log.action === "prescription_created") {
    const patientName = context?.patientName?.trim() || "";
    const patientDisplayId = context?.patientDisplayId?.trim() || "";
    const patientId = context?.patientId?.trim() || "";

    if (patientName && patientDisplayId) {
      return `${actor} created a prescription for ${patientName} (${patientDisplayId}).`;
    }

    if (patientName && patientId) {
      return `${actor} created a prescription for ${patientName} (${patientId}).`;
    }

    if (patientName) {
      return `${actor} created a prescription for ${patientName}.`;
    }

    if (patientDisplayId || patientId) {
      return `${actor} created a prescription for patient ${patientDisplayId || patientId}.`;
    }

    return `${actor} created a prescription${entityRef}.`;
  }

  if (log.action === "inventory_item_created") {
    const itemName = readMetadataText(log.metadata, "itemName");
    if (itemName) {
      return `${actor} created inventory item ${itemName}${entityRef}.`;
    }
    return `${actor} created an inventory item${entityRef}.`;
  }

  if (log.action === "inventory_item_approved") {
    const itemName = readMetadataText(log.metadata, "itemName");
    if (itemName) {
      return `${actor} approved inventory item ${itemName}${entityRef}.`;
    }
    return `${actor} approved an inventory item${entityRef}.`;
  }

  if (log.action === "inventory_item_rejected") {
    const itemName = readMetadataText(log.metadata, "itemName");
    if (itemName) {
      return `${actor} rejected inventory item ${itemName}${entityRef}.`;
    }
    return `${actor} rejected an inventory item${entityRef}.`;
  }

  if (log.action === "inventory_supplier_created") {
    const supplierName = readMetadataText(log.metadata, "supplierName");
    if (supplierName) {
      return `${actor} created supplier ${supplierName}${entityRef}.`;
    }
    return `${actor} created a supplier${entityRef}.`;
  }

  if (log.action === "inventory_supplier_approved") {
    const supplierName = readMetadataText(log.metadata, "supplierName");
    if (supplierName) {
      return `${actor} approved supplier ${supplierName}${entityRef}.`;
    }
    return `${actor} approved a supplier${entityRef}.`;
  }

  if (log.action === "inventory_supplier_rejected") {
    const supplierName = readMetadataText(log.metadata, "supplierName");
    if (supplierName) {
      return `${actor} rejected supplier ${supplierName}${entityRef}.`;
    }
    return `${actor} rejected a supplier${entityRef}.`;
  }

  if (log.action === "purchase_order_created") {
    return `${actor} created a purchase order${entityRef}.`;
  }

  if (log.action === "purchase_order_updated") {
    const previousStatus = readMetadataText(log.metadata, "previousStatus");
    const nextStatus = readMetadataText(log.metadata, "nextStatus");
    if (previousStatus && nextStatus) {
      return `${actor} updated purchase order status${entityRef} from ${humanizeStatus(previousStatus)} to ${humanizeStatus(nextStatus)}.`;
    }
    return `${actor} updated a purchase order${entityRef}.`;
  }

  if (log.action === "purchase_order_approved") {
    return `${actor} approved a purchase order${entityRef}.`;
  }

  if (log.action === "purchase_order_rejected") {
    return `${actor} rejected a purchase order${entityRef}.`;
  }

  if (log.action === "purchase_order_received") {
    return `${actor} marked a purchase order as received${entityRef}.`;
  }

  if (log.action === "inventory_stock_restocked") {
    const itemName = readMetadataText(log.metadata, "itemName");
    const quantityChange = readMetadataNumber(log.metadata, "quantityChange");
    const locationName = readMetadataText(log.metadata, "locationName");

    const itemText = itemName ? ` ${itemName}` : "";
    const qtyText =
      quantityChange !== null
        ? ` by ${Math.abs(quantityChange)} unit${Math.abs(quantityChange) === 1 ? "" : "s"}`
        : "";
    const locationText = locationName ? ` at ${locationName}` : "";

    return `${actor} restocked inventory item${itemText}${qtyText}${locationText}${entityRef}.`;
  }

  if (log.action === "inventory_restock_requested") {
    const itemName = readMetadataText(log.metadata, "itemName");
    const quantityRequested = readMetadataNumber(
      log.metadata,
      "quantityRequested",
    );

    const itemText = itemName ? ` for ${itemName}` : "";
    const qtyText =
      quantityRequested !== null
        ? ` (${quantityRequested} unit${quantityRequested === 1 ? "" : "s"})`
        : "";

    return `${actor} submitted a restock request${itemText}${qtyText}${entityRef}.`;
  }

  if (log.action === "inventory_restock_request_approved") {
    const itemName = readMetadataText(log.metadata, "itemName");
    const itemText = itemName ? ` for ${itemName}` : "";
    return `${actor} approved a restock request${itemText}${entityRef}.`;
  }

  if (log.action === "inventory_restock_request_rejected") {
    const itemName = readMetadataText(log.metadata, "itemName");
    const itemText = itemName ? ` for ${itemName}` : "";
    return `${actor} rejected a restock request${itemText}${entityRef}.`;
  }

  if (log.action === "payment_recorded") {
    const source = readMetadataText(log.metadata, "source").toLowerCase();
    const amount = readMetadataNumber(log.metadata, "amount");
    const paymentMethod = readMetadataText(log.metadata, "paymentMethod");

    if (source === "pos_payment") {
      const amountText = amount !== null ? ` of ${formatCurrency(amount)}` : "";
      const methodText = paymentMethod
        ? ` via ${prettifyToken(paymentMethod)}`
        : "";
      return `${actor} recorded a POS payment${amountText}${methodText}${entityRef}.`;
    }

    return `${actor} recorded a payment${entityRef}.`;
  }

  if (log.action === "invoice_created") {
    const source = readMetadataText(log.metadata, "source").toLowerCase();
    const customerType = readMetadataText(log.metadata, "customerType");
    const lineItemsCount = readMetadataNumber(log.metadata, "lineItemsCount");
    const totalAmount = readMetadataNumber(log.metadata, "totalAmount");

    if (source === "pos_checkout") {
      const customerText = customerType
        ? ` for a ${prettifyToken(customerType).toLowerCase()} customer`
        : "";
      const lineItemsText =
        lineItemsCount !== null
          ? ` with ${lineItemsCount} item${lineItemsCount === 1 ? "" : "s"}`
          : "";
      const totalText =
        totalAmount !== null ? ` totaling ${formatCurrency(totalAmount)}` : "";

      return `${actor} created a POS invoice${customerText}${lineItemsText}${totalText}${entityRef}.`;
    }

    return `${actor} created an invoice${entityRef}.`;
  }

  if (log.action === "staff_account_created") {
    const targetName = readMetadataText(log.metadata, "targetName");
    const roleText = targetRole
      ? `${prettifyToken(targetRole).toLowerCase()} `
      : "";
    const nameText = targetName ? `for ${targetName}${targetStaffRef}` : "";
    return `${actor} created a ${roleText}staff account ${nameText}.`
      .replace(/\s+/g, " ")
      .trim();
  }

  if (log.action === "staff_account_updated") {
    const targetName = readMetadataText(log.metadata, "targetName");
    if (targetName) {
      return `${actor} updated staff account details for ${targetName}${targetStaffRef}.`;
    }
    return `${actor} updated staff account details.`;
  }

  if (log.action === "staff_account_status_updated") {
    const targetName = readMetadataText(log.metadata, "targetName");
    const nextIsActive = readMetadataBoolean(log.metadata, "nextIsActive");
    const statusText =
      nextIsActive === null ? "updated" : nextIsActive ? "enabled" : "disabled";
    if (targetName) {
      return `${actor} ${statusText} the staff account for ${targetName}${targetStaffRef}.`;
    }
    return `${actor} ${statusText} a staff account.`;
  }

  if (log.action === "doctor_admin_access_updated") {
    const targetName = readMetadataText(log.metadata, "targetName");
    const nextIsAdminDoctor = readMetadataBoolean(
      log.metadata,
      "nextIsAdminDoctor",
    );
    const statusText =
      nextIsAdminDoctor === null
        ? "updated"
        : nextIsAdminDoctor
          ? "granted"
          : "removed";
    if (targetName) {
      return `${actor} ${statusText} doctor admin access for ${targetName}${targetStaffRef}.`;
    }
    return `${actor} ${statusText} doctor admin access.`;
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

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = String(searchParams.get("q") || "").trim();
  const action = String(searchParams.get("action") || "").trim();
  const entity = String(searchParams.get("entity") || "").trim();
  const severity = String(searchParams.get("severity") || "").trim() as
    | ""
    | "info"
    | "warning"
    | "error";
  const from = String(searchParams.get("from") || "").trim();
  const to = String(searchParams.get("to") || "").trim();
  const page = Math.max(
    1,
    Number.parseInt(String(searchParams.get("page") || "1"), 10) || 1,
  );

  const supabase = await createServerSupabaseClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: currentUser } = await supabase
    .from("users")
    .select("role, is_admin_doctor")
    .eq("user_id", authUser.id)
    .maybeSingle();

  const isAdminDoctor =
    currentUser?.role === "doctor" && currentUser?.is_admin_doctor === true;

  if (!isAdminDoctor) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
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

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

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
          .select("user_id, doctor_id, display_id, first_name, last_name")
          .in("user_id", actorUserIds)
      : Promise.resolve({ data: [] as DoctorRow[] }),
    actorUserIds.length > 0
      ? supabase
          .from("receptionists")
          .select("user_id, display_id, first_name, last_name")
          .in("user_id", actorUserIds)
      : Promise.resolve({ data: [] as ReceptionistRow[] }),
  ]);

  const appointmentEntityIds = Array.from(
    new Set(
      logs.flatMap((log) => {
        if (log.entity_type !== "appointment") return [] as string[];
        return [String(log.entity_id || ""), String(log.appointment_id || "")]
          .map((value) => value.trim())
          .filter(Boolean);
      }),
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

  const prescriptionEntityIds = Array.from(
    new Set(
      logs
        .filter((log) => log.entity_type === "prescription" && log.entity_id)
        .map((log) => String(log.entity_id)),
    ),
  ).filter(isUuid);

  const inventoryItemEntityIds = Array.from(
    new Set(
      logs
        .filter((log) => log.entity_type === "inventory_item" && log.entity_id)
        .map((log) => String(log.entity_id)),
    ),
  ).filter(isUuid);

  const supplierEntityIds = Array.from(
    new Set(
      logs
        .filter(
          (log) => log.entity_type === "inventory_supplier" && log.entity_id,
        )
        .map((log) => String(log.entity_id)),
    ),
  ).filter(isUuid);

  const purchaseOrderEntityIds = Array.from(
    new Set(
      logs
        .filter((log) => log.entity_type === "purchase_order" && log.entity_id)
        .map((log) => String(log.entity_id)),
    ),
  ).filter(isUuid);

  const userEntityIds = Array.from(
    new Set(
      logs
        .filter((log) => log.entity_type === "user" && log.entity_id)
        .map((log) => String(log.entity_id)),
    ),
  ).filter(isUuid);

  const restockRequestIds = Array.from(
    new Set(
      logs
        .map((log) => {
          const metadata = (log.metadata || {}) as Record<string, unknown>;
          return String(metadata.requestId || "").trim();
        })
        .filter((value) => isUuid(value)),
    ),
  );

  const locationIds = Array.from(
    new Set(
      logs
        .map((log) => {
          const metadata = (log.metadata || {}) as Record<string, unknown>;
          return String(metadata.locationId || "").trim();
        })
        .filter((value) => isUuid(value)),
    ),
  );

  const patientIds = Array.from(
    new Set(logs.map((log) => log.patient_id).filter(Boolean) as string[]),
  ).filter(isUuid);

  const metadataDoctorIds = Array.from(
    new Set(
      logs
        .flatMap((log) => {
          const metadata = (log.metadata || {}) as Record<string, unknown>;
          return [
            String(metadata.previousDoctorId || "").trim(),
            String(metadata.nextDoctorId || "").trim(),
            String(metadata.doctorId || "").trim(),
          ];
        })
        .filter((value) => isUuid(value)),
    ),
  );

  const [
    appointmentsDisplayResult,
    billsDisplayResult,
    treatmentsDisplayResult,
    prescriptionsDisplayResult,
    inventoryItemsDisplayResult,
    suppliersDisplayResult,
    purchaseOrdersDisplayResult,
    userEntitiesDisplayResult,
    restockRequestsDisplayResult,
    locationsDisplayResult,
    patientsDisplayResult,
    doctorsByIdResult,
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
    prescriptionEntityIds.length > 0
      ? supabase
          .from("prescriptions")
          .select("prescription_id, display_id")
          .in("prescription_id", prescriptionEntityIds)
      : Promise.resolve({ data: [] as PrescriptionDisplayRow[] }),
    inventoryItemEntityIds.length > 0
      ? supabase
          .from("inventory_items")
          .select("item_id, display_id")
          .in("item_id", inventoryItemEntityIds)
      : Promise.resolve({ data: [] as InventoryItemDisplayRow[] }),
    supplierEntityIds.length > 0
      ? supabase
          .from("inventory_suppliers")
          .select("supplier_id, display_id")
          .in("supplier_id", supplierEntityIds)
      : Promise.resolve({ data: [] as SupplierDisplayRow[] }),
    purchaseOrderEntityIds.length > 0
      ? supabase
          .from("inventory_purchase_orders")
          .select("order_id, display_id")
          .in("order_id", purchaseOrderEntityIds)
      : Promise.resolve({ data: [] as PurchaseOrderDisplayRow[] }),
    userEntityIds.length > 0
      ? supabase
          .from("users")
          .select("user_id, display_id")
          .in("user_id", userEntityIds)
      : Promise.resolve({ data: [] as UserEntityDisplayRow[] }),
    restockRequestIds.length > 0
      ? supabase
          .from("inventory_restock_requests")
          .select("request_id, display_id")
          .in("request_id", restockRequestIds)
      : Promise.resolve({ data: [] as RestockRequestDisplayRow[] }),
    locationIds.length > 0
      ? supabase
          .from("inventory_locations")
          .select("location_id, location_name")
          .in("location_id", locationIds)
      : Promise.resolve({ data: [] as LocationDisplayRow[] }),
    patientIds.length > 0
      ? supabase
          .from("patients")
          .select("patient_id, display_id, first_name, last_name")
          .in("patient_id", patientIds)
      : Promise.resolve({ data: [] as PatientDisplayRow[] }),
    metadataDoctorIds.length > 0
      ? supabase
          .from("doctors")
          .select("doctor_id, first_name, last_name")
          .in("doctor_id", metadataDoctorIds)
      : Promise.resolve({ data: [] as DoctorByIdRow[] }),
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
  ((prescriptionsDisplayResult.data || []) as PrescriptionDisplayRow[]).forEach(
    (row) => {
      if (row.display_id) {
        entityDisplayIdByKey.set(
          `prescription:${row.prescription_id}`,
          row.display_id,
        );
      }
    },
  );
  (
    (inventoryItemsDisplayResult.data || []) as InventoryItemDisplayRow[]
  ).forEach((row) => {
    if (row.display_id) {
      entityDisplayIdByKey.set(`inventory_item:${row.item_id}`, row.display_id);
    }
  });
  ((suppliersDisplayResult.data || []) as SupplierDisplayRow[]).forEach(
    (row) => {
      if (row.display_id) {
        entityDisplayIdByKey.set(
          `inventory_supplier:${row.supplier_id}`,
          row.display_id,
        );
      }
    },
  );
  (
    (purchaseOrdersDisplayResult.data || []) as PurchaseOrderDisplayRow[]
  ).forEach((row) => {
    if (row.display_id) {
      entityDisplayIdByKey.set(
        `purchase_order:${row.order_id}`,
        row.display_id,
      );
    }
  });
  ((userEntitiesDisplayResult.data || []) as UserEntityDisplayRow[]).forEach(
    (row) => {
      if (row.display_id) {
        entityDisplayIdByKey.set(`user:${row.user_id}`, row.display_id);
      }
    },
  );

  const userById = new Map(
    ((actorUsers || []) as UserRow[]).map((row) => [row.user_id, row]),
  );
  const doctorByUserId = new Map(
    ((doctorProfiles || []) as DoctorRow[]).map((row) => [row.user_id, row]),
  );
  const doctorNameByDoctorId = new Map(
    ((doctorsByIdResult.data || []) as DoctorByIdRow[])
      .filter((row) => Boolean(row.doctor_id))
      .map((row) => [
        String(row.doctor_id),
        formatDoctorName(row.first_name, row.last_name),
      ]),
  );
  const receptionistByUserId = new Map(
    ((receptionistProfiles || []) as ReceptionistRow[]).map((row) => [
      row.user_id,
      row,
    ]),
  );
  const patientById = new Map(
    ((patientsDisplayResult.data || []) as PatientDisplayRow[]).map((row) => [
      row.patient_id,
      row,
    ]),
  );
  const restockRequestDisplayIdById = new Map(
    ((restockRequestsDisplayResult.data || []) as RestockRequestDisplayRow[])
      .filter((row) => Boolean(row.request_id))
      .map((row) => [row.request_id, row.display_id || ""]),
  );
  const locationNameById = new Map(
    ((locationsDisplayResult.data || []) as LocationDisplayRow[])
      .filter((row) => Boolean(row.location_id))
      .map((row) => [row.location_id, row.location_name || ""]),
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
  ).map((value) => ({ value, label: actionLabel(value) }));

  const entityOptions = Array.from(
    new Set(
      (entityData || [])
        .map((item) => String(item.entity_type || ""))
        .filter(Boolean),
    ),
  ).map((value) => ({ value, label: entityLabel(value) }));

  const rows: ApiRow[] = logs.map((log) => {
    const actorId = log.actor_user_id || "";
    const baseUser = actorId ? userById.get(actorId) : null;
    const doctor = actorId ? doctorByUserId.get(actorId) : null;
    const receptionist = actorId ? receptionistByUserId.get(actorId) : null;
    const actorName = doctor
      ? formatDoctorName(doctor.first_name, doctor.last_name)
      : receptionist
        ? formatPersonName(receptionist.first_name, receptionist.last_name)
        : baseUser?.email || "Unknown user";
    const actorDisplayId =
      doctor?.display_id ||
      receptionist?.display_id ||
      baseUser?.display_id ||
      "";

    const patient = log.patient_id ? patientById.get(log.patient_id) : null;
    const patientName = patient
      ? formatPersonName(patient.first_name, patient.last_name)
      : "";
    const patientDisplayId = patient?.display_id || null;

    const entityDisplayId = log.entity_id
      ? entityDisplayIdByKey.get(`${log.entity_type}:${log.entity_id}`)
      : undefined;
    const appointmentDisplayId = log.appointment_id
      ? entityDisplayIdByKey.get(`appointment:${log.appointment_id}`)
      : undefined;
    const metadataAppointmentDisplayId = readMetadataText(
      log.metadata,
      "appointmentDisplayId",
    ).trim();
    const metadataInvoiceDisplayId = readMetadataText(
      log.metadata,
      "invoiceDisplayId",
    ).trim();
    const entityReference =
      (log.entity_type === "appointment"
        ? metadataAppointmentDisplayId ||
          entityDisplayId ||
          appointmentDisplayId
        : log.entity_type === "invoice"
          ? metadataInvoiceDisplayId || entityDisplayId
          : entityDisplayId) ||
      log.entity_id ||
      log.appointment_id ||
      null;

    const metadata = { ...(log.metadata || {}) } as Record<string, unknown>;
    if (patientName) {
      metadata.patientName = patientName;
    }
    const requestIdFromMetadata = String(metadata.requestId || "").trim();
    const requestDisplayIdFromMetadata = String(
      metadata.requestDisplayId || "",
    ).trim();

    if (!requestDisplayIdFromMetadata && requestIdFromMetadata) {
      const lookedUpDisplayId =
        restockRequestDisplayIdById.get(requestIdFromMetadata) || "";
      if (lookedUpDisplayId) {
        metadata.requestDisplayId = lookedUpDisplayId;
      } else {
        const generatedDisplayId = toRequestDisplayId(requestIdFromMetadata);
        if (generatedDisplayId) {
          metadata.requestDisplayId = generatedDisplayId;
        }
      }
    }

    const locationIdFromMetadata = String(metadata.locationId || "").trim();
    const locationNameFromMetadata = String(metadata.locationName || "").trim();
    if (!locationNameFromMetadata && locationIdFromMetadata) {
      const lookedUpLocationName =
        locationNameById.get(locationIdFromMetadata) || "";
      if (lookedUpLocationName) {
        metadata.locationName = lookedUpLocationName;
      }
    }

    const metadataAppointmentId = String(metadata.appointmentId || "").trim();
    if (!String(metadata.appointmentDisplayId || "").trim()) {
      const appointmentIdToResolve =
        metadataAppointmentId ||
        String(log.appointment_id || "").trim() ||
        String(log.entity_id || "").trim();
      if (appointmentIdToResolve) {
        const lookedUpAppointmentDisplayId =
          entityDisplayIdByKey.get(`appointment:${appointmentIdToResolve}`) ||
          "";
        if (lookedUpAppointmentDisplayId) {
          metadata.appointmentDisplayId = lookedUpAppointmentDisplayId;
        }
      }
    }

    if (
      log.entity_type === "invoice" &&
      !String(metadata.invoiceDisplayId || "").trim()
    ) {
      const resolvedInvoiceDisplayId =
        entityDisplayId ||
        (log.entity_id
          ? entityDisplayIdByKey.get(`invoice:${log.entity_id}`)
          : undefined) ||
        "";
      if (resolvedInvoiceDisplayId) {
        metadata.invoiceDisplayId = resolvedInvoiceDisplayId;
      }
    }

    const previousDoctorId = String(metadata.previousDoctorId || "").trim();
    const nextDoctorId = String(metadata.nextDoctorId || "").trim();
    const doctorId = String(metadata.doctorId || "").trim();

    if (previousDoctorId) {
      const previousDoctorName =
        doctorNameByDoctorId.get(previousDoctorId) || "";
      if (previousDoctorName) {
        metadata.previousDoctorName = previousDoctorName;
      }
    }

    if (nextDoctorId) {
      const nextDoctorName = doctorNameByDoctorId.get(nextDoctorId) || "";
      if (nextDoctorName) {
        metadata.nextDoctorName = nextDoctorName;
      }
    }

    if (doctorId) {
      const resolvedDoctorName = doctorNameByDoctorId.get(doctorId) || "";
      if (resolvedDoctorName) {
        metadata.doctorName = resolvedDoctorName;
      }
    }

    return {
      logId: log.log_id,
      createdAtLabel: formatDateTime(log.created_at),
      action: log.action,
      actionLabel: actionLabel(log.action),
      entityType: log.entity_type,
      entityLabel: entityLabel(log.entity_type),
      entityReference,
      actorName,
      actorRoleLabel: roleLabel(log.actor_role || baseUser?.role),
      actorDisplayId,
      severity: log.severity,
      severityLabel: prettifyToken(log.severity),
      summaryText: String(
        renderSummary(log, {
          actorName,
          entityReference,
          patientName,
          patientDisplayId,
          patientId: log.patient_id,
        }) || "",
      ),
      metadata,
      previousStatus: readMetadataText(log.metadata, "previousStatus") || null,
      nextStatus: readMetadataText(log.metadata, "nextStatus") || null,
    };
  });

  const summaryLabel =
    totalCount === 0
      ? "Showing 0 of 0"
      : `Showing ${rangeStart + 1}-${Math.min(rangeEnd + 1, totalCount)} of ${totalCount}`;

  return NextResponse.json({
    rows,
    totalCount,
    totalPages,
    safePage,
    pageSize: PAGE_SIZE,
    summaryLabel,
    actionOptions,
    entityOptions,
  });
}
