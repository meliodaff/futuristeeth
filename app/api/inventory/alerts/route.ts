import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type InventoryItemRow = {
  item_id: string;
  item_name: string;
  reorder_level: number | null;
};

type InventoryStockRow = {
  item_id: string;
  quantity_on_hand: number | null;
  quantity_reserved: number | null;
};

type InventoryExpiringRow = {
  item_id: string;
  expiry_date: string | null;
  quantity_remaining: number | null;
  inventory_items:
    | { item_name: string | null }
    | { item_name: string | null }[]
    | null;
};

type InventoryAlert = {
  id: number;
  type: "out_of_stock" | "low_stock" | "expiring";
  item: string;
  quantity?: number;
  expiryDays?: number;
};

const ALERT_TYPE_PRIORITY: Record<InventoryAlert["type"], number> = {
  out_of_stock: 0,
  low_stock: 1,
  expiring: 2,
};

export async function GET() {
  try {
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

    const alerts: InventoryAlert[] = [];
    let alertId = 1;

    const { data: lowStockItems, error: lowStockError } = await supabase
      .from("inventory_items")
      .select("item_id, item_name, reorder_level")
      .eq("is_active", true);

    if (lowStockError) {
      return NextResponse.json(
        { success: false, error: lowStockError.message },
        { status: 400 },
      );
    }

    const typedLowStockItems =
      (lowStockItems as InventoryItemRow[] | null) ?? [];

    if (typedLowStockItems.length > 0) {
      const itemIds = typedLowStockItems.map((item) => item.item_id);

      const { data: stockRows, error: stockError } = await supabase
        .from("inventory_stock")
        .select("item_id, quantity_on_hand, quantity_reserved")
        .in("item_id", itemIds);

      if (stockError) {
        return NextResponse.json(
          { success: false, error: stockError.message },
          { status: 400 },
        );
      }

      const typedStockRows = (stockRows as InventoryStockRow[] | null) ?? [];
      const stockByItemId = new Map<string, number>();
      const lowestStockByItemId = new Map<string, number>();

      for (const row of typedStockRows) {
        const itemId = String(row.item_id);
        const quantityOnHand = Number(row.quantity_on_hand) || 0;
        const quantityReserved = Number(row.quantity_reserved) || 0;
        const quantityAvailable = quantityOnHand - quantityReserved;

        const currentTotal = stockByItemId.get(itemId) || 0;
        stockByItemId.set(itemId, currentTotal + quantityAvailable);

        const currentLowest = lowestStockByItemId.get(itemId);
        if (currentLowest === undefined || quantityAvailable < currentLowest) {
          lowestStockByItemId.set(itemId, quantityAvailable);
        }
      }

      for (const item of typedLowStockItems) {
        const itemId = String(item.item_id);
        const currentQuantity = stockByItemId.get(itemId) ?? 0;
        const lowestLocationQuantity =
          lowestStockByItemId.get(itemId) ?? currentQuantity;
        const reorderLevel = item.reorder_level ?? 10;
        const alertQuantity = Math.min(currentQuantity, lowestLocationQuantity);

        if (
          currentQuantity <= reorderLevel ||
          lowestLocationQuantity <= reorderLevel
        ) {
          alerts.push({
            id: alertId++,
            type: alertQuantity <= 0 ? "out_of_stock" : "low_stock",
            item: item.item_name,
            quantity: alertQuantity,
          });
        }
      }
    }

    const { data: expiringItems, error: expiringError } = await supabase
      .from("inventory_stock_batches")
      .select("item_id, expiry_date, quantity_remaining, inventory_items(item_name)")
      .gt("quantity_remaining", 0)
      .not("expiry_date", "is", null);

    const isMissingExpiryColumn =
      !!expiringError && expiringError.message.includes("expiry_date");
    const isMissingBatchTable =
      !!expiringError && expiringError.message.includes("inventory_stock_batches");

    if (expiringError && !isMissingExpiryColumn && !isMissingBatchTable) {
      return NextResponse.json(
        { success: false, error: expiringError.message },
        { status: 400 },
      );
    }

    const typedExpiringRows =
      (expiringItems as InventoryExpiringRow[] | null) ?? [];

    if (typedExpiringRows.length > 0) {
      const now = new Date();
      const thirtyDaysFromNow = new Date(
        now.getTime() + 30 * 24 * 60 * 60 * 1000,
      );
      const soonestExpiryByItem = new Map<
        string,
        { itemName: string; expiryDate: Date }
      >();

      for (const row of typedExpiringRows) {
        if (!row.expiry_date || (Number(row.quantity_remaining) || 0) <= 0) {
          continue;
        }

        const expiryDate = new Date(row.expiry_date);
        if (expiryDate < now || expiryDate > thirtyDaysFromNow) {
          continue;
        }

        const inventoryItem = Array.isArray(row.inventory_items)
          ? row.inventory_items[0]
          : row.inventory_items;
        const itemName = inventoryItem?.item_name || "Unknown Item";

        const existing = soonestExpiryByItem.get(row.item_id);
        if (!existing || expiryDate < existing.expiryDate) {
          soonestExpiryByItem.set(row.item_id, {
            itemName,
            expiryDate,
          });
        }
      }

      for (const { itemName, expiryDate } of soonestExpiryByItem.values()) {
        const expiryDays = Math.ceil(
          (expiryDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000),
        );

        alerts.push({
          id: alertId++,
          type: "expiring",
          item: itemName,
          expiryDays,
        });
      }
    }

    const sortedAlerts = [...alerts].sort((a, b) => {
      const typeDelta = ALERT_TYPE_PRIORITY[a.type] - ALERT_TYPE_PRIORITY[b.type];
      if (typeDelta !== 0) return typeDelta;

      if (a.type === "out_of_stock" && b.type === "out_of_stock") {
        return a.item.localeCompare(b.item);
      }

      if (a.type === "low_stock" && b.type === "low_stock") {
        const qtyDelta = (a.quantity ?? Number.MAX_SAFE_INTEGER) - (b.quantity ?? Number.MAX_SAFE_INTEGER);
        if (qtyDelta !== 0) return qtyDelta;
        return a.item.localeCompare(b.item);
      }

      if (a.type === "expiring" && b.type === "expiring") {
        const daysDelta = (a.expiryDays ?? Number.MAX_SAFE_INTEGER) - (b.expiryDays ?? Number.MAX_SAFE_INTEGER);
        if (daysDelta !== 0) return daysDelta;
        return a.item.localeCompare(b.item);
      }

      return 0;
    });

    return NextResponse.json({ success: true, data: sortedAlerts });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch inventory alerts",
      },
      { status: 500 },
    );
  }
}
