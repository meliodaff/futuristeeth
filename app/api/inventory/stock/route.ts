import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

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

// GET stock levels with optional filtering
export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const { searchParams } = new URL(request.url);

    let query = supabase.from("inventory_stock").select(
      `
      *,
      item:inventory_items(
        *,
        category:inventory_categories(category_id, category_name)
      ),
      location:inventory_locations(*)
    `,
    );

    const itemId = searchParams.get("item_id");
    const locationId = searchParams.get("location_id");

    if (itemId) {
      query = query.eq("item_id", itemId);
    }

    if (locationId) {
      query = query.eq("location_id", locationId);
    }

    const { data, error } = await query.order("updated_at", {
      ascending: false,
    });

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
        error: error instanceof Error ? error.message : "Failed to fetch stock",
      },
      { status: 500 },
    );
  }
}

// UPDATE stock level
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

    const { user, role } = auth;

    if (role !== "doctor") {
      return NextResponse.json(
        {
          success: false,
          error: "Only doctors can update stock directly",
        },
        { status: 403 },
      );
    }

    const body = await request.json();
    const { stock_id, quantity_on_hand, quantity_reserved } = body;

    if (!stock_id) {
      return NextResponse.json(
        { success: false, error: "Stock ID is required" },
        { status: 400 },
      );
    }

    const { data: existingStock, error: existingStockError } = await supabase
      .from("inventory_stock")
      .select(
        "stock_id, item_id, location_id, quantity_on_hand, quantity_reserved",
      )
      .eq("stock_id", stock_id)
      .single();

    if (existingStockError || !existingStock) {
      return NextResponse.json(
        { success: false, error: "Stock row not found" },
        { status: 404 },
      );
    }

    const currentOnHand = Number(existingStock.quantity_on_hand) || 0;
    const nextOnHand =
      quantity_on_hand !== undefined ? Number(quantity_on_hand) : currentOnHand;

    if (!Number.isFinite(nextOnHand) || nextOnHand < 0) {
      return NextResponse.json(
        {
          success: false,
          error: "quantity_on_hand must be a non-negative number",
        },
        { status: 400 },
      );
    }

    const updateData: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
      last_updated_by: user.id,
    };

    if (quantity_on_hand !== undefined) {
      updateData.quantity_on_hand = quantity_on_hand;
    }

    if (quantity_reserved !== undefined) {
      updateData.quantity_reserved = quantity_reserved;
    }

    const { data: updateResult, error } = await supabase
      .from("inventory_stock")
      .update(updateData)
      .eq("stock_id", stock_id)
      .select();

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 },
      );
    }

    // Keep audit trail + batch quantities aligned for on-hand adjustments.
    if (quantity_on_hand !== undefined) {
      const quantityDelta = nextOnHand - currentOnHand;

      if (quantityDelta !== 0) {
        const { data: transactionData, error: transactionError } =
          await supabase
            .from("inventory_transactions")
            .insert({
              item_id: existingStock.item_id,
              location_id: existingStock.location_id,
              transaction_type: "adjustment",
              quantity_change: quantityDelta,
              quantity_before: currentOnHand,
              quantity_after: nextOnHand,
              reference_type: "manual_adjustment",
              notes: "Stock level adjusted from inventory stock page",
              created_by: user.id,
            })
            .select("transaction_id")
            .single();

        if (transactionError) {
          return NextResponse.json(
            { success: false, error: transactionError.message },
            { status: 400 },
          );
        }

        if (quantityDelta > 0) {
          const { data: existingLegacyBatch } = await supabase
            .from("inventory_stock_batches")
            .select("batch_id, quantity_received, quantity_remaining")
            .eq("item_id", existingStock.item_id)
            .eq("location_id", existingStock.location_id)
            .is("lot_number", null)
            .is("expiry_date", null)
            .maybeSingle();

          if (existingLegacyBatch?.batch_id) {
            const { error: batchUpdateError } = await supabase
              .from("inventory_stock_batches")
              .update({
                quantity_received:
                  (existingLegacyBatch.quantity_received || 0) + quantityDelta,
                quantity_remaining:
                  (existingLegacyBatch.quantity_remaining || 0) + quantityDelta,
                updated_at: new Date().toISOString(),
              })
              .eq("batch_id", existingLegacyBatch.batch_id);

            if (batchUpdateError) {
              return NextResponse.json(
                { success: false, error: batchUpdateError.message },
                { status: 400 },
              );
            }
          } else {
            const { error: batchInsertError } = await supabase
              .from("inventory_stock_batches")
              .insert({
                item_id: existingStock.item_id,
                location_id: existingStock.location_id,
                lot_number: null,
                expiry_date: null,
                quantity_received: quantityDelta,
                quantity_remaining: quantityDelta,
                notes: "Auto-created from stock page manual adjustment",
                created_by: user.id,
              });

            if (batchInsertError) {
              return NextResponse.json(
                { success: false, error: batchInsertError.message },
                { status: 400 },
              );
            }
          }
        } else {
          let qtyToDeduct = Math.abs(quantityDelta);

          const { data: fefoBatches, error: fefoError } = await supabase
            .from("inventory_stock_batches")
            .select("batch_id, quantity_remaining")
            .eq("item_id", existingStock.item_id)
            .eq("location_id", existingStock.location_id)
            .gt("quantity_remaining", 0)
            .order("expiry_date", { ascending: true, nullsFirst: false })
            .order("created_at", { ascending: true });

          if (fefoError) {
            return NextResponse.json(
              { success: false, error: fefoError.message },
              { status: 400 },
            );
          }

          const allocations: Array<{ batch_id: string; qty: number }> = [];

          for (const batch of fefoBatches || []) {
            if (qtyToDeduct <= 0) break;

            const canTake = Math.min(
              qtyToDeduct,
              batch.quantity_remaining || 0,
            );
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
                { success: false, error: batchDeductError.message },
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
                error: "Insufficient batch quantity for stock adjustment.",
              },
              { status: 400 },
            );
          }

          if (transactionData?.transaction_id && allocations.length > 0) {
            const { error: allocInsertError } = await supabase
              .from("inventory_transaction_batch_allocations")
              .insert(
                allocations.map((a) => ({
                  transaction_id: transactionData.transaction_id,
                  batch_id: a.batch_id,
                  quantity_allocated: a.qty,
                })),
              );

            if (allocInsertError) {
              return NextResponse.json(
                { success: false, error: allocInsertError.message },
                { status: 400 },
              );
            }
          }
        }
      }
    }

    return NextResponse.json({
      success: true,
      data: updateResult?.[0],
      message: "Stock updated successfully",
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to update stock",
      },
      { status: 500 },
    );
  }
}
