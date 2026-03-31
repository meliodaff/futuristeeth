import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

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

    // Get current stock
    const { data: stock } = await supabase
      .from("inventory_stock")
      .select("quantity_on_hand")
      .eq("item_id", item_id)
      .eq("location_id", location_id)
      .single();

    const currentQuantity = stock?.quantity_on_hand || 0;
    const newQuantity = currentQuantity + quantity_change;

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
