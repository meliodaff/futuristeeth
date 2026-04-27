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

    const baseQuery = supabase
      .from("inventory_suppliers")
      .select("*")
      .order("supplier_name", { ascending: true });

    let query = baseQuery;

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

    return NextResponse.json({ success: true, data: data ?? [] });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to fetch suppliers",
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
          error: "Only doctors and receptionists can add suppliers",
        },
        { status: 403 },
      );
    }

    const body = await request.json();

    const supplier_name = String(body?.supplier_name || "").trim();
    const contact_person = String(body?.contact_person || "").trim() || null;
    const email = String(body?.email || "").trim() || null;
    const phone = String(body?.phone || "").trim() || null;
    const city = String(body?.city || "").trim() || null;
    const payment_terms = String(body?.payment_terms || "").trim() || null;
    const notes = String(body?.notes || "").trim() || null;

    if (
      !supplier_name ||
      !contact_person ||
      !email ||
      !phone ||
      !city ||
      !payment_terms
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Supplier name, contact person, email, phone, city, and payment terms are required.",
        },
        { status: 400 },
      );
    }

    if (phone && !/^\d{11}$/.test(phone)) {
      return NextResponse.json(
        {
          success: false,
          error: "Phone number must be exactly 11 digits.",
        },
        { status: 400 },
      );
    }

    const { data, error } = await supabase
      .from("inventory_suppliers")
      .insert({
        supplier_name,
        contact_person,
        email,
        phone,
        city,
        payment_terms,
        notes,
        created_by: user.id,
        created_by_role: role,
        approval_status: role === "doctor" ? "approved" : "pending",
        is_active: role === "doctor",
        approved_by: role === "doctor" ? user.id : null,
        approved_at: role === "doctor" ? new Date().toISOString() : null,
      })
      .select()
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
      action: "inventory_supplier_created",
      entityType: "inventory_supplier",
      entityId: data.supplier_id,
      actorUserId: user.id,
      actorRole: role,
      severity: "info",
      summary:
        data?.approval_status === "pending"
          ? "Supplier submitted for approval"
          : "Supplier created",
      metadata: {
        supplierName: data.supplier_name,
        supplierDisplayId: data.display_id || null,
        city: data.city || null,
        paymentTerms: data.payment_terms || null,
        approvalStatus: data.approval_status || null,
        source: "suppliers_tab",
      },
    });

    if (data?.approval_status === "pending" && role !== "doctor") {
      await writeRoleNotifications(supabase, {
        role: "doctor",
        type: "general",
        title: "New Supplier for Approval",
        message: `A new supplier "${data.supplier_name}" (${data.display_id || "Pending ID"}) has been submitted and requires your approval.`,
        relatedId: data.supplier_id,
        relatedType: "inventory_supplier",
        excludeUserId: user.id,
      });
    }

    return NextResponse.json(
      {
        success: true,
        data,
        message:
          data?.approval_status === "pending"
            ? "Supplier submitted for doctor approval"
            : "Supplier added and approved successfully",
      },
      { status: 201 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to create supplier",
      },
      { status: 500 },
    );
  }
}
