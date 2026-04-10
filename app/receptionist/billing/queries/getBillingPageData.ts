import { SupabaseClient } from "@supabase/supabase-js";
import type { BillRecord } from "../_components/billingUtils";

export type BillingPageData = {
  bills: BillRecord[];
  todaysSales: number;
  invoicesToday: number;
  recordCount: number;
};

export async function getBillingPageData(
  supabase: SupabaseClient,
): Promise<BillingPageData> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const [{ data, error }, { count, error: countError }] = await Promise.all([
    supabase
      .from("bills")
      .select("*")
      .order("issued_at", { ascending: false })
      .limit(200),
    supabase.from("payments").select("*", { count: "exact", head: true }),
  ]);

  if (error) {
    throw error;
  }

  if (countError) {
    throw countError;
  }

  const bills = (data as BillRecord[] | null) ?? [];

  const todaysBills = bills.filter((bill) => {
    if (!bill.issued_at) {
      return false;
    }

    const issuedAt = new Date(bill.issued_at);
    return issuedAt >= today && issuedAt < tomorrow;
  });

  const todaysSales = todaysBills.reduce((sum, bill) => {
    const total = typeof bill.total_amount === "number" ? bill.total_amount : 0;
    return sum + total;
  }, 0);

  return {
    bills,
    todaysSales,
    invoicesToday: todaysBills.length,
    recordCount: typeof count === "number" ? count : 0,
  };
}
