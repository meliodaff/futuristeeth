import { SupabaseClient } from "@supabase/supabase-js";
import { BillingRecord } from "../_components/types";

export async function getBillingRecords(supabase: SupabaseClient) {
  try {
    const { data, error } = await supabase
      .from("bills")
      .select(
        "bill_id: bill_id, display_id, patient_id, total_amount, amount_paid, balance_due: balance, status: payment_status, issued_at, due_date, patients(first_name, last_name, display_id)",
      )
      .order("issued_at", { ascending: false });

    if (error) throw error;

    return (data as any[]).map(bill => ({
      invoice_id: bill.bill_id,
      display_id: bill.display_id,
      patient_id: bill.patient_id,
      total_amount: bill.total_amount || 0,
      amount_paid: bill.amount_paid || 0,
      balance_due: bill.balance_due || 0,
      status: bill.status || "pending",
      invoice_date: bill.issued_at,
      due_date: bill.due_date || bill.issued_at,
      patients: bill.patients,
    })) || [];
  } catch (error) {
    console.error("Error fetching billing records:", error);
    return [];
  }
}

export async function getOutstandingBills(supabase: SupabaseClient) {
  try {
    const { data, error } = await supabase
      .from("bills")
      .select(
        "bill_id: bill_id, display_id, patient_id, total_amount, amount_paid, balance_due: balance, status: payment_status, issued_at, due_date, patients(first_name, last_name, display_id)",
      )
      .gt("balance", 0)
      .order("issued_at", { ascending: true })
      .limit(10);

    if (error) throw error;

    return (data as any[]).map(bill => ({
      invoice_id: bill.bill_id,
      display_id: bill.display_id,
      patient_id: bill.patient_id,
      total_amount: bill.total_amount || 0,
      amount_paid: bill.amount_paid || 0,
      balance_due: bill.balance_due || 0,
      status: bill.status || "pending",
      invoice_date: bill.issued_at,
      due_date: bill.due_date || bill.issued_at,
      patients: bill.patients,
    })) || [];
  } catch (error) {
    console.error("Error fetching outstanding bills:", error);
    return [];
  }
}

export async function getBillingStats(supabase: SupabaseClient) {
  try {
    const { data, error } = await supabase
      .from("bills")
      .select("balance");

    if (error) throw error;

    const totalOutstanding = (data || []).reduce(
      (sum, record: { balance: number }) => sum + (record.balance || 0),
      0,
    );

    return { totalOutstanding };
  } catch (error) {
    console.error("Error fetching billing stats:", error);
    return { totalOutstanding: 0 };
  }
}
