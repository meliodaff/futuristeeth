import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/lib/data/auditLogs";
import { writeRoleNotifications } from "@/lib/data/notifications";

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
          error: "Only doctors can approve or reject restock requests",
        },
        { status: 403 },
      );
    }

    const body = await request.json();
    const requestId = String(body?.request_id || "").trim();
    const action = String(body?.action || "").trim() as ApprovalAction;
    const approvalNotes =
      body?.approval_notes !== undefined && body?.approval_notes !== null
        ? String(body.approval_notes).trim()
        : null;

    if (!requestId || (action !== "approve" && action !== "reject")) {
      return NextResponse.json(
        {
          success: false,
          error: "request_id and valid action (approve|reject) are required",
        },
        { status: 400 },
      );
    }

    if (action === "reject" && !approvalNotes) {
      return NextResponse.json(
        {
          success: false,
          error: "Rejection note is required when rejecting a restock request",
        },
        { status: 400 },
      );
    }

    const { data: existingRequest, error: requestError } = await supabase
      .from("inventory_restock_requests")
      .select("*")
      .eq("request_id", requestId)
      .single();

    if (requestError || !existingRequest) {
      return NextResponse.json(
        { success: false, error: "Restock request not found" },
        { status: 404 },
      );
    }

    if (existingRequest.status !== "pending") {
      return NextResponse.json(
        {
          success: false,
          error: "Only pending restock requests can be processed",
        },
        { status: 400 },
      );
    }

    const isApprove = action === "approve";

    if (isApprove) {
      const quantityRequested = Number(existingRequest.quantity_requested || 0);

      const { data: stockRow } = await supabase
        .from("inventory_stock")
        .select("quantity_on_hand, quantity_reserved")
        .eq("item_id", existingRequest.item_id)
        .eq("location_id", existingRequest.location_id)
        .single();

      const currentQuantity = Number(stockRow?.quantity_on_hand || 0);
      const currentReserved = Number(stockRow?.quantity_reserved || 0);
      const newQuantity = currentQuantity + quantityRequested;

      const { error: txError } = await supabase
        .from("inventory_transactions")
        .insert({
          item_id: existingRequest.item_id,
          location_id: existingRequest.location_id,
          transaction_type: "purchase",
          quantity_change: quantityRequested,
          quantity_before: currentQuantity,
          quantity_after: newQuantity,
          reference_type: "restock_request_approval",
          reference_id: existingRequest.request_id,
          lot_number: existingRequest.lot_number,
          expiry_date: existingRequest.expiry_date,
          notes: existingRequest.notes || "Approved restock request",
          created_by: user.id,
        });

      if (txError) {
        return NextResponse.json(
          { success: false, error: txError.message },
          { status: 400 },
        );
      }

      const { error: stockUpsertError } = await supabase
        .from("inventory_stock")
        .upsert(
          {
            stock_id: existingRequest.stock_id,
            item_id: existingRequest.item_id,
            location_id: existingRequest.location_id,
            quantity_on_hand: newQuantity,
            quantity_reserved: currentReserved,
            last_updated_by: user.id,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "item_id,location_id" },
        );

      if (stockUpsertError) {
        return NextResponse.json(
          { success: false, error: stockUpsertError.message },
          { status: 400 },
        );
      }

      const lotNumber = existingRequest.lot_number || null;
      const expiryDate = existingRequest.expiry_date || null;

      const { data: existingBatch } = await supabase
        .from("inventory_stock_batches")
        .select("batch_id, quantity_received, quantity_remaining")
        .eq("item_id", existingRequest.item_id)
        .eq("location_id", existingRequest.location_id)
        .is("lot_number", lotNumber)
        .is("expiry_date", expiryDate)
        .maybeSingle();

      if (existingBatch?.batch_id) {
        const { error: batchUpdateError } = await supabase
          .from("inventory_stock_batches")
          .update({
            quantity_received:
              Number(existingBatch.quantity_received || 0) + quantityRequested,
            quantity_remaining:
              Number(existingBatch.quantity_remaining || 0) + quantityRequested,
            updated_at: new Date().toISOString(),
          })
          .eq("batch_id", existingBatch.batch_id);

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
            item_id: existingRequest.item_id,
            location_id: existingRequest.location_id,
            lot_number: lotNumber,
            expiry_date: expiryDate,
            quantity_received: quantityRequested,
            quantity_remaining: quantityRequested,
            notes: existingRequest.notes || "Approved restock request",
            created_by: user.id,
          });

        if (batchInsertError) {
          return NextResponse.json(
            { success: false, error: batchInsertError.message },
            { status: 400 },
          );
        }
      }
    }

    const { data, error } = await supabase
      .from("inventory_restock_requests")
      .update({
        status: isApprove ? "approved" : "rejected",
        approved_by: user.id,
        approved_at: new Date().toISOString(),
        approval_notes: approvalNotes,
      })
      .eq("request_id", requestId)
      .select(
        `
        *,
        item:inventory_items(item_id, item_name, display_id),
        location:inventory_locations(location_id, location_name, display_id)
      `,
      )
      .single();

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 },
      );
    }

    await writeAuditLog(supabase, {
      action: isApprove
        ? "inventory_restock_request_approved"
        : "inventory_restock_request_rejected",
      entityType: "inventory_item",
      entityId: data.item_id,
      actorUserId: user.id,
      actorRole: role,
      severity: isApprove ? "info" : "warning",
      summary: isApprove
        ? "Restock request approved"
        : "Restock request rejected",
      metadata: {
        requestId: data.request_id,
        requestDisplayId: data.display_id || null,
        itemName: data.item?.item_name || null,
        itemDisplayId: data.item?.display_id || null,
        locationName: data.location?.location_name || null,
        locationDisplayId: data.location?.display_id || null,
        quantityRequested: data.quantity_requested,
        approvalNotes: approvalNotes,
        status: data.status,
        source: "stock_levels_tab",
      },
    });

    await writeRoleNotifications(supabase, {
      role: "receptionist",
      type: "general",
      title: isApprove
        ? "Restock Request Approved"
        : "Restock Request Rejected",
      message: `Restock request${data.display_id ? ` (${data.display_id})` : ""} for ${data.item?.item_name || "an inventory item"} was ${isApprove ? "approved" : "rejected"}${approvalNotes ? `. Note: ${approvalNotes}` : "."}`,
      relatedId: data.request_id,
      relatedType: "inventory_restock_request",
      excludeUserId: user.id,
    });

    return NextResponse.json({
      success: true,
      data,
      message: isApprove
        ? "Restock request approved and stock updated"
        : "Restock request rejected",
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to process restock request",
      },
      { status: 500 },
    );
  }
}
