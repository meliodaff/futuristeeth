import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();

    const { data, error } = await supabase
      .from("inventory_items")
      .select(
        `
        *,
        category:inventory_categories(*),
        supplier:inventory_suppliers(*)
      `,
      )
      .eq("is_active", true)
      .order("created_at", { ascending: false });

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
        error: error instanceof Error ? error.message : "Failed to fetch items",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const body = await request.json();

    const {
      item_name,
      category_id,
      sku,
      description,
      unit_of_measure,
      reorder_level,
      reorder_quantity,
      unit_cost,
      preferred_supplier_id,
      notes,
    } = body;

    if (!item_name || !category_id) {
      return NextResponse.json(
        {
          success: false,
          error: "Item name and category are required",
        },
        { status: 400 },
      );
    }

    const { data, error } = await supabase
      .from("inventory_items")
      .insert({
        item_name,
        category_id,
        sku,
        description,
        unit_of_measure,
        reorder_level,
        reorder_quantity,
        unit_cost,
        preferred_supplier_id,
        notes,
      })
      .select();

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { success: true, data: data?.[0], message: "Item created successfully" },
      { status: 201 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to create item",
      },
      { status: 500 },
    );
  }
}
