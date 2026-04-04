import { createServerSupabaseClient } from "@/lib/supabase/server";
import OutstandingBills from "./OutstandingBills";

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

const OUTSTANDING_BILLS_TTL_MS = 60_000;
const outstandingBillsCache = new Map<
  string,
  { expiresAt: number; data: OutstandingBillRow[] }
>();
const outstandingBillsRequestInFlight = new Map<
  string,
  Promise<OutstandingBillRow[]>
>();

export default async function OutstandingBillsSection({
  refreshKey,
  cacheVersion,
}: {
  refreshKey?: string;
  cacheVersion?: string;
}) {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const cacheKey = `outstanding-bills|${user?.id || "anonymous"}|${cacheVersion || "v0"}`;
  const cached = outstandingBillsCache.get(cacheKey);
  const shouldBypassCache = Boolean(refreshKey);

  if (!shouldBypassCache && cached && cached.expiresAt > Date.now()) {
    return <OutstandingBills bills={cached.data} />;
  }

  if (!outstandingBillsRequestInFlight.has(cacheKey)) {
    const request = (async () => {
      const { data: outstandingBillsData = [] } = await supabase
        .from("bills")
        .select(
          "bill_id, display_id, total_amount, amount_paid, payment_status, issued_at, patients(first_name, last_name), appointments(type, patients(first_name, last_name))",
        )
        .in("payment_status", ["unpaid", "partial"])
        .order("issued_at", { ascending: false })
        .limit(5);

      return (outstandingBillsData || []).map(
        (bill: any) => ({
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
        }),
      ) as OutstandingBillRow[];
    })();

    outstandingBillsRequestInFlight.set(cacheKey, request);
    request.finally(() => {
      outstandingBillsRequestInFlight.delete(cacheKey);
    });
  }

  const billsList = (await outstandingBillsRequestInFlight.get(cacheKey)) || [];

  outstandingBillsCache.set(cacheKey, {
    expiresAt: Date.now() + OUTSTANDING_BILLS_TTL_MS,
    data: billsList,
  });

  if (outstandingBillsCache.size > 200) {
    for (const [key, value] of outstandingBillsCache.entries()) {
      if (value.expiresAt <= Date.now()) {
        outstandingBillsCache.delete(key);
      }
    }
  }

  return <OutstandingBills bills={billsList} />;
}
