import Link from "next/link";
import { IoArrowBack } from "react-icons/io5";
import PaymentSummaryCards from "./_components/PaymentSummaryCards";
import PaymentsHistoryClient from "./_components/PaymentsHistoryClient";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const PAYMENTS_HISTORY_CACHE_TTL_MS = 60_000;
const paymentsHistoryCache = new Map<
  string,
  { expiresAt: number; data: any[] }
>();

export default async function PaymentsHistoryPage() {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const cacheKey = `receptionist-payments-history|${user?.id || "anonymous"}`;
  const cachedPayments = paymentsHistoryCache.get(cacheKey);

  let payments: any[] = [];
  let errorMessage: string | null = null;

  if (cachedPayments && cachedPayments.expiresAt > Date.now()) {
    payments = cachedPayments.data;
  } else {
    const { data: paymentsData, error } = await supabase
      .from("payments")
      .select(
        "*, patients(first_name, last_name), bills(display_id, total_amount, due_date)",
      )
      .order("paid_at", { ascending: false })
      .limit(500);

    if (error) {
      errorMessage = error.message;
      console.error("Error fetching payments:", error);
    } else {
      payments = Array.isArray(paymentsData) ? paymentsData : [];

      paymentsHistoryCache.set(cacheKey, {
        expiresAt: Date.now() + PAYMENTS_HISTORY_CACHE_TTL_MS,
        data: payments,
      });

      if (paymentsHistoryCache.size > 200) {
        for (const [key, value] of paymentsHistoryCache.entries()) {
          if (value.expiresAt <= Date.now()) {
            paymentsHistoryCache.delete(key);
          }
        }
      }
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <Link
            href="/receptionist/billing"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
          >
            <IoArrowBack className="text-base" />
            <span>Back to Billing & Payments</span>
          </Link>
        </div>
      </div>

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-black">
          Failed to load payments: {errorMessage}
        </div>
      )}

      <PaymentSummaryCards payments={payments} />

      {/* Payments Table */}
      <PaymentsHistoryClient payments={payments} />
    </div>
  );
}