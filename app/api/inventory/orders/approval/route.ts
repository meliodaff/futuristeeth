import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type AppRole = "doctor" | "receptionist" | "patient";
type ApprovalAction = "approve" | "reject";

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

    const { user, role } = auth;

    if (role !== "doctor") {
      return NextResponse.json(
        {
          success: false,
          error: "Only doctors can approve or reject purchase orders",
        },
        { status: 403 },
      );
    }

    const body = await request.json();
    const orderId = String(body?.order_id || "").trim();
    const action = String(body?.action || "").trim() as ApprovalAction;
    const approvalNotes =
      body?.approval_notes !== undefined && body?.approval_notes !== null
        ? String(body.approval_notes).trim()
        : null;

    if (!orderId || (action !== "approve" && action !== "reject")) {
      return NextResponse.json(
        {
          success: false,
          error: "order_id and valid action (approve|reject) are required",
        },
        { status: 400 },
      );
    }

    if (action === "reject" && !approvalNotes) {
      return NextResponse.json(
        {
          success: false,
          error: "Rejection note is required when rejecting a purchase order",
        },
        { status: 400 },
      );
    }

    const isApprove = action === "approve";

    const { data, error } = await supabase
      .from("inventory_purchase_orders")
      .update({
        approval_status: isApprove ? "approved" : "rejected",
        approved_by: isApprove ? user.id : null,
        approved_at: isApprove ? new Date().toISOString() : null,
        approval_notes: approvalNotes,
        status: isApprove ? "pending" : "cancelled",
      })
      .eq("order_id", orderId)
      .select(
        `
        *,
        supplier:inventory_suppliers(*),
        items:inventory_purchase_order_items(*, item:inventory_items(item_id, item_name, display_id))
      `,
      )
      .maybeSingle();

    if (error) {
      const isPermissionError =
        error.message.toLowerCase().includes("row-level security") ||
        error.message.toLowerCase().includes("permission denied");

      return NextResponse.json(
        { success: false, error: error.message },
        { status: isPermissionError ? 403 : 400 },
      );
    }

    if (!data) {
      return NextResponse.json(
        { success: false, error: "Purchase order not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      data,
      message: isApprove
        ? "Purchase order approved successfully"
        : "Purchase order rejected",
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to update purchase order approval",
      },
      { status: 500 },
    );
  }
}
