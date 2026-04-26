import { createServerSupabaseClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/data/auditLogs";
import { writeRoleNotifications } from "@/lib/data/notifications";

const ALLOWED_PAYMENT_METHODS = new Set([
  "cash",
  "credit_card",
  "debit_card",
  "gcash",
  "maya",
  "insurance",
  "bank_transfer",
]);

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();

    const billId = String(body.bill_id || "").trim();
    const amount = Number(body.amount);
    const paymentMethod = String(body.payment_method || "")
      .trim()
      .toLowerCase();
    const paymentSource = String(body.source || "invoice_payment")
      .trim()
      .toLowerCase();
    const referenceNo = String(body.reference_no || "").trim() || null;
    const notes = String(body.notes || "").trim() || null;

    if (!billId) {
      return NextResponse.json(
        { error: "Missing required field: bill_id" },
        { status: 400 },
      );
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { error: "Amount must be greater than 0." },
        { status: 400 },
      );
    }

    if (!ALLOWED_PAYMENT_METHODS.has(paymentMethod)) {
      return NextResponse.json(
        { error: "Invalid payment method." },
        { status: 400 },
      );
    }

    const { data: bill, error: billError } = await supabase
      .from("bills")
      .select(
        "bill_id,display_id,patient_id,appointment_id,total_amount,amount_paid,payment_status",
      )
      .eq("bill_id", billId)
      .single();

    if (billError || !bill) {
      return NextResponse.json({ error: "Bill not found." }, { status: 404 });
    }

    const loweredStatus = String(bill.payment_status || "").toLowerCase();
    if (["paid", "waived", "refunded"].includes(loweredStatus)) {
      return NextResponse.json(
        { error: `Cannot collect payment for a ${loweredStatus} bill.` },
        { status: 400 },
      );
    }

    const totalAmount = Number(bill.total_amount) || 0;
    const amountPaid = Number(bill.amount_paid) || 0;
    const balance = Math.max(totalAmount - amountPaid, 0);

    // Preflight bill update permission to avoid inserting payments
    // when the bill row cannot be updated (commonly RLS policy gap).
    const { data: preflightBill, error: preflightError } = await supabase
      .from("bills")
      .update({ payment_status: bill.payment_status })
      .eq("bill_id", bill.bill_id)
      .select("bill_id")
      .maybeSingle();

    if (preflightError) {
      return NextResponse.json(
        { error: preflightError.message },
        { status: 400 },
      );
    }

    if (!preflightBill?.bill_id) {
      return NextResponse.json(
        {
          error:
            "Payment cannot be recorded because this user cannot update the bill record. Check RLS UPDATE policy on bills.",
        },
        { status: 403 },
      );
    }

    if (balance <= 0) {
      return NextResponse.json(
        { error: "This bill has no remaining balance." },
        { status: 400 },
      );
    }

    if (amount > balance) {
      return NextResponse.json(
        {
          error: "Payment amount cannot exceed remaining balance.",
          balance,
        },
        { status: 400 },
      );
    }

    const { data: receptionistProfile, error: receptionistError } =
      await supabase
        .from("receptionists")
        .select("receptionist_id")
        .eq("user_id", user.id)
        .maybeSingle();

    if (receptionistError) {
      return NextResponse.json(
        { error: receptionistError.message },
        { status: 400 },
      );
    }

    const receivedBy = receptionistProfile?.receptionist_id || null;

    const { data: insertedPayment, error: paymentInsertError } = await supabase
      .from("payments")
      .insert({
        bill_id: bill.bill_id,
        patient_id: bill.patient_id,
        received_by: receivedBy,
        amount,
        payment_method: paymentMethod,
        reference_no: referenceNo,
        notes,
        paid_at: new Date().toISOString(),
      })
      .select(
        "payment_id,display_id,bill_id,patient_id,amount,payment_method,reference_no,paid_at,notes",
      )
      .single();

    if (paymentInsertError) {
      return NextResponse.json(
        { error: paymentInsertError.message },
        { status: 400 },
      );
    }

    const { data: paymentRows, error: paymentRowsError } = await supabase
      .from("payments")
      .select("amount")
      .eq("bill_id", bill.bill_id);

    if (paymentRowsError) {
      return NextResponse.json(
        { error: paymentRowsError.message },
        { status: 400 },
      );
    }

    const recalculatedAmountPaid = (
      (paymentRows as { amount: number | null }[] | null) ?? []
    ).reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
    const recalculatedBalance = Math.max(
      totalAmount - recalculatedAmountPaid,
      0,
    );
    const recalculatedStatus =
      recalculatedBalance <= 0
        ? "paid"
        : recalculatedAmountPaid > 0
          ? "partial"
          : "unpaid";

    const { data: syncedBill, error: billSyncError } = await supabase
      .from("bills")
      .update({
        amount_paid: recalculatedAmountPaid,
        payment_status: recalculatedStatus,
      })
      .eq("bill_id", bill.bill_id)
      .select("bill_id,amount_paid,payment_status")
      .maybeSingle();

    if (billSyncError) {
      return NextResponse.json(
        { error: billSyncError.message },
        { status: 400 },
      );
    }

    if (!syncedBill?.bill_id) {
      return NextResponse.json(
        {
          error:
            "Payment was recorded but the bill row was not updated. Check RLS UPDATE policy on bills.",
        },
        { status: 500 },
      );
    }

    const { data: updatedBill, error: updatedBillError } = await supabase
      .from("bills")
      .select("bill_id,total_amount,amount_paid,balance,payment_status")
      .eq("bill_id", bill.bill_id)
      .single();

    if (updatedBillError) {
      return NextResponse.json(
        { error: updatedBillError.message },
        { status: 400 },
      );
    }

    const { data: actorUser } = await supabase
      .from("users")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    await writeAuditLog(supabase, {
      action: "payment_recorded",
      entityType: "invoice",
      entityId: bill.bill_id,
      actorUserId: user.id,
      actorRole: actorUser?.role || null,
      patientId: bill.patient_id || null,
      appointmentId:
        (bill as { appointment_id?: string | null }).appointment_id || null,
      severity: "info",
      summary: "Invoice payment recorded",
      metadata: {
        invoiceDisplayId: bill.display_id,
        paymentId: insertedPayment.payment_id,
        paymentDisplayId: insertedPayment.display_id,
        amount,
        paymentMethod: paymentMethod,
        balanceAfter: updatedBill.balance,
        paymentStatus: updatedBill.payment_status,
        source: paymentSource,
      },
    });

    const updatedStatus = String(updatedBill.payment_status || "").toLowerCase();
    if (updatedStatus === "partial" || updatedStatus === "unpaid") {
      const balanceAfter = Number(updatedBill.balance) || 0;
      await writeRoleNotifications(supabase, {
        role: "receptionist",
        type: "billing_alert",
        title: "Outstanding Bill Alert",
        message: `Bill ${bill.display_id || bill.bill_id} still has an outstanding balance of ${balanceAfter.toFixed(2)} (${updatedStatus}).`,
        relatedId: bill.bill_id,
        relatedType: "bill",
        excludeUserId: user.id,
      });
    }

    return NextResponse.json({
      success: true,
      message: "Payment recorded successfully.",
      payment: insertedPayment,
      bill: updatedBill,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to record payment.",
      },
      { status: 500 },
    );
  }
}
