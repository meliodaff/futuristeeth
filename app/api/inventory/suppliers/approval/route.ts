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
          error: "Only doctors can approve or reject suppliers",
        },
        { status: 403 },
      );
    }

    const body = await request.json();
    const supplierId = String(body?.supplier_id || "").trim();
    const action = String(body?.action || "").trim() as ApprovalAction;
    const approvalNotes =
      body?.approval_notes !== undefined && body?.approval_notes !== null
        ? String(body.approval_notes).trim()
        : null;

    if (!supplierId || (action !== "approve" && action !== "reject")) {
      return NextResponse.json(
        {
          success: false,
          error: "supplier_id and valid action (approve|reject) are required",
        },
        { status: 400 },
      );
    }

    if (action === "reject" && !approvalNotes) {
      return NextResponse.json(
        {
          success: false,
          error: "Rejection note is required when rejecting a supplier",
        },
        { status: 400 },
      );
    }

    const isApprove = action === "approve";

    const { data, error } = await supabase
      .from("inventory_suppliers")
      .update({
        approval_status: isApprove ? "approved" : "rejected",
        approved_by: isApprove ? user.id : null,
        approved_at: isApprove ? new Date().toISOString() : null,
        approval_notes: approvalNotes,
        is_active: isApprove,
      })
      .eq("supplier_id", supplierId)
      .select("*")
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
        { success: false, error: "Supplier not found" },
        { status: 404 },
      );
    }

    await writeAuditLog(supabase, {
      action: isApprove
        ? "inventory_supplier_approved"
        : "inventory_supplier_rejected",
      entityType: "inventory_supplier",
      entityId: data.supplier_id,
      actorUserId: user.id,
      actorRole: role,
      severity: isApprove ? "info" : "warning",
      summary: isApprove ? "Supplier approved" : "Supplier rejected",
      metadata: {
        supplierName: data.supplier_name,
        supplierDisplayId: data.display_id || null,
        city: data.city || null,
        paymentTerms: data.payment_terms || null,
        approvalStatus: data.approval_status || null,
        approvalNotes: approvalNotes,
        source: "suppliers_tab",
      },
    });

    await writeRoleNotifications(supabase, {
      role: "receptionist",
      type: "general",
      title: isApprove ? "Supplier Approved" : "Supplier Rejected",
      message: `${data.supplier_name}${data.display_id ? ` (${data.display_id})` : ""} was ${isApprove ? "approved" : "rejected"}${approvalNotes ? `. Note: ${approvalNotes}` : "."}`,
      relatedId: data.supplier_id,
      relatedType: "inventory_supplier",
      excludeUserId: user.id,
    });

    return NextResponse.json({
      success: true,
      data,
      message: isApprove
        ? "Supplier approved successfully"
        : "Supplier rejected",
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to update supplier approval",
      },
      { status: 500 },
    );
  }
}
