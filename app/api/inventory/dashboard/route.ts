import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { data: profile, error: roleError } = await supabase
      .from("users")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (roleError || !profile?.role) {
      return NextResponse.json(
        {
          success: false,
          error: roleError?.message || "Unable to determine user role",
        },
        { status: roleError ? 400 : 403 },
      );
    }

    const role = profile.role;
    const itemsQuery = supabase
      .from("inventory_items")
      .select(
        `
            *,
            category:inventory_categories(*),
            supplier:inventory_suppliers(*)
          `,
      )
      .order("created_at", { ascending: false });

    const scopedItemsQuery =
      role === "doctor"
        ? itemsQuery
        : role === "receptionist"
          ? itemsQuery.or(
              `is_active.eq.true,and(created_by.eq.${user.id},approval_status.eq.pending)`,
            )
          : itemsQuery.eq("is_active", true);

    const suppliersQuery = supabase
      .from("inventory_suppliers")
      .select("*")
      .order("supplier_name", { ascending: true });

    const scopedSuppliersQuery =
      role === "doctor"
        ? suppliersQuery
        : role === "receptionist"
          ? suppliersQuery.or(
              `is_active.eq.true,and(created_by.eq.${user.id},approval_status.eq.pending)`,
            )
          : suppliersQuery.eq("is_active", true);

    const purchaseOrdersQuery = supabase
      .from("inventory_purchase_orders")
      .select(
        `
            *,
            supplier:inventory_suppliers(*),
            items:inventory_purchase_order_items(*, item:inventory_items(item_id, item_name, display_id))
          `,
      )
      .order("order_date", { ascending: false });

    const scopedPurchaseOrdersQuery =
      role === "doctor"
        ? purchaseOrdersQuery
        : role === "receptionist"
          ? purchaseOrdersQuery.or(
              `approval_status.eq.approved,and(created_by.eq.${user.id},approval_status.eq.pending)`,
            )
          : purchaseOrdersQuery.eq("approval_status", "approved");

    const [
      itemsResult,
      stockResult,
      suppliersResult,
      categoriesResult,
      purchaseOrdersResult,
      locationsResult,
    ] = await Promise.all([
      scopedItemsQuery,
      supabase
        .from("inventory_stock")
        .select(
          `
            *,
            item:inventory_items(*),
            location:inventory_locations(*)
          `,
        )
        .order("updated_at", { ascending: false }),
      scopedSuppliersQuery,
      supabase
        .from("inventory_categories")
        .select("category_id, display_id, category_name")
        .eq("is_active", true)
        .order("category_name", { ascending: true }),
      scopedPurchaseOrdersQuery,
      supabase
        .from("inventory_locations")
        .select("location_id, display_id, location_name")
        .eq("is_active", true)
        .order("location_name", { ascending: true }),
    ]);

    const firstError =
      itemsResult.error ||
      stockResult.error ||
      suppliersResult.error ||
      categoriesResult.error ||
      purchaseOrdersResult.error ||
      locationsResult.error;

    if (firstError) {
      return NextResponse.json(
        { success: false, error: firstError.message },
        { status: 400 },
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        currentUserRole: role,
        items: itemsResult.data ?? [],
        stock: stockResult.data ?? [],
        suppliers: suppliersResult.data ?? [],
        categories: categoriesResult.data ?? [],
        purchaseOrders: purchaseOrdersResult.data ?? [],
        locations: locationsResult.data ?? [],
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch inventory dashboard data",
      },
      { status: 500 },
    );
  }
}
