import { createServerSupabaseClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

type CheckoutLine = {
  item_id: string;
  item_name: string;
  quantity: number;
  unit_cost: number;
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

    const body = await request.json();

    const lines = Array.isArray(body.lines)
      ? (body.lines as CheckoutLine[])
      : [];
    const customerType = String(body.customer_type || "")
      .trim()
      .toLowerCase();
    const patientId = String(body.patient_id || "").trim() || null;
    const appointmentId = String(body.appointment_id || "").trim() || null;
    const subtotal = Number(body.subtotal);
    const discountPercent = Number(body.discount_percent) || 0;
    const taxPercent = Number(body.tax_percent) || 0;
    const notes = String(body.notes || "").trim() || null;

    if (lines.length === 0) {
      return NextResponse.json(
        { success: false, error: "Cart is empty." },
        { status: 400 },
      );
    }

    if (!Number.isFinite(subtotal) || subtotal < 0) {
      return NextResponse.json(
        { success: false, error: "Invalid subtotal." },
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

    const discountAmount = (subtotal * discountPercent) / 100;
    const taxableAmount = subtotal - discountAmount;
    const taxAmount = (taxableAmount * taxPercent) / 100;
    const totalAmount = taxableAmount + taxAmount;

    const { data: receptionistProfile } = await supabase
      .from("receptionists")
      .select("receptionist_id")
      .eq("user_id", user.id)
      .maybeSingle();

    const issuedBy = receptionistProfile?.receptionist_id || null;
    const nowIso = new Date().toISOString();

    const { data: createdBill, error: billError } = await supabase
      .from("bills")
      .insert({
        patient_id: patientId,
        appointment_id: appointmentId,
        issued_by: issuedBy,
        subtotal,
        discount: discountAmount,
        discount_reason:
          discountPercent > 0 ? `POS discount (${discountPercent}%)` : null,
        total_amount: totalAmount,
        amount_paid: 0,
        payment_status: totalAmount > 0 ? "unpaid" : "paid",
        due_date: nowIso,
        notes,
        issued_at: nowIso,
      })
      .select("bill_id,display_id,total_amount,payment_status")
      .single();

    if (billError || !createdBill?.bill_id) {
      return NextResponse.json(
        {
          success: false,
          error: billError?.message || "Failed to create invoice.",
        },
        { status: 400 },
      );
    }

    const billItemsPayload = lines.map((line) => ({
      bill_id: createdBill.bill_id,
      treatment_id: null,
      description: line.item_name,
      quantity: Number(line.quantity),
      unit_price: Number(line.unit_cost),
    }));

    const { error: billItemsError } = await supabase
      .from("bill_items")
      .insert(billItemsPayload);

    if (billItemsError) {
      await supabase.from("bills").delete().eq("bill_id", createdBill.bill_id);

      return NextResponse.json(
        {
          success: false,
          error: `Failed to create invoice line items: ${billItemsError.message}`,
        },
        { status: 400 },
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          bill_id: createdBill.bill_id,
          display_id: createdBill.display_id,
          total_amount: createdBill.total_amount,
          payment_status: createdBill.payment_status,
        },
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
            : "Failed to create POS invoice.",
      },
      { status: 500 },
    );
  }
}
