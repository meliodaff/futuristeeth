import { createServerSupabaseClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/data/auditLogs";
import { writeRoleNotifications } from "@/lib/data/notifications";

type CheckoutLine = {
  item_id: string;
  item_name: string;
  quantity: number;
  unit_cost: number;
};

const REUSABLE_BILL_STATUSES = new Set(["unpaid", "partial"]);

const CLINIC_TIME_ZONE = "Asia/Manila";

const toIsoDate = (value: Date) => {
  const year = value.getUTCFullYear();
  const month = String(value.getUTCMonth() + 1).padStart(2, "0");
  const day = String(value.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getClinicDatePlusDays = (days: number) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CLINIC_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = Number(parts.find((part) => part.type === "year")?.value || 0);
  const month = Number(parts.find((part) => part.type === "month")?.value || 0);
  const day = Number(parts.find((part) => part.type === "day")?.value || 0);

  const baseDate = new Date(Date.UTC(year, month - 1, day));
  baseDate.setUTCDate(baseDate.getUTCDate() + days);

  return toIsoDate(baseDate);
};

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { data: actorUser } = await supabase
      .from("users")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    const body = await request.json();

    const lines = Array.isArray(body.lines)
      ? (body.lines as CheckoutLine[])
      : [];
    const customerType = String(body.customer_type || "")
      .trim()
      .toLowerCase();
    const patientId = String(body.patient_id || "").trim() || null;
    const appointmentId = String(body.appointment_id || "").trim() || null;
    const walkinName = String(body.walkin_name || "").trim() || null;
    const walkinPhone = String(body.walkin_phone || "").trim() || null;
    const discountPercent = Number(body.discount_percent) || 0;
    const taxPercent = Number(body.tax_percent) || 0;
    const notes = String(body.notes || "").trim() || null;

    if (!["registered", "walkin"].includes(customerType)) {
      return NextResponse.json(
        {
          success: false,
          error: "customer_type must be either registered or walkin.",
        },
        { status: 400 },
      );
    }

    if (customerType === "registered" && !patientId) {
      return NextResponse.json(
        {
          success: false,
          error: "patient_id is required for registered customers.",
        },
        { status: 400 },
      );
    }

    if (customerType === "walkin" && !walkinName && !walkinPhone) {
      return NextResponse.json(
        {
          success: false,
          error:
            "walkin_name or walkin_phone is required for walk-in customers.",
        },
        { status: 400 },
      );
    }

    if (lines.length === 0) {
      return NextResponse.json(
        { success: false, error: "Cart is empty." },
        { status: 400 },
      );
    }

    if (
      !Number.isFinite(discountPercent) ||
      discountPercent < 0 ||
      discountPercent > 100
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "discount_percent must be between 0 and 100.",
        },
        { status: 400 },
      );
    }

    if (!Number.isFinite(taxPercent) || taxPercent < 0 || taxPercent > 100) {
      return NextResponse.json(
        {
          success: false,
          error: "tax_percent must be between 0 and 100.",
        },
        { status: 400 },
      );
    }

    const invalidLine = lines.find(
      (line) =>
        !line.item_id ||
        !line.item_name ||
        !Number.isFinite(Number(line.quantity)) ||
        Number(line.quantity) <= 0 ||
        !Number.isFinite(Number(line.unit_cost)) ||
        Number(line.unit_cost) < 0,
    );

    if (invalidLine) {
      return NextResponse.json(
        { success: false, error: "One or more cart lines are invalid." },
        { status: 400 },
      );
    }

    const cartItemIds = Array.from(
      new Set(
        lines.map((line) => String(line.item_id || "").trim()).filter(Boolean),
      ),
    );

    const { data: itemRows, error: itemRowsError } = await supabase
      .from("inventory_items")
      .select("*")
      .in("item_id", cartItemIds);

    if (itemRowsError) {
      return NextResponse.json(
        { success: false, error: itemRowsError.message },
        { status: 400 },
      );
    }

    const itemById = new Map(
      ((itemRows as Array<Record<string, unknown>> | null) ?? []).map((row) => [
        String(row.item_id || ""),
        row,
      ]),
    );

    const missingItem = cartItemIds.find((itemId) => !itemById.has(itemId));
    if (missingItem) {
      return NextResponse.json(
        { success: false, error: "One or more cart items were not found." },
        { status: 400 },
      );
    }

    const inactiveItem = cartItemIds.find((itemId) => {
      const row = itemById.get(itemId);
      return row && row.is_active !== true;
    });

    if (inactiveItem) {
      return NextResponse.json(
        { success: false, error: "One or more cart items are inactive." },
        { status: 400 },
      );
    }

    const disallowedFillingItem = cartItemIds.find((itemId) => {
      const row = itemById.get(itemId);
      return Boolean(String(row?.filling_material || "").trim());
    });

    if (disallowedFillingItem) {
      return NextResponse.json(
        {
          success: false,
          error: "Filling material inventory items are not sellable in POS.",
        },
        { status: 400 },
      );
    }

    const nonSellableItem = cartItemIds.find((itemId) => {
      const row = itemById.get(itemId);
      return row?.is_pos_sellable === false;
    });

    if (nonSellableItem) {
      return NextResponse.json(
        {
          success: false,
          error: "One or more cart items are not allowed in POS checkout.",
        },
        { status: 400 },
      );
    }

    // Validate appointment_id if provided
    if (appointmentId) {
      const { data: appointmentRow, error: appointmentError } = await supabase
        .from("appointments")
        .select("appointment_id,patient_id")
        .eq("appointment_id", appointmentId)
        .maybeSingle();

      if (appointmentError) {
        return NextResponse.json(
          { success: false, error: appointmentError.message },
          { status: 400 },
        );
      }

      if (!appointmentRow?.appointment_id) {
        return NextResponse.json(
          { success: false, error: "Selected appointment was not found." },
          { status: 400 },
        );
      }

      if (patientId && String(appointmentRow.patient_id || "") !== patientId) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Selected appointment does not belong to the selected patient.",
          },
          { status: 400 },
        );
      }
    }

    const computedSubtotal = lines.reduce(
      (sum, line) => sum + Number(line.quantity) * Number(line.unit_cost),
      0,
    );
    const discountAmount = (computedSubtotal * discountPercent) / 100;
    const taxableAmount = Math.max(computedSubtotal - discountAmount, 0);
    const taxAmount = (taxableAmount * taxPercent) / 100;
    const persistedTaxAmount = taxPercent > 0 ? taxAmount : null;
    const totalAmount = taxableAmount + (persistedTaxAmount || 0);

    const issuedAt = new Date();
    const nowIso = issuedAt.toISOString();
    const dueDateIso = getClinicDatePlusDays(7);

    console.log("[POS_CHECKOUT_BILL_ISSUED_BY]", {
      authUserId: user.id,
      patientId,
      appointmentId,
      customerType,
      walkinName,
      walkinPhone,
    });

    let createdNewBill = false;
    let resolvedBillId = "";
    let resolvedBillDisplayId: string | null = null;

    if (appointmentId) {
      const { data: existingAppointmentBills, error: existingBillsError } =
        await supabase
          .from("bills")
          .select("bill_id,display_id,payment_status,issued_at")
          .eq("appointment_id", appointmentId)
          .order("issued_at", { ascending: false });

      if (existingBillsError) {
        return NextResponse.json(
          { success: false, error: existingBillsError.message },
          { status: 400 },
        );
      }

      const reusableBill = (existingAppointmentBills || []).find((bill) =>
        REUSABLE_BILL_STATUSES.has(
          String(bill.payment_status || "").toLowerCase(),
        ),
      );

      if (reusableBill?.bill_id) {
        resolvedBillId = String(reusableBill.bill_id);
        resolvedBillDisplayId = String(reusableBill.display_id || "") || null;
      }
    }

    if (!resolvedBillId) {
      const { data: createdBill, error: billError } = await supabase
        .from("bills")
        .insert({
          patient_id: patientId,
          appointment_id: appointmentId,
          customer_type: customerType || null,
          walkin_name: customerType === "walkin" ? walkinName : null,
          walkin_phone: customerType === "walkin" ? walkinPhone : null,
          issued_by: user.id,
          subtotal: computedSubtotal,
          discount: discountAmount,
          tax: persistedTaxAmount,
          discount_reason:
            discountPercent > 0 ? `POS discount (${discountPercent}%)` : null,
          total_amount: totalAmount,
          amount_paid: 0,
          payment_status: totalAmount > 0 ? "unpaid" : "paid",
          due_date: dueDateIso,
          notes,
          issued_at: nowIso,
        })
        .select("bill_id,display_id")
        .single();

      if (billError || !createdBill?.bill_id) {
        const lowerBillErrorMessage = String(
          billError?.message || "",
        ).toLowerCase();
        const patientConstraintFailure =
          lowerBillErrorMessage.includes('null value in column "patient_id"') &&
          lowerBillErrorMessage.includes("violates not-null constraint");

        return NextResponse.json(
          {
            success: false,
            error: patientConstraintFailure
              ? "Walk-in billing requires bills.patient_id to be nullable. Run sql/make_bills_patient_id_nullable.sql in Supabase SQL editor."
              : billError?.message || "Failed to create invoice.",
          },
          { status: 400 },
        );
      }

      createdNewBill = true;
      resolvedBillId = String(createdBill.bill_id);
      resolvedBillDisplayId = String(createdBill.display_id || "") || null;
    }

    const billItemsPayload = lines.map((line) => ({
      bill_id: resolvedBillId,
      treatment_id: null,
      description: line.item_name,
      quantity: Number(line.quantity),
      unit_price: Number(line.unit_cost),
    }));

    const { error: billItemsError } = await supabase
      .from("bill_items")
      .insert(billItemsPayload);

    if (billItemsError) {
      return NextResponse.json(
        {
          success: false,
          error: `Failed to create invoice line items: ${billItemsError.message}`,
        },
        { status: 400 },
      );
    }

    const { data: allBillItems, error: billItemsFetchError } = await supabase
      .from("bill_items")
      .select("quantity,unit_price")
      .eq("bill_id", resolvedBillId);

    if (billItemsFetchError) {
      return NextResponse.json(
        { success: false, error: billItemsFetchError.message },
        { status: 400 },
      );
    }

    const recalculatedSubtotal = (
      (allBillItems as Array<{
        quantity: number | null;
        unit_price: number | null;
      }> | null) ?? []
    ).reduce(
      (sum, row) =>
        sum + (Number(row.quantity) || 0) * (Number(row.unit_price) || 0),
      0,
    );

    const { data: existingBillTotals, error: existingBillTotalsError } =
      await supabase
        .from("bills")
        .select("discount,tax,amount_paid")
        .eq("bill_id", resolvedBillId)
        .single();

    if (existingBillTotalsError) {
      return NextResponse.json(
        { success: false, error: existingBillTotalsError.message },
        { status: 400 },
      );
    }

    const discount = Number(existingBillTotals?.discount) || 0;
    const tax = Number(existingBillTotals?.tax) || 0;
    const amountPaid = Number(existingBillTotals?.amount_paid) || 0;
    const recalculatedTotal = Math.max(
      recalculatedSubtotal - discount + tax,
      0,
    );
    const balance = Math.max(recalculatedTotal - amountPaid, 0);
    const paymentStatus =
      balance <= 0 ? "paid" : amountPaid > 0 ? "partial" : "unpaid";

    const { error: updateBillError } = await supabase
      .from("bills")
      .update({
        subtotal: recalculatedSubtotal,
        tax: tax > 0 ? tax : null,
        total_amount: recalculatedTotal,
        payment_status: paymentStatus,
      })
      .eq("bill_id", resolvedBillId);

    if (updateBillError) {
      return NextResponse.json(
        { success: false, error: updateBillError.message },
        { status: 400 },
      );
    }

    const { data: finalBill, error: finalBillError } = await supabase
      .from("bills")
      .select("bill_id,display_id,total_amount,payment_status")
      .eq("bill_id", resolvedBillId)
      .single();

    if (finalBillError || !finalBill?.bill_id) {
      return NextResponse.json(
        {
          success: false,
          error:
            finalBillError?.message || "Failed to load invoice after checkout.",
        },
        { status: 400 },
      );
    }

    await writeAuditLog(supabase, {
      action: createdNewBill ? "invoice_created" : "invoice_updated",
      entityType: "invoice",
      entityId: finalBill.bill_id,
      actorUserId: user.id,
      actorRole: actorUser?.role || null,
      patientId: patientId || null,
      appointmentId: appointmentId || null,
      severity: "info",
      summary: createdNewBill
        ? "POS invoice created"
        : "POS items added to existing appointment invoice",
      metadata: {
        invoiceDisplayId: finalBill.display_id,
        mergedIntoExistingInvoice: !createdNewBill,
        customerType,
        lineItemsCount: lines.length,
        subtotal: computedSubtotal,
        discountPercent,
        discountAmount,
        taxPercent,
        taxAmount: persistedTaxAmount,
        totalAmount: finalBill.total_amount,
        paymentStatus: finalBill.payment_status,
        source: "pos_checkout",
      },
    });

    const finalStatus = String(finalBill.payment_status || "").toLowerCase();
    if (finalStatus === "partial" || finalStatus === "unpaid") {
      await writeRoleNotifications(supabase, {
        role: "receptionist",
        type: "billing_alert",
        title: "Outstanding Bill Alert",
        message: `Bill ${finalBill.display_id || finalBill.bill_id} is ${finalStatus} after POS checkout.`,
        relatedId: finalBill.bill_id,
        relatedType: "bill",
        excludeUserId: user.id,
      });
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          bill_id: finalBill.bill_id,
          display_id: finalBill.display_id || resolvedBillDisplayId,
          total_amount: finalBill.total_amount,
          payment_status: finalBill.payment_status,
        },
      },
      { status: createdNewBill ? 201 : 200 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to create POS invoice.",
      },
      { status: 500 },
    );
  }
}
