import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/lib/data/auditLogs";

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const { searchParams } = new URL(request.url);

    let query = supabase.from("inventory_transactions").select(
      `
      *,
      item:inventory_items(*),
      location:inventory_locations(*)
    `,
    );

    const itemId = searchParams.get("item_id");
    const transactionType = searchParams.get("type");
    const limit = searchParams.get("limit") || "100";

    if (itemId) {
      query = query.eq("item_id", itemId);
    }

    if (transactionType) {
      query = query.eq("transaction_type", transactionType);
    }

    const { data, error } = await query
      .order("created_at", { ascending: false })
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
            : "Failed to fetch transactions",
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

    const { data: actorUser } = await supabase
      .from("users")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    const body = await request.json();
    const {
      item_id,
      location_id,
      transaction_type,
      quantity_change,
      quantity_before,
      quantity_after,
      reference_type,
      reference_id,
      customer_type,
      patient_id,
      walkin_name,
      walkin_phone,
      expiry_date,
      lot_number,
      source_batch_id,
      notes,
    } = body;

    if (
      !item_id ||
      !location_id ||
      !transaction_type ||
      quantity_change === undefined
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Missing required fields",
        },
        { status: 400 },
      );
    }

    // Validate transaction type
    const validTypes = ["purchase", "usage", "adjustment", "transfer", "count"];
    if (!validTypes.includes(transaction_type)) {
      return NextResponse.json(
        {
          success: false,
          error: `Invalid transaction type. Must be one of: ${validTypes.join(", ")}`,
        },
        { status: 400 },
      );
    }

    if (transaction_type === "purchase" && !expiry_date) {
      return NextResponse.json(
        {
          success: false,
          error: "Expiry date is required for purchase transactions.",
        },
        { status: 400 },
      );
    }

    // Get current stock
    const { data: stock } = await supabase
      .from("inventory_stock")
      .select("quantity_on_hand")
      .eq("item_id", item_id)
      .eq("location_id", location_id)
      .single();

    const currentQuantity = stock?.quantity_on_hand || 0;
    const newQuantity = currentQuantity + quantity_change;

    if (newQuantity < 0) {
      return NextResponse.json(
        { success: false, error: "Insufficient stock for this transaction." },
        { status: 400 },
      );
    }

    // Record transaction
    const { data: transactionData, error: transactionError } = await supabase
      .from("inventory_transactions")
      .insert({
        item_id,
        location_id,
        transaction_type,
        quantity_change,
        quantity_before:
          quantity_before !== undefined ? quantity_before : currentQuantity,
        quantity_after:
          quantity_after !== undefined ? quantity_after : newQuantity,
        reference_type,
        reference_id,
        customer_type,
        patient_id,
        walkin_name,
        walkin_phone,
        expiry_date,
        lot_number,
        source_batch_id,
        notes,
        created_by: user.id,
      })
      .select();

    if (transactionError) {
      return NextResponse.json(
        { success: false, error: transactionError.message },
        { status: 400 },
      );
    }

    const transactionId = transactionData?.[0]?.transaction_id;

    // Batch tracking for accurate expiry + FEFO.
    if (transaction_type !== "count") {
      if (quantity_change > 0) {
        const receivedQty = quantity_change;

        // Upsert target batch (lot+expiry defines a logical batch).
        const { data: existingBatch } = await supabase
          .from("inventory_stock_batches")
          .select("batch_id, quantity_received, quantity_remaining")
          .eq("item_id", item_id)
          .eq("location_id", location_id)
          .is("lot_number", lot_number ?? null)
          .is("expiry_date", expiry_date ?? null)
          .maybeSingle();

        if (existingBatch?.batch_id) {
          const { error: batchUpdateError } = await supabase
            .from("inventory_stock_batches")
            .update({
              quantity_received:
                (existingBatch.quantity_received || 0) + receivedQty,
              quantity_remaining:
                (existingBatch.quantity_remaining || 0) + receivedQty,
              updated_at: new Date().toISOString(),
            })
            .eq("batch_id", existingBatch.batch_id);

          if (batchUpdateError) {
            return NextResponse.json(
              {
                success: false,
                error: `Failed to update inventory batch: ${batchUpdateError.message}`,
              },
              { status: 400 },
            );
          }
        } else {
          const { error: batchInsertError } = await supabase
            .from("inventory_stock_batches")
            .insert({
              item_id,
              location_id,
              lot_number: lot_number ?? null,
              expiry_date: expiry_date ?? null,
              quantity_received: receivedQty,
              quantity_remaining: receivedQty,
              notes: notes || null,
              created_by: user.id,
            });

          if (batchInsertError) {
            return NextResponse.json(
              {
                success: false,
                error: `Failed to create inventory batch: ${batchInsertError.message}`,
              },
              { status: 400 },
            );
          }
        }
      }

      if (quantity_change < 0) {
        let qtyToDeduct = Math.abs(quantity_change);

        // Backfill one legacy batch when stock exists but no batches yet.
        const { data: existingBatches, error: existingBatchesError } =
          await supabase
            .from("inventory_stock_batches")
            .select("batch_id")
            .eq("item_id", item_id)
            .eq("location_id", location_id)
            .gt("quantity_remaining", 0)
            .limit(1);

        if (existingBatchesError) {
          return NextResponse.json(
            {
              success: false,
              error: `Failed to read inventory batches: ${existingBatchesError.message}`,
            },
            { status: 400 },
          );
        }

        if (
          (!existingBatches || existingBatches.length === 0) &&
          currentQuantity > 0
        ) {
          const { error: legacyBatchError } = await supabase
            .from("inventory_stock_batches")
            .insert({
              item_id,
              location_id,
              lot_number: null,
              expiry_date: null,
              quantity_received: currentQuantity,
              quantity_remaining: currentQuantity,
              notes: "Auto-created legacy batch from existing stock",
              created_by: user.id,
            });

          if (legacyBatchError) {
            return NextResponse.json(
              {
                success: false,
                error: `Failed to bootstrap legacy batch: ${legacyBatchError.message}`,
              },
              { status: 400 },
            );
          }
        }

        const { data: fefoBatches, error: fefoError } = await supabase
          .from("inventory_stock_batches")
          .select("batch_id, quantity_remaining")
          .eq("item_id", item_id)
          .eq("location_id", location_id)
          .gt("quantity_remaining", 0)
          .order("expiry_date", { ascending: true, nullsFirst: false })
          .order("created_at", { ascending: true });

        if (fefoError) {
          return NextResponse.json(
            {
              success: false,
              error: `Failed to read FEFO batches: ${fefoError.message}`,
            },
            { status: 400 },
          );
        }

        const allocations: Array<{ batch_id: string; qty: number }> = [];

        for (const batch of fefoBatches || []) {
          if (qtyToDeduct <= 0) break;

          const canTake = Math.min(qtyToDeduct, batch.quantity_remaining || 0);
          if (canTake <= 0) continue;

          const { error: batchDeductError } = await supabase
            .from("inventory_stock_batches")
            .update({
              quantity_remaining: (batch.quantity_remaining || 0) - canTake,
              updated_at: new Date().toISOString(),
            })
            .eq("batch_id", batch.batch_id);

          if (batchDeductError) {
            return NextResponse.json(
              {
                success: false,
                error: `Failed to deduct from batch: ${batchDeductError.message}`,
              },
              { status: 400 },
            );
          }

          allocations.push({ batch_id: batch.batch_id, qty: canTake });
          qtyToDeduct -= canTake;
        }

        if (qtyToDeduct > 0) {
          return NextResponse.json(
            {
              success: false,
              error: "Insufficient batch quantity to fulfill transaction.",
            },
            { status: 400 },
          );
        }

        if (transactionId && allocations.length > 0) {
          const { error: allocInsertError } = await supabase
            .from("inventory_transaction_batch_allocations")
            .insert(
              allocations.map((a) => ({
                transaction_id: transactionId,
                batch_id: a.batch_id,
                quantity_allocated: a.qty,
              })),
            );

          if (allocInsertError) {
            return NextResponse.json(
              {
                success: false,
                error: `Failed to save batch allocations: ${allocInsertError.message}`,
              },
              { status: 400 },
            );
          }
        }
      }
    }

    // Update stock if transaction is not just a count
    if (transaction_type !== "count") {
      const { error: updateError } = await supabase
        .from("inventory_stock")
        .update({
          quantity_on_hand: newQuantity,
          updated_at: new Date().toISOString(),
          last_updated_by: user.id,
        })
        .eq("item_id", item_id)
        .eq("location_id", location_id);

      // If update failed (likely no stock record exists), insert it instead
      if (updateError) {
        const { error: insertError } = await supabase
          .from("inventory_stock")
          .insert({
            item_id,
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
    }

    if (reference_type === "stock_levels_direct_restock") {
      const [{ data: itemRow }, { data: locationRow }] = await Promise.all([
        supabase
          .from("inventory_items")
          .select("item_name,display_id")
          .eq("item_id", item_id)
          .maybeSingle(),
        supabase
          .from("inventory_locations")
          .select("location_name,display_id")
          .eq("location_id", location_id)
          .maybeSingle(),
      ]);

      await writeAuditLog(supabase, {
        action: "inventory_stock_restocked",
        entityType: "inventory_item",
        entityId: item_id,
        actorUserId: user.id,
        actorRole: actorUser?.role || null,
        severity: "info",
        summary: "Stock level restocked",
        metadata: {
          transactionId: transactionData?.[0]?.transaction_id || null,
          transactionDisplayId: transactionData?.[0]?.display_id || null,
          itemName: itemRow?.item_name || null,
          itemDisplayId: itemRow?.display_id || null,
          locationName: locationRow?.location_name || null,
          locationDisplayId: locationRow?.display_id || null,
          quantityChange: quantity_change,
          quantityBefore:
            quantity_before !== undefined ? quantity_before : currentQuantity,
          quantityAfter:
            quantity_after !== undefined ? quantity_after : newQuantity,
          lotNumber: lot_number || null,
          expiryDate: expiry_date || null,
          source: "stock_levels_tab",
        },
      });
    }

    return NextResponse.json(
      {
        success: true,
        data: transactionData?.[0],
        message: "Transaction recorded successfully",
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
            : "Failed to record transaction",
      },
      { status: 500 },
    );
  }
}
