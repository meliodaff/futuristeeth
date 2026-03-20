import Link from "next/link";
import { IoArrowBack } from "react-icons/io5";
import PaymentSummaryCards from "./_components/PaymentSummaryCards";
import PaymentsHistoryClient from "./_components/PaymentsHistoryClient";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function PaymentsHistoryPage() {
  const supabase = await createServerSupabaseClient();

  const { data: paymentsData, error } = await supabase
    .from("payments")
    .select(
      "*, patients(first_name, last_name), bills(display_id, total_amount, due_date)",
    )
    .order("paid_at", { ascending: false })
    .limit(500);

  const payments = Array.isArray(paymentsData) ? paymentsData : [];

  if (error) {
    console.error("Error fetching payments:", error);
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <Link
            href="/doctor/billing"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
          >
            <IoArrowBack className="text-base" />
            <span>Back to Billing & Payments</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-black">
          Failed to load payments: {error.message}
        </div>
      )}

      <PaymentSummaryCards payments={payments} />

      {/* Payments Table */}
      <PaymentsHistoryClient payments={payments} />
    </div>
  );
}
