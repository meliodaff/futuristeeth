import { createServerSupabaseClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

type BillItemRow = {
  item_id: string;
  display_id: string | null;
  treatment_id: string | null;
  description: string | null;
  quantity: number | null;
  unit_price: number | null;
  total_price: number | null;
  treatments?:
    | {
        treatment_name: string | null;
      }
    | {
        treatment_name: string | null;
      }[]
    | null;
};

type PaymentRow = {
  payment_id: string;
  display_id: string | null;
  amount: number | null;
  payment_method: string | null;
  reference_no: string | null;
  paid_at: string | null;
  notes: string | null;
};

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ billId: string }> },
) {
  try {
    const supabase = await createServerSupabaseClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const resolvedParams = await params;
    const billId = String(resolvedParams.billId || "").trim();

    if (!billId) {
      return NextResponse.json(
        { error: "Missing required path param: billId" },
        { status: 400 },
      );
    }

    const { data: bill, error: billError } = await supabase
      .from("bills")
      .select("*,patients(first_name,last_name),appointments(type)")
      .eq("bill_id", billId)
      .single();

    if (billError || !bill) {
      return NextResponse.json(
        { error: "Invoice not found." },
        { status: 404 },
      );
    }

    const [billItemsResult, paymentsResult] = await Promise.all([
      supabase
        .from("bill_items")
        .select(
          "item_id,display_id,treatment_id,description,quantity,unit_price,total_price,treatments(treatment_name)",
        )
        .eq("bill_id", billId)
        .order("display_id", { ascending: true }),
      supabase
        .from("payments")
        .select(
          "payment_id,display_id,amount,payment_method,reference_no,paid_at,notes",
        )
        .eq("bill_id", billId)
        .order("paid_at", { ascending: false }),
    ]);

    const { data: billItemsData, error: billItemsError } = billItemsResult;
    const { data: paymentsData, error: paymentsError } = paymentsResult;

    if (billItemsError) {
      return NextResponse.json(
        { error: billItemsError.message },
        { status: 400 },
      );
    }

    if (paymentsError) {
      return NextResponse.json(
        { error: paymentsError.message },
        { status: 400 },
      );
    }

    const items = ((billItemsData as BillItemRow[] | null) ?? []).map(
      (item) => {
        const quantity = Number(item.quantity) || 0;
        const unitPrice = Number(item.unit_price) || 0;
        const lineTotal =
          Number(item.total_price) || Math.max(quantity, 1) * unitPrice;
        const treatmentName = Array.isArray(item.treatments)
          ? item.treatments[0]?.treatment_name || null
          : item.treatments?.treatment_name || null;

        return {
          ...item,
          treatments: treatmentName ? { treatment_name: treatmentName } : null,
          quantity,
          unit_price: unitPrice,
          line_total: lineTotal,
        };
      },
    );

    const payments = (paymentsData as PaymentRow[] | null) ?? [];

    const recalculatedSubtotal = items.reduce(
      (sum, item) => sum + (Number(item.line_total) || 0),
      0,
    );
    const recalculatedAmountPaid = payments.reduce(
      (sum, payment) => sum + (Number(payment.amount) || 0),
      0,
    );
    const persistedDiscount =
      Number((bill as { discount?: number | null })?.discount) || 0;
    const persistedTotal =
      Number((bill as { total_amount?: number | null })?.total_amount) || 0;
    const rawPersistedTax = Number((bill as { tax?: number | null })?.tax);
    const inferredTax = Math.max(
      persistedTotal - (recalculatedSubtotal - persistedDiscount),
      0,
    );
    const persistedTax = Number.isFinite(rawPersistedTax)
      ? Math.max(rawPersistedTax, 0)
      : inferredTax;
    const resolvedTotal =
      persistedTotal > 0
        ? persistedTotal
        : Math.max(recalculatedSubtotal - persistedDiscount + persistedTax, 0);
    const recalculatedBalance = Math.max(
      resolvedTotal - recalculatedAmountPaid,
      0,
    );

    return NextResponse.json({
      success: true,
      data: {
        bill,
        items,
        payments,
        summary: {
          subtotal: recalculatedSubtotal,
          discount: persistedDiscount,
          tax: persistedTax,
          total: resolvedTotal,
          amount_paid: recalculatedAmountPaid,
          balance: recalculatedBalance,
        },
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch invoice breakdown.",
      },
      { status: 500 },
    );
  }
}
