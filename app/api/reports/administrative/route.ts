import { createServerSupabaseClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import type {
  ExpenseRecord,
  InventoryExpiryRiskItem,
  AuditLogEntry,
} from "@/app/doctor/report/_components/types";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidDate(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(s);
  return !isNaN(d.getTime());
}

type ExpenseGroupBy = "supplier" | "category" | "month";

function normalizeExpenseGroupBy(value: string | null): ExpenseGroupBy {
  if (value === "category" || value === "month") return value;
  return "supplier";
}

function initialsFromEmail(email: string): string {
  if (!email) return "U";
  return email.charAt(0).toUpperCase();
}

function getRiskLevel(daysUntilExpiry: number): InventoryExpiryRiskItem["riskLevel"] {
  if (daysUntilExpiry < 0) return "expired";
  if (daysUntilExpiry <= 30) return "critical";
  if (daysUntilExpiry <= 60) return "warning";
  return "upcoming";
}

function monthLabel(date: string | null | undefined): string {
  if (!date) return "Unknown Month";
  const parsed = new Date(`${String(date).slice(0, 10)}T00:00:00`);
  if (isNaN(parsed.getTime())) return "Unknown Month";
  return parsed.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const params = request.nextUrl.searchParams;
    const from = params.get("from") ?? "";
    const to = params.get("to") ?? "";
    const expenseGroupBy = normalizeExpenseGroupBy(params.get("expenseGroupBy"));

    if (!from || !isValidDate(from)) {
      return NextResponse.json(
        { error: "Missing or invalid 'from' date (expected YYYY-MM-DD)" },
        { status: 400 },
      );
    }

    if (!to || !isValidDate(to)) {
      return NextResponse.json(
        { error: "Missing or invalid 'to' date (expected YYYY-MM-DD)" },
        { status: 400 },
      );
    }

    const [ordersResult, orderItemsResult, auditResult, expiryResult] = await Promise.all([
      supabase
        .from("inventory_purchase_orders")
        .select("order_id, order_date, status, supplier_id, inventory_suppliers(supplier_name)")
        .in("status", ["received", "partially_received"])
        .gte("order_date", from)
        .lte("order_date", to),
      supabase
        .from("inventory_purchase_order_items")
        .select("order_id, quantity_received, unit_price, line_total, inventory_items(inventory_categories(category_name))"),
      supabase
        .from("audit_logs")
        .select("user_id, actor_user_id, action, table_name, entity_type, record_id, entity_id, summary, performed_at, created_at")
        .gte("performed_at", from)
        .lte("performed_at", `${to}T23:59:59.999Z`)
        .order("performed_at", { ascending: false })
        .limit(120),
      supabase
        .from("inventory_stock_batches")
        .select("lot_number, expiry_date, quantity_remaining, inventory_items(item_name, unit_of_measure)")
        .gt("quantity_remaining", 0)
        .not("expiry_date", "is", null)
        .gte("expiry_date", from)
        .lte("expiry_date", to)
        .order("expiry_date", { ascending: true })
        .limit(200),
    ]);

    if (ordersResult.error) {
      console.error("Error fetching purchase orders:", ordersResult.error);
      return NextResponse.json({ error: "Failed to fetch expense data" }, { status: 500 });
    }
    if (orderItemsResult.error) {
      console.error("Error fetching purchase order items:", orderItemsResult.error);
      return NextResponse.json({ error: "Failed to fetch expense line items" }, { status: 500 });
    }
    if (auditResult.error) {
      console.error("Error fetching audit logs:", auditResult.error);
      return NextResponse.json({ error: "Failed to fetch audit logs" }, { status: 500 });
    }
    if (expiryResult.error) {
      console.error("Error fetching expiry risk data:", expiryResult.error);
      return NextResponse.json({ error: "Failed to fetch inventory expiry data" }, { status: 500 });
    }

    const orders = ordersResult.data ?? [];
    const orderItems = orderItemsResult.data ?? [];
    const auditRows = auditResult.data ?? [];
    const expiryRows = expiryResult.data ?? [];

    const validOrderIds = new Set(orders.map((order: any) => order.order_id));
    const supplierByOrderId = new Map<string, string>();
    const orderDateByOrderId = new Map<string, string>();
    for (const order of orders as any[]) {
      const supplier = Array.isArray(order.inventory_suppliers)
        ? order.inventory_suppliers[0]
        : order.inventory_suppliers;
      supplierByOrderId.set(order.order_id, supplier?.supplier_name ?? "Unassigned Supplier");
      orderDateByOrderId.set(order.order_id, order.order_date ?? "");
    }

    const expenseByCategory = new Map<string, number>();
    for (const item of orderItems as any[]) {
      if (!item.order_id || !validOrderIds.has(item.order_id)) continue;

      const itemRow = Array.isArray(item.inventory_items)
        ? item.inventory_items[0]
        : item.inventory_items;
      const categoryRow = Array.isArray(itemRow?.inventory_categories)
        ? itemRow.inventory_categories[0]
        : itemRow?.inventory_categories;

      const groupLabel = expenseGroupBy === "month"
        ? monthLabel(orderDateByOrderId.get(item.order_id))
        : expenseGroupBy === "category"
          ? (categoryRow?.category_name ?? "Uncategorized")
          : (supplierByOrderId.get(item.order_id) ?? "Unassigned Supplier");

      const amount = (item.quantity_received ?? 0) > 0
        ? (item.quantity_received ?? 0) * (item.unit_price ?? 0)
        : (item.line_total ?? 0);

      if (amount <= 0) continue;
      expenseByCategory.set(groupLabel, (expenseByCategory.get(groupLabel) ?? 0) + amount);
    }

    const expenses: ExpenseRecord[] = Array.from(expenseByCategory.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 20);

    const userIds = Array.from(
      new Set(
        auditRows
          .map((row: any) => row.actor_user_id ?? row.user_id)
          .filter(Boolean),
      ),
    );
    let userEmailMap = new Map<string, string>();

    if (userIds.length > 0) {
      const usersResult = await supabase
        .from("users")
        .select("user_id, email")
        .in("user_id", userIds);

      if (usersResult.error) {
        console.error("Error fetching users for audit log:", usersResult.error);
      } else {
        userEmailMap = new Map((usersResult.data ?? []).map((u: any) => [u.user_id, u.email]));
      }
    }

    const auditLog: AuditLogEntry[] = auditRows.map((row: any) => {
      const actorUserId = row.actor_user_id ?? row.user_id;
      const email = actorUserId ? userEmailMap.get(actorUserId) : null;
      const userLabel = email ?? (actorUserId ? `${String(actorUserId).slice(0, 8)}...` : "System");

      const entityName = row.table_name ?? row.entity_type ?? "activity";
      const recordId = row.record_id ?? row.entity_id;
      const recordPart = recordId ? `#${recordId}` : "";
      const detail = row.summary
        ? String(row.summary)
        : `${entityName} ${recordPart}`.trim();

      const eventTime = row.performed_at ?? row.created_at;

      return {
        user: userLabel,
        action: row.action ?? "unknown_action",
        detail,
        timestamp: eventTime ? new Date(eventTime).toLocaleString("en-US") : "",
      };
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const expiryRisk: InventoryExpiryRiskItem[] = expiryRows.map((row: any) => {
      const item = Array.isArray(row.inventory_items) ? row.inventory_items[0] : row.inventory_items;
      const expiryDate = row.expiry_date ? String(row.expiry_date).slice(0, 10) : "";
      const expiryTime = expiryDate ? new Date(`${expiryDate}T00:00:00`) : today;
      const daysUntilExpiry = Math.floor((expiryTime.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

      return {
        itemName: item?.item_name ?? "Unknown Item",
        lotNumber: row.lot_number ?? "",
        expiryDate,
        quantityRemaining: row.quantity_remaining ?? 0,
        unit: item?.unit_of_measure ?? "",
        daysUntilExpiry,
        riskLevel: getRiskLevel(daysUntilExpiry),
      };
    });

    return NextResponse.json({ expenses, auditLog, expiryRisk });
  } catch (error) {
    console.error("Error in /api/reports/administrative:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
