import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/lib/data/auditLogs";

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

export async function GET() {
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

    let query = supabase
      .from("inventory_restock_requests")
      .select(
        `
        *,
        item:inventory_items(item_id, item_name, display_id),
        location:inventory_locations(location_id, location_name, display_id)
      `,
      )
      .order("created_at", { ascending: false });

    if (role !== "doctor") {
      query = query.eq("requested_by", user.id);
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 },
      );
    }

    return NextResponse.json({ success: true, data: data ?? [] });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch restock requests",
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

    if (role !== "receptionist") {
      return NextResponse.json(
        {
          success: false,
          error: "Only receptionists can submit restock requests",
        },
        { status: 403 },
      );
    }

    const body = await request.json();
    const stockId = String(body?.stock_id || "").trim();
    const itemId = String(body?.item_id || "").trim();
    const locationId = String(body?.location_id || "").trim();
    const quantityRequested = Number(body?.quantity_requested || 0);
    const lotNumber = String(body?.lot_number || "").trim() || null;
    const expiryDate = String(body?.expiry_date || "").trim() || null;
    const notes = String(body?.notes || "").trim() || null;

    if (!stockId || !itemId || !locationId || quantityRequested <= 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            "stock_id, item_id, location_id and a positive quantity_requested are required",
        },
        { status: 400 },
      );
    }

    if (!expiryDate) {
      return NextResponse.json(
        {
          success: false,
          error: "Expiry date is required.",
        },
        { status: 400 },
      );
    }

    if (expiryDate) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const parsed = new Date(expiryDate);
      parsed.setHours(0, 0, 0, 0);
      if (Number.isNaN(parsed.getTime()) || parsed < today) {
        return NextResponse.json(
          {
            success: false,
            error: "Expiry date cannot be in the past.",
          },
          { status: 400 },
        );
      }
    }

    const { data, error } = await supabase
      .from("inventory_restock_requests")
      .insert({
        stock_id: stockId,
        item_id: itemId,
        location_id: locationId,
        quantity_requested: quantityRequested,
        lot_number: lotNumber,
        expiry_date: expiryDate,
        notes,
        status: "pending",
        requested_by: user.id,
      })
      .select(
        `
        *,
        item:inventory_items(item_id, item_name, display_id),
        location:inventory_locations(location_id, location_name, display_id)
      `,
      )
      .single();

    if (error) {
      const isPermissionError =
        error.message.toLowerCase().includes("row-level security") ||
        error.message.toLowerCase().includes("permission denied");

      return NextResponse.json(
        { success: false, error: error.message },
        { status: isPermissionError ? 403 : 400 },
      );
    }

    await writeAuditLog(supabase, {
      action: "inventory_restock_requested",
      entityType: "inventory_item",
      entityId: data.item_id,
      actorUserId: user.id,
      actorRole: role,
      severity: "info",
      summary: "Restock request submitted",
      metadata: {
        requestId: data.request_id,
        requestDisplayId: data.display_id || null,
        itemName: data.item?.item_name || null,
        itemDisplayId: data.item?.display_id || null,
        locationName: data.location?.location_name || null,
        locationDisplayId: data.location?.display_id || null,
        quantityRequested: data.quantity_requested,
        lotNumber: data.lot_number,
        expiryDate: data.expiry_date,
        notes: data.notes,
        source: "stock_levels_tab",
      },
    });

    return NextResponse.json(
      {
        success: true,
        data,
        message: "Restock request submitted for doctor approval",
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
            : "Failed to submit restock request",
      },
      { status: 500 },
    );
  }
}
