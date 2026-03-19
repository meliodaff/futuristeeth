import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// GET stock levels with optional filtering
export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const { searchParams } = new URL(request.url);

    let query = supabase.from("inventory_stock").select(
      `
      *,
      item:inventory_items(*),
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
    const { data: authData } = await supabase.auth.getUser();
    const user = authData?.user;

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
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
