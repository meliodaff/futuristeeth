import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { InventoryPurchaseOrderItem } from "@/lib/types/inventory";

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

    if (
      !supplier_id ||
      !expected_delivery_date ||
      !items ||
      items.length === 0
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Supplier ID, expected delivery date, and at least one item are required",
        },
        { status: 400 },
      );
    }

    const parsedExpectedDate = new Date(expected_delivery_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    parsedExpectedDate.setHours(0, 0, 0, 0);

    if (
      Number.isNaN(parsedExpectedDate.getTime()) ||
      parsedExpectedDate < today
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Expected delivery date cannot be in the past.",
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
    const { order_id, location_id, received_items } = body;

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

    // Create transactions and update stock for each explicitly received item.
    const items: InventoryPurchaseOrderItem[] = poData.items || [];
    const receivedItemsMap = new Map<
      string,
      {
        quantity_received: number;
        lot_number?: string | null;
        expiry_date?: string | null;
      }
    >();

    if (Array.isArray(received_items)) {
      for (const row of received_items) {
        if (!row?.item_id) continue;

        if (row.expiry_date) {
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          const parsedExpiry = new Date(row.expiry_date);
          parsedExpiry.setHours(0, 0, 0, 0);

          if (Number.isNaN(parsedExpiry.getTime()) || parsedExpiry < today) {
            return NextResponse.json(
              {
                success: false,
                error: "Expiry date cannot be in the past.",
              },
              { status: 400 },
            );
          }
        }

        receivedItemsMap.set(row.item_id, {
          quantity_received: Number(row.quantity_received || 0),
          lot_number: row.lot_number ?? null,
          expiry_date: row.expiry_date ?? null,
        });
      }
    }

    if (receivedItemsMap.size === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "No received items were provided.",
        },
        { status: 400 },
      );
    }

    const transactionResults = [];

    for (const item of items) {
      const override = receivedItemsMap.get(item.item_id);
      if (!override) {
        continue;
      }

      const quantityToAdd = Number(override.quantity_received || 0);

      if (!Number.isFinite(quantityToAdd) || quantityToAdd <= 0) {
        continue;
      }

      const alreadyReceived = Number(item.quantity_received || 0);
      const orderedQty = Number(item.quantity_ordered || 0);
      const remainingToReceive = Math.max(orderedQty - alreadyReceived, 0);

      if (quantityToAdd > remainingToReceive) {
        return NextResponse.json(
          {
            success: false,
            error: `Receive quantity for item ${item.item_id} exceeds remaining ordered quantity (${remainingToReceive}).`,
          },
          { status: 400 },
        );
      }

      // Get current stock
      const { data: stock } = await supabase
        .from("inventory_stock")
        .select("quantity_on_hand, quantity_reserved")
        .eq("item_id", item.item_id)
        .eq("location_id", location_id)
        .single();

      const currentQuantity = stock?.quantity_on_hand || 0;
      const currentReserved = stock?.quantity_reserved || 0;
      const newQuantity = currentQuantity + quantityToAdd;

      const lotNumber = override?.lot_number?.trim() || null;
      const expiryDate = override?.expiry_date || null;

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
          lot_number: lotNumber,
          expiry_date: expiryDate,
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

      // Upsert stock
      const { error: upsertStockError } = await supabase
        .from("inventory_stock")
        .upsert(
          {
            item_id: item.item_id,
            location_id,
            quantity_on_hand: newQuantity,
            quantity_reserved: currentReserved,
            updated_at: new Date().toISOString(),
            last_updated_by: user.id,
          },
          { onConflict: "item_id,location_id" },
        );

      if (upsertStockError) {
        return NextResponse.json(
          {
            success: false,
            error: `Failed to update stock: ${upsertStockError.message}`,
          },
          { status: 400 },
        );
      }

      // Update order-item received quantity
      if (item.order_item_id) {
        const nextReceived =
          Number(item.quantity_received || 0) + quantityToAdd;
        const { error: poItemUpdateError } = await supabase
          .from("inventory_purchase_order_items")
          .update({ quantity_received: nextReceived })
          .eq("order_item_id", item.order_item_id);

        if (poItemUpdateError) {
          return NextResponse.json(
            {
              success: false,
              error: `Failed to update received quantity: ${poItemUpdateError.message}`,
            },
            { status: 400 },
          );
        }
      }

      // Update/create batch for accurate expiry tracking.
      const { data: existingBatch } = await supabase
        .from("inventory_stock_batches")
        .select("batch_id, quantity_received, quantity_remaining")
        .eq("item_id", item.item_id)
        .eq("location_id", location_id)
        .is("lot_number", lotNumber)
        .is("expiry_date", expiryDate)
        .maybeSingle();

      if (existingBatch?.batch_id) {
        const { error: batchUpdateError } = await supabase
          .from("inventory_stock_batches")
          .update({
            quantity_received:
              (existingBatch.quantity_received || 0) + quantityToAdd,
            quantity_remaining:
              (existingBatch.quantity_remaining || 0) + quantityToAdd,
            updated_at: new Date().toISOString(),
          })
          .eq("batch_id", existingBatch.batch_id);

        if (batchUpdateError) {
          return NextResponse.json(
            {
              success: false,
              error: `Failed to update stock batch: ${batchUpdateError.message}`,
            },
            { status: 400 },
          );
        }
      } else {
        const { error: batchInsertError } = await supabase
          .from("inventory_stock_batches")
          .insert({
            item_id: item.item_id,
            location_id,
            lot_number: lotNumber,
            expiry_date: expiryDate,
            quantity_received: quantityToAdd,
            quantity_remaining: quantityToAdd,
            notes: `Received from PO ${poData.display_id || order_id}`,
            created_by: user.id,
          });

        if (batchInsertError) {
          return NextResponse.json(
            {
              success: false,
              error: `Failed to create stock batch: ${batchInsertError.message}`,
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

    // Update purchase order status after successful processing of all rows.
    const refreshedItems = items.map((item) => {
      const override = receivedItemsMap.get(item.item_id);
      const appliedQty = override ? Number(override.quantity_received || 0) : 0;
      return {
        quantity_ordered: Number(item.quantity_ordered || 0),
        quantity_received:
          Number(item.quantity_received || 0) + Math.max(appliedQty, 0),
      };
    });

    const allReceived = refreshedItems.every(
      (row) => row.quantity_received >= row.quantity_ordered,
    );

    const nextStatus = allReceived ? "received" : "ordered";

    const { error: updatePoError } = await supabase
      .from("inventory_purchase_orders")
      .update({
        status: nextStatus,
        actual_delivery_date: allReceived ? new Date().toISOString() : null,
      })
      .eq("order_id", order_id);

    if (updatePoError) {
      return NextResponse.json(
        { success: false, error: updatePoError.message },
        { status: 400 },
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          order_id,
          status: nextStatus,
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
