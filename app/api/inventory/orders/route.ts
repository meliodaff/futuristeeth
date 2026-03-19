import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const { searchParams } = new URL(request.url);

    let query = supabase.from("inventory_purchase_orders").select(
      `
      *,
      supplier:inventory_suppliers(*),
      items:inventory_purchase_order_items(*)
    `,
    );

    const status = searchParams.get("status");
    const limit = searchParams.get("limit") || "100";

    if (status) {
      query = query.eq("status", status);
    }

    const { data, error } = await query
      .order("order_date", { ascending: false })
      .limit(parseInt(limit));

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 },
      );
    }

    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch purchase orders",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const { data } = await supabase.auth.getUser();
    const user = data?.user;

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const body = await request.json();
    const { supplier_id, expected_delivery_date, items, notes } = body;

    if (!supplier_id || !items || items.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "Supplier ID and at least one item are required",
        },
        { status: 400 },
      );
    }

    // Calculate total amount
    const totalAmount = items.reduce(
      (sum: number, item: { quantity_ordered: number; unit_price: number }) =>
        sum + item.quantity_ordered * item.unit_price,
      0,
    );

    // Create purchase order
    const { data: poData, error: poError } = await supabase
      .from("inventory_purchase_orders")
      .insert({
        supplier_id,
        expected_delivery_date,
        total_amount: totalAmount,
        notes,
        created_by: user.id,
      })
      .select();

    if (poError) {
      return NextResponse.json(
        { success: false, error: poError.message },
        { status: 400 },
      );
    }

    const orderId = poData?.[0]?.order_id;

    // Insert order items
    const orderItems = items.map(
      (item: {
        item_id: string;
        quantity_ordered: number;
        unit_price: number;
      }) => ({
        order_id: orderId,
        item_id: item.item_id,
        quantity_ordered: item.quantity_ordered,
        unit_price: item.unit_price,
      }),
    );

    const { error: itemsError } = await supabase
      .from("inventory_purchase_order_items")
      .insert(orderItems);

    if (itemsError) {
      return NextResponse.json(
        { success: false, error: itemsError.message },
        { status: 400 },
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: poData?.[0],
        message: "Purchase order created successfully",
      },
      { status: 201 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to create purchase order",
      },
      { status: 500 },
    );
  }
}
