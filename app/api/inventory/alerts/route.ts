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

type InventoryAlert = {
  id: number;
  type: "out_of_stock" | "low_stock" | "expiring";
  item: string;
  quantity?: number;
  expiryDays?: number;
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

    // Expiring alerts are temporarily disabled because the current
    // `inventory_transactions` schema does not include an `expiry_date` column.

    return NextResponse.json({ success: true, data: alerts });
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
