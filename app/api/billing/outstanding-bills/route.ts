import { createServerSupabaseClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

type OutstandingBillRow = {
  bill_id: string;
  display_id?: string;
  patient_name: string;
  appointment_type: string;
  amount_due: number;
  total_amount: number;
  amount_paid: number;
  payment_status: string;
  days_old: number;
};

const capitalizeFirstLetter = (value?: string | null) => {
  if (!value) return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
};

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: outstandingBillsData = [] } = await supabase
      .from("bills")
      .select(
        "bill_id, display_id, total_amount, amount_paid, payment_status, issued_at, patients(first_name, last_name), appointments(type, patients(first_name, last_name))",
      )
      .in("payment_status", ["unpaid", "partial"])
      .order("issued_at", { ascending: false })
      .limit(5);

    const result = (outstandingBillsData || []).map((bill: any) => ({
      bill_id: bill.bill_id,
      display_id: bill.display_id,
      patient_name:
        [
          capitalizeFirstLetter(bill.patients?.first_name),
          capitalizeFirstLetter(bill.patients?.last_name),
        ]
          .filter(Boolean)
          .join(" ") || "Unknown Patient",
      appointment_type: bill.appointments?.type || "Appointment",
      amount_due: bill.total_amount - (bill.amount_paid || 0),
      total_amount: bill.total_amount,
      amount_paid: bill.amount_paid || 0,
      payment_status: bill.payment_status,
      days_old: Math.floor(
        (new Date().getTime() - new Date(bill.issued_at).getTime()) /
          (1000 * 60 * 60 * 24),
      ),
    })) as OutstandingBillRow[];

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error fetching outstanding bills:", error);
    return NextResponse.json(
      { error: "Failed to fetch outstanding bills" },
      { status: 500 },
    );
  }
}
