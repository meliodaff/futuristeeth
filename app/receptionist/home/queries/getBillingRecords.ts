import { SupabaseClient } from "@supabase/supabase-js";
import { OutstandingBillRow } from "../_components/types";

const CLINIC_TIME_ZONE = "Asia/Manila";

const getCurrentClinicMonthBounds = () => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CLINIC_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());

  const year = Number(parts.find((part) => part.type === "year")?.value || 0);
  const month = Number(
    parts.find((part) => part.type === "month")?.value || 0,
  );

  if (!year || !month) {
    const fallbackNow = new Date();
    return {
      monthStartIso: new Date(
        Date.UTC(fallbackNow.getUTCFullYear(), fallbackNow.getUTCMonth(), 1),
      ).toISOString(),
      nextMonthStartIso: new Date(
        Date.UTC(
          fallbackNow.getUTCFullYear(),
          fallbackNow.getUTCMonth() + 1,
          1,
        ),
      ).toISOString(),
    };
  }

  return {
    monthStartIso: new Date(Date.UTC(year, month - 1, 1)).toISOString(),
    nextMonthStartIso: new Date(Date.UTC(year, month, 1)).toISOString(),
  };
};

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

export async function getOutstandingBills(supabase: SupabaseClient, todayPatientIds: string[]): Promise<OutstandingBillRow[]> {
  try {
    const { monthStartIso, nextMonthStartIso } = getCurrentClinicMonthBounds();
    const { data, error } = await supabase
      .from("bills")
      .select(
        "bill_id, display_id, patient_id, total_amount, amount_paid, balance, payment_status, issued_at, patients(first_name, last_name)",
      )
      .gt("balance", 0)
      .gte("issued_at", monthStartIso)
      .lt("issued_at", nextMonthStartIso)
      .order("issued_at", { ascending: true })
      .limit(50);

    if (error) throw error;

    return ((data || []) as any[]).map(bill => {
      const patient = Array.isArray(bill.patients) ? bill.patients[0] : bill.patients;
      return {
        bill_id: bill.bill_id,
        display_id: bill.display_id,
        patient_id: bill.patient_id,
        patient_name: patient ? `${patient.first_name} ${patient.last_name}` : "Unknown",
        total_amount: bill.total_amount || 0,
        amount_paid: bill.amount_paid || 0,
        balance: bill.balance || 0,
        payment_status: bill.payment_status || "unpaid",
        issued_at: bill.issued_at,
        is_today_patient: todayPatientIds.includes(bill.patient_id),
      } satisfies OutstandingBillRow;
    });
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
