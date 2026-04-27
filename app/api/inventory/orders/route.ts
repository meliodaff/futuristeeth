import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { InventoryPurchaseOrderItem } from "@/lib/types/inventory";
import { writeAuditLog } from "@/lib/data/auditLogs";
import { writeRoleNotifications } from "@/lib/data/notifications";

type AppRole = "doctor" | "receptionist" | "patient";

async function getAuthenticatedUserAndRole(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { user: null, role: null, error: "Unauthorized", status: 401 };
  }

  const { data: profile, error: roleError } = await supabase
    .from("users")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (roleError) {
    return {
      user: null,
      role: null,
      error: roleError.message,
      status: 400,
    };
  }

  const role = (profile?.role || null) as AppRole | null;

  if (!role) {
    return {
      user: null,
      role: null,
      error: "Unable to determine user role",
      status: 403,
    };
  }

  return { user, role, error: null, status: 200 };
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const { searchParams } = new URL(request.url);

    const auth = await getAuthenticatedUserAndRole(supabase);
    if (auth.error || !auth.user || !auth.role) {
      return NextResponse.json(
        { success: false, error: auth.error || "Unauthorized" },
        { status: auth.status || 401 },
      );
    }

    const { user, role } = auth;

    const baseQuery = supabase.from("inventory_purchase_orders").select(
      `
      *,
      supplier:inventory_suppliers(*),
      items:inventory_purchase_order_items(*)
    `,
    );

    let query =
      role === "doctor"
        ? baseQuery
        : role === "receptionist"
          ? baseQuery.or(
              `approval_status.eq.approved,and(created_by.eq.${user.id},approval_status.eq.pending)`,
            )
          : baseQuery.eq("approval_status", "approved");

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

    const auth = await getAuthenticatedUserAndRole(supabase);
    if (auth.error || !auth.user || !auth.role) {
      return NextResponse.json(
        { success: false, error: auth.error || "Unauthorized" },
        { status: auth.status || 401 },
      );
    }

    const { user, role } = auth;

    if (role !== "doctor" && role !== "receptionist") {
      return NextResponse.json(
        {
          success: false,
          error: "Only doctors and receptionists can create purchase orders",
        },
        { status: 403 },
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
        created_by_role: role,
        approval_status: role === "doctor" ? "approved" : "pending",
        approved_by: role === "doctor" ? user.id : null,
        approved_at: role === "doctor" ? new Date().toISOString() : null,
        status: "pending",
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

    const { data: supplierRow } = await supabase
      .from("inventory_suppliers")
      .select("supplier_name,display_id")
      .eq("supplier_id", supplier_id)
      .maybeSingle();

    await writeAuditLog(supabase, {
      action: "purchase_order_created",
      entityType: "purchase_order",
      entityId: orderId || null,
      actorUserId: user.id,
      actorRole: role,
      severity: "info",
      summary:
        poData?.[0]?.approval_status === "pending"
          ? "Purchase order submitted for approval"
          : "Purchase order created",
      metadata: {
        orderDisplayId: poData?.[0]?.display_id || null,
        supplierName: supplierRow?.supplier_name || null,
        supplierDisplayId: supplierRow?.display_id || null,
        totalAmount,
        itemsCount: orderItems.length,
        approvalStatus: poData?.[0]?.approval_status || null,
        expectedDeliveryDate: expected_delivery_date,
        source: "purchase_orders_tab",
      },
    });

    if (poData?.[0]?.approval_status === "pending" && role !== "doctor") {
      await writeRoleNotifications(supabase, {
        role: "doctor",
        type: "general",
        title: "New Purchase Order for Approval",
        message: `A new purchase order for "${supplierRow?.supplier_name || "Unknown Supplier"}" (${poData?.[0]?.display_id || "Pending ID"}) has been submitted and requires your approval.`,
        relatedId: orderId || "",
        relatedType: "purchase_order",
        excludeUserId: user.id,
      });
    }

    return NextResponse.json(
      {
        success: true,
        data: poData?.[0],
        message:
          poData?.[0]?.approval_status === "pending"
            ? "Purchase order submitted for doctor approval"
            : "Purchase order created and approved successfully",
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

export async function PUT(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();

    const auth = await getAuthenticatedUserAndRole(supabase);
    if (auth.error || !auth.user || !auth.role) {
      return NextResponse.json(
        { success: false, error: auth.error || "Unauthorized" },
        { status: auth.status || 401 },
      );
    }

    if (auth.role !== "doctor") {
      return NextResponse.json(
        {
          success: false,
          error: "Only doctors can update purchase orders",
        },
        { status: 403 },
      );
    }

    const body = await request.json();
    const {
      order_id,
      supplier_id,
      status,
      expected_delivery_date,
      notes,
      items,
    } = body;

    const editableStatuses = [
      "pending",
      "ordered",
      "partially_received",
      "cancelled",
    ];
    const hasItemsUpdate = Array.isArray(items);

    if (!order_id || !supplier_id || !status || !expected_delivery_date) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Order ID, supplier ID, status, and expected delivery date are required",
        },
        { status: 400 },
      );
    }

    if (hasItemsUpdate && items.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            "At least one line item is required when updating order items.",
        },
        { status: 400 },
      );
    }

    if (!editableStatuses.includes(status)) {
      return NextResponse.json(
        {
          success: false,
          error: "Purchase order status cannot be edited to that value.",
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

    const normalizedItems = hasItemsUpdate
      ? items
          .map(
            (item: {
              item_id?: string;
              quantity_ordered?: number;
              unit_price?: number;
            }) => ({
              item_id: item.item_id,
              quantity_ordered: Number(item.quantity_ordered || 0),
              unit_price: Number(item.unit_price || 0),
            }),
          )
          .filter(
            (item: {
              item_id?: string;
              quantity_ordered: number;
              unit_price: number;
            }) =>
              item.item_id &&
              Number.isFinite(item.quantity_ordered) &&
              item.quantity_ordered > 0 &&
              Number.isFinite(item.unit_price) &&
              item.unit_price >= 0,
          )
      : [];

    if (hasItemsUpdate && normalizedItems.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "At least one valid line item is required.",
        },
        { status: 400 },
      );
    }

    const { data: existingOrder, error: existingOrderError } = await supabase
      .from("inventory_purchase_orders")
      .select("order_id, display_id, status")
      .eq("order_id", order_id)
      .single();

    if (existingOrderError || !existingOrder) {
      return NextResponse.json(
        { success: false, error: "Purchase order not found." },
        { status: 404 },
      );
    }

    const canEditHeader = ["pending", "ordered", "partially_received"].includes(
      existingOrder.status,
    );

    if (!canEditHeader) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Only pending, ordered, or partially received purchase orders can be edited.",
        },
        { status: 400 },
      );
    }

    let existingItems: Array<{
      order_item_id: string;
      quantity_received: number | null;
    }> = [];

    if (hasItemsUpdate) {
      if (existingOrder.status === "partially_received") {
        return NextResponse.json(
          {
            success: false,
            error:
              "Line items cannot be edited after receiving has started. You can still update expected delivery date and notes.",
          },
          { status: 400 },
        );
      }

      const { data: existingItemsData, error: existingItemsError } =
        await supabase
          .from("inventory_purchase_order_items")
          .select("order_item_id, quantity_received")
          .eq("order_id", order_id);

      if (existingItemsError) {
        return NextResponse.json(
          { success: false, error: existingItemsError.message },
          { status: 400 },
        );
      }

      existingItems = existingItemsData || [];

      const hasReceivedRows = (existingItems || []).some(
        (item) => Number(item.quantity_received || 0) > 0,
      );

      if (hasReceivedRows) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Cannot edit purchase order lines after items have started receiving.",
          },
          { status: 400 },
        );
      }
    }

    const totalAmount = hasItemsUpdate
      ? normalizedItems.reduce(
          (
            sum: number,
            item: { quantity_ordered: number; unit_price: number },
          ) => sum + item.quantity_ordered * item.unit_price,
          0,
        )
      : null;

    const orderUpdatePayload: {
      supplier_id: string;
      status: string;
      expected_delivery_date: string;
      notes: string | null;
      total_amount?: number;
    } = {
      supplier_id,
      status,
      expected_delivery_date,
      notes: notes ?? null,
    };

    if (typeof totalAmount === "number") {
      orderUpdatePayload.total_amount = totalAmount;
    }

    const { count: updatedCount, error: updateOrderError } = await supabase
      .from("inventory_purchase_orders")
      .update(orderUpdatePayload, { count: "exact" })
      .eq("order_id", order_id);

    if (updateOrderError) {
      return NextResponse.json(
        { success: false, error: updateOrderError.message },
        { status: 400 },
      );
    }

    if (typeof updatedCount === "number" && updatedCount === 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Purchase order was not updated. You may not have permission or the record is locked.",
        },
        { status: 403 },
      );
    }

    if (hasItemsUpdate) {
      const expectedDeleteCount = existingItems?.length || 0;

      const { count: deletedCount, error: deleteItemsError } = await supabase
        .from("inventory_purchase_order_items")
        .delete({ count: "exact" })
        .eq("order_id", order_id);

      if (deleteItemsError) {
        return NextResponse.json(
          { success: false, error: deleteItemsError.message },
          { status: 400 },
        );
      }

      if (
        expectedDeleteCount > 0 &&
        typeof deletedCount === "number" &&
        deletedCount < expectedDeleteCount
      ) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Purchase order items could not be fully replaced. Missing delete permission on purchase order items.",
          },
          { status: 403 },
        );
      }

      const insertItems = normalizedItems.map(
        (item: {
          item_id?: string;
          quantity_ordered: number;
          unit_price: number;
        }) => ({
          order_id,
          item_id: item.item_id,
          quantity_ordered: item.quantity_ordered,
          unit_price: item.unit_price,
        }),
      );

      const { error: insertItemsError } = await supabase
        .from("inventory_purchase_order_items")
        .insert(insertItems);

      if (insertItemsError) {
        return NextResponse.json(
          { success: false, error: insertItemsError.message },
          { status: 400 },
        );
      }
    }

    const { data: updatedOrder, error: updatedOrderError } = await supabase
      .from("inventory_purchase_orders")
      .select(
        `
        *,
        supplier:inventory_suppliers(*),
        items:inventory_purchase_order_items(*, item:inventory_items(item_id, item_name, display_id))
      `,
      )
      .eq("order_id", order_id)
      .single();

    if (updatedOrderError) {
      return NextResponse.json(
        { success: false, error: updatedOrderError.message },
        { status: 400 },
      );
    }

    await writeAuditLog(supabase, {
      action: "purchase_order_updated",
      entityType: "purchase_order",
      entityId: order_id,
      actorUserId: auth.user.id,
      actorRole: auth.role,
      severity: "info",
      summary: "Purchase order updated",
      metadata: {
        orderDisplayId: updatedOrder.display_id || existingOrder.display_id || null,
        previousStatus: existingOrder.status,
        nextStatus: updatedOrder.status,
        supplierName: updatedOrder.supplier?.supplier_name || null,
        supplierDisplayId: updatedOrder.supplier?.display_id || null,
        itemsCount: hasItemsUpdate ? normalizedItems.length : null,
        totalAmount: updatedOrder.total_amount,
        source: "purchase_orders_tab",
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: updatedOrder,
        message: "Purchase order updated successfully",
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
            : "Failed to update purchase order",
      },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();

    const auth = await getAuthenticatedUserAndRole(supabase);
    if (auth.error || !auth.user || !auth.role) {
      return NextResponse.json(
        { success: false, error: auth.error || "Unauthorized" },
        { status: auth.status || 401 },
      );
    }

    if (auth.role !== "doctor") {
      return NextResponse.json(
        {
          success: false,
          error: "Only doctors can receive purchase orders",
        },
        { status: 403 },
      );
    }

    const { user } = auth;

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

        if (Number(row.quantity_received || 0) > 0 && !row.expiry_date) {
          return NextResponse.json(
            {
              success: false,
              error: "Expiry date is required for received items.",
            },
            { status: 400 },
          );
        }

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

    const nextStatus = allReceived ? "received" : "partially_received";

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

    const { data: locationRow } = await supabase
      .from("inventory_locations")
      .select("location_name,display_id")
      .eq("location_id", location_id)
      .maybeSingle();

    await writeAuditLog(supabase, {
      action: "purchase_order_received",
      entityType: "purchase_order",
      entityId: order_id,
      actorUserId: user.id,
      actorRole: auth.role,
      severity: "info",
      summary: "Purchase order received",
      metadata: {
        orderDisplayId: poData.display_id || null,
        locationId: location_id,
        locationName: locationRow?.location_name || null,
        locationDisplayId: locationRow?.display_id || null,
        receivedLines: receivedItemsMap.size,
        transactionCount: transactionResults.length,
        nextStatus,
        source: "purchase_orders_tab",
      },
    });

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
