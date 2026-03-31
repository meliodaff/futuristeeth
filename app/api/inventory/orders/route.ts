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

export async function PATCH(request: NextRequest) {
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
    const { order_id, location_id, received_quantity } = body;

    if (!order_id || !location_id) {
      return NextResponse.json(
        {
          success: false,
          error: "Order ID and Location ID are required",
        },
        { status: 400 },
      );
    }

    // Get the purchase order with its items
    const { data: poData, error: poError } = await supabase
      .from("inventory_purchase_orders")
      .select(
        `
        *,
        items:inventory_purchase_order_items(*)
      `,
      )
      .eq("order_id", order_id)
      .single();

    if (poError || !poData) {
      return NextResponse.json(
        { success: false, error: "Purchase order not found" },
        { status: 404 },
      );
    }

    // Update purchase order status
    const { error: updatePoError } = await supabase
      .from("inventory_purchase_orders")
      .update({
        status: "received",
        actual_delivery_date: new Date().toISOString(),
      })
      .eq("order_id", order_id);

    if (updatePoError) {
      return NextResponse.json(
        { success: false, error: updatePoError.message },
        { status: 400 },
      );
    }

    // Create transactions and update stock for each item
    const items = poData.items || [];
    const transactionResults = [];

    for (const item of items) {
      const quantityToAdd =
        received_quantity?.[item.item_id] || item.quantity_ordered;

      // Get current stock
      const { data: stock } = await supabase
        .from("inventory_stock")
        .select("quantity_on_hand")
        .eq("item_id", item.item_id)
        .eq("location_id", location_id)
        .single();

      const currentQuantity = stock?.quantity_on_hand || 0;
      const newQuantity = currentQuantity + quantityToAdd;

      // Create transaction
      const { data: transactionData, error: transactionError } = await supabase
        .from("inventory_transactions")
        .insert({
          item_id: item.item_id,
          location_id,
          transaction_type: "purchase",
          quantity_change: quantityToAdd,
          quantity_before: currentQuantity,
          quantity_after: newQuantity,
          reference_type: "purchase_order",
          reference_id: order_id,
          notes: `Received from PO`,
          created_by: user.id,
        })
        .select();

      if (transactionError) {
        return NextResponse.json(
          {
            success: false,
            error: `Failed to create transaction: ${transactionError.message}`,
          },
          { status: 400 },
        );
      }

      // Update or insert stock
      const { error: updateError } = await supabase
        .from("inventory_stock")
        .update({
          quantity_on_hand: newQuantity,
          updated_at: new Date().toISOString(),
          last_updated_by: user.id,
        })
        .eq("item_id", item.item_id)
        .eq("location_id", location_id);

      if (updateError) {
        const { error: insertError } = await supabase
          .from("inventory_stock")
          .insert({
            item_id: item.item_id,
            location_id,
            quantity_on_hand: newQuantity,
            quantity_reserved: 0,
            last_updated_by: user.id,
          });

        if (insertError) {
          return NextResponse.json(
            {
              success: false,
              error: `Failed to update stock: ${insertError.message}`,
            },
            { status: 400 },
          );
        }
      }

      transactionResults.push({
        item_id: item.item_id,
        transaction: transactionData?.[0],
      });
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          order_id,
          status: "received",
          transactions: transactionResults,
        },
        message: "Purchase order received and stock updated successfully",
      },
      { status: 200 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to receive purchase order",
      },
      { status: 500 },
    );
  }
}
