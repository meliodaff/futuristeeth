import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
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

    const auth = await getAuthenticatedUserAndRole(supabase);
    if (auth.error || !auth.user || !auth.role) {
      return NextResponse.json(
        { success: false, error: auth.error || "Unauthorized" },
        { status: auth.status || 401 },
      );
    }

    const { user, role } = auth;

    const baseQuery = supabase
      .from("inventory_items")
      .select(
        `
        *,
        category:inventory_categories(*),
        supplier:inventory_suppliers(*)
      `,
      )
      .order("created_at", { ascending: false });

    let query = baseQuery;

    // Doctors can review all submissions, while receptionists can see active items plus their own submissions.
    if (role === "doctor") {
      query = baseQuery;
    } else if (role === "receptionist") {
      query = baseQuery.or(
        `is_active.eq.true,and(created_by.eq.${user.id},approval_status.eq.pending)`,
      );
    } else {
      query = baseQuery.eq("is_active", true);
    }

    const { data, error } = await query;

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
          error: "Only doctors and receptionists can create inventory items",
        },
        { status: 403 },
      );
    }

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
      filling_material,
      filling_quantity_per_unit,
      is_pos_sellable,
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

    const allowedFillingMaterials = new Set([
      "composite",
      "amalgam",
      "gold",
      "ceramic",
      "glass_ionomer",
    ]);

    const normalizedFillingMaterial = String(filling_material || "")
      .trim()
      .toLowerCase();

    if (
      normalizedFillingMaterial &&
      !allowedFillingMaterials.has(normalizedFillingMaterial)
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "filling_material must be one of composite, amalgam, gold, ceramic, or glass_ionomer.",
        },
        { status: 400 },
      );
    }

    const resolvedFillingMaterial =
      normalizedFillingMaterial || null;

    const parsedFillingQuantityPerUnit = Number(filling_quantity_per_unit);
    const resolvedFillingQuantityPerUnit = resolvedFillingMaterial
      ? Number.isFinite(parsedFillingQuantityPerUnit) &&
        parsedFillingQuantityPerUnit > 0
        ? parsedFillingQuantityPerUnit
        : null
      : 1;

    if (resolvedFillingMaterial && resolvedFillingQuantityPerUnit === null) {
      return NextResponse.json(
        {
          success: false,
          error: "filling_quantity_per_unit must be greater than zero.",
        },
        { status: 400 },
      );
    }

    const resolvedPosSellable = resolvedFillingMaterial
      ? false
      : typeof is_pos_sellable === "boolean"
        ? is_pos_sellable
        : true;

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
        filling_material: resolvedFillingMaterial,
        filling_quantity_per_unit: resolvedFillingQuantityPerUnit,
        is_pos_sellable: resolvedPosSellable,
        created_by: user.id,
        created_by_role: role,
        approval_status: role === "doctor" ? "approved" : "pending",
        is_active: role === "doctor",
        approved_by: role === "doctor" ? user.id : null,
        approved_at: role === "doctor" ? new Date().toISOString() : null,
      })
      .select();

    if (error) {
      const isPermissionError =
        error.message.toLowerCase().includes("row-level security") ||
        error.message.toLowerCase().includes("permission denied");

      return NextResponse.json(
        { success: false, error: error.message },
        { status: isPermissionError ? 403 : 400 },
      );
    }

    const createdItem = data?.[0];
    const approvalStatus = createdItem?.approval_status;
    const resolvedCategoryId = createdItem?.category_id || category_id;

    if (createdItem?.item_id) {
      const { data: activeLocations, error: activeLocationsError } =
        await supabase
          .from("inventory_locations")
          .select("location_id")
          .eq("is_active", true);

      if (!activeLocationsError && (activeLocations?.length || 0) > 0) {
        const stockRows = activeLocations!.map((location) => ({
          item_id: createdItem.item_id,
          location_id: location.location_id,
          quantity_on_hand: 0,
          quantity_reserved: 0,
          last_updated_by: user.id,
        }));

        await supabase
          .from("inventory_stock")
          .upsert(stockRows, {
            onConflict: "item_id,location_id",
            ignoreDuplicates: true,
          });
      }
    }

    const { data: categoryRow } = await supabase
      .from("inventory_categories")
      .select("category_name")
      .eq("category_id", resolvedCategoryId)
      .maybeSingle();

    const categoryName =
      String(categoryRow?.category_name || "").trim() || null;

    const message =
      approvalStatus === "pending"
        ? "Item submitted for doctor approval"
        : "Item created and approved successfully";

    if (approvalStatus === "pending" && role !== "doctor") {
      await writeRoleNotifications(supabase, {
        role: "doctor",
        type: "general",
        title: "New Item for Approval",
        message: `A new inventory item "${createdItem?.item_name || item_name}" (${createdItem?.display_id || "Pending ID"}) has been submitted and requires your approval.`,
        relatedId: createdItem?.item_id || "",
        relatedType: "inventory_item",
        excludeUserId: user.id,
      });
    }

    await writeAuditLog(supabase, {
      action: "inventory_item_created",
      entityType: "inventory_item",
      entityId: createdItem?.item_id || null,
      actorUserId: user.id,
      actorRole: role,
      severity: "info",
      summary:
        approvalStatus === "pending"
          ? "Inventory item submitted for approval"
          : "Inventory item created",
      metadata: {
        itemName: createdItem?.item_name || item_name,
        itemDisplayId: createdItem?.display_id || null,
        approvalStatus: createdItem?.approval_status || null,
        categoryName,
      },
    });

    return NextResponse.json(
      { success: true, data: createdItem, message },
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
