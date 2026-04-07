import { createServerSupabaseClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import type { InventoryItem } from "@/app/doctor/report/_components/types";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidDate(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(s);
  return !isNaN(d.getTime());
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

    // Fetch usage transactions in the date range
    const { data: transactions, error: txError } = await supabase
      .from("inventory_transactions")
      .select("item_id, quantity_change")
      .eq("transaction_type", "usage")
      .gte("created_at", from)
      .lte("created_at", to + "T23:59:59.999Z");

    if (txError) {
      console.error("Error fetching inventory transactions:", txError);
      return NextResponse.json(
        { error: "Failed to fetch inventory transactions" },
        { status: 500 },
      );
    }

    // Group by item_id and sum Math.abs(quantity_change) as used
    const usageMap = new Map<string, number>();
    for (const tx of transactions ?? []) {
      if (!tx.item_id) continue;
      usageMap.set(
        tx.item_id,
        (usageMap.get(tx.item_id) ?? 0) + Math.abs(tx.quantity_change ?? 0),
      );
    }

    const itemIds = Array.from(usageMap.keys());

    if (itemIds.length === 0) {
      return NextResponse.json({ inventory: [] });
    }

    // Parallel: fetch item details and stock for all unique item_ids
    const [itemsResult, stockResult] = await Promise.all([
      supabase
        .from("inventory_items")
        .select("item_id, item_name, unit_of_measure")
        .in("item_id", itemIds),
      supabase
        .from("inventory_stock")
        .select("item_id, quantity_on_hand")
        .in("item_id", itemIds),
    ]);

    if (itemsResult.error) {
      console.error("Error fetching inventory items:", itemsResult.error);
      return NextResponse.json(
        { error: "Failed to fetch inventory items" },
        { status: 500 },
      );
    }
    if (stockResult.error) {
      console.error("Error fetching inventory stock:", stockResult.error);
      return NextResponse.json(
        { error: "Failed to fetch inventory stock" },
        { status: 500 },
      );
    }

    const itemsMap = new Map(
      (itemsResult.data ?? []).map((item) => [item.item_id, item]),
    );

    // Sum quantity_on_hand per item_id (may have multiple location rows)
    const stockMap = new Map<string, number>();
    for (const row of stockResult.data ?? []) {
      if (!row.item_id) continue;
      stockMap.set(
        row.item_id,
        (stockMap.get(row.item_id) ?? 0) + (row.quantity_on_hand ?? 0),
      );
    }

    const inventory: InventoryItem[] = itemIds.map((itemId) => {
      const item = itemsMap.get(itemId);
      return {
        name: item?.item_name ?? "Unknown",
        used: usageMap.get(itemId) ?? 0,
        remaining: stockMap.get(itemId) ?? 0,
        unit: item?.unit_of_measure ?? "",
      };
    });

    return NextResponse.json({ inventory });
  } catch (error) {
    console.error("Error in /api/reports/inventory:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
