import { createServerSupabaseClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import type {
  DepositRecord,
  CollectionRecord,
  ARAgingRecord,
  ProductionVsCollection,
} from "@/app/doctor/report/_components/types";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidDate(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(s);
  return !isNaN(d.getTime());
}

function toDateStr(iso: string): string {
  return iso.slice(0, 10);
}

function monthLabel(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-US", { month: "short" });
}

function dayLabel(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function diffDays(a: string, b: string): number {
  return Math.round(
    (new Date(b).getTime() - new Date(a).getTime()) / (1000 * 60 * 60 * 24),
  );
}

function ageBucket(days: number): "0-30" | "31-60" | "61-90" | "90+" {
  if (days <= 30) return "0-30";
  if (days <= 60) return "31-60";
  if (days <= 90) return "61-90";
  return "90+";
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const params = request.nextUrl.searchParams;
    const from = params.get("from") ?? "";
    const to = params.get("to") ?? "";

    if (!from || !isValidDate(from)) {
      return NextResponse.json(
        { error: "Missing or invalid 'from' date (expected YYYY-MM-DD)" },
        { status: 400 },
      );
    }
    if (!to || !isValidDate(to)) {
      return NextResponse.json(
        { error: "Missing or invalid 'to' date (expected YYYY-MM-DD)" },
        { status: 400 },
      );
    }

    // ── Parallel queries ──────────────────────────────────────────────────────
    const [billsResult, paymentsResult, arBillsResult] = await Promise.all([
      supabase
        .from("bills")
        .select("issued_at, total_amount")
        .gte("issued_at", from)
        .lte("issued_at", to),
      supabase
        .from("payments")
        .select("paid_at, amount")
        .gte("paid_at", from)
        .lte("paid_at", to),
      supabase
        .from("bills")
        .select(
          "bill_id, patient_id, total_amount, amount_paid, payment_status, issued_at, due_date, patients(first_name, last_name, display_id)",
        )
        .in("payment_status", ["unpaid", "partial"]),
    ]);

    if (billsResult.error) {
      console.error("Error fetching bills:", billsResult.error);
      return NextResponse.json(
        { error: "Failed to fetch bills" },
        { status: 500 },
      );
    }
    if (paymentsResult.error) {
      console.error("Error fetching payments:", paymentsResult.error);
      return NextResponse.json(
        { error: "Failed to fetch payments" },
        { status: 500 },
      );
    }
    if (arBillsResult.error) {
      console.error("Error fetching AR bills:", arBillsResult.error);
      return NextResponse.json(
        { error: "Failed to fetch AR aging data" },
        { status: 500 },
      );
    }

    const bills = billsResult.data ?? [];
    const payments = paymentsResult.data ?? [];
    const arBills = arBillsResult.data ?? [];

    // ── deposits ──────────────────────────────────────────────────────────────
    const expectedByDate = new Map<string, number>();
    for (const bill of bills) {
      if (!bill.issued_at) continue;
      const date = toDateStr(bill.issued_at);
      expectedByDate.set(date, (expectedByDate.get(date) ?? 0) + (bill.total_amount ?? 0));
    }

    const collectedByDate = new Map<string, number>();
    for (const payment of payments) {
      if (!payment.paid_at) continue;
      const date = toDateStr(payment.paid_at);
      collectedByDate.set(date, (collectedByDate.get(date) ?? 0) + (payment.amount ?? 0));
    }

    const allDates = new Set([...expectedByDate.keys(), ...collectedByDate.keys()]);
    const deposits: DepositRecord[] = Array.from(allDates)
      .sort()
      .map((date) => {
        const expected = expectedByDate.get(date) ?? 0;
        const collected = collectedByDate.get(date) ?? 0;
        return { date, expected, collected, discrepancy: collected - expected };
      });

    // ── collections ───────────────────────────────────────────────────────────
    const rangeDays = diffDays(from, to);
    const useDay = rangeDays <= 7;

    const collectionsByLabel = new Map<string, number>();
    for (const payment of payments) {
      if (!payment.paid_at) continue;
      const date = toDateStr(payment.paid_at);
      const label = useDay ? dayLabel(date) : monthLabel(date);
      collectionsByLabel.set(label, (collectionsByLabel.get(label) ?? 0) + (payment.amount ?? 0));
    }

    const collections: CollectionRecord[] = Array.from(collectionsByLabel.entries()).map(
      ([label, amount]) => ({ label, amount }),
    );

    // ── arAging ───────────────────────────────────────────────────────────────
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const arAging: ARAgingRecord[] = arBills.map((bill: any) => {
      const refDate = bill.issued_at ?? bill.due_date;
      const age = refDate
        ? Math.floor((today.getTime() - new Date(refDate).getTime()) / (1000 * 60 * 60 * 24))
        : 0;

      const patient = Array.isArray(bill.patients) ? bill.patients[0] : bill.patients;
      const firstName = patient?.first_name ?? "";
      const lastName = patient?.last_name ?? "";
      const patient_name = [firstName, lastName].filter(Boolean).join(" ") || "Unknown Patient";
      const patient_display_id = patient?.display_id ?? "PAT-???";

      const balance = (bill.total_amount ?? 0) - (bill.amount_paid ?? 0);

      return {
        patient_id: bill.patient_id,
        patient_name,
        patient_display_id,
        balance,
        bucket: ageBucket(age),
      };
    });

    // ── prodVsColl ────────────────────────────────────────────────────────────
    const productionByMonth = new Map<string, number>();
    for (const bill of bills) {
      if (!bill.issued_at) continue;
      const label = monthLabel(toDateStr(bill.issued_at));
      productionByMonth.set(label, (productionByMonth.get(label) ?? 0) + (bill.total_amount ?? 0));
    }

    const collectionByMonth = new Map<string, number>();
    for (const payment of payments) {
      if (!payment.paid_at) continue;
      const label = monthLabel(toDateStr(payment.paid_at));
      collectionByMonth.set(label, (collectionByMonth.get(label) ?? 0) + (payment.amount ?? 0));
    }

    const allMonths = new Set([...productionByMonth.keys(), ...collectionByMonth.keys()]);
    const prodVsColl: ProductionVsCollection[] = Array.from(allMonths).map((label) => {
      const production = productionByMonth.get(label) ?? 0;
      const collection = collectionByMonth.get(label) ?? 0;
      return { label, production, collection, writeOff: Math.max(production - collection, 0) };
    });

    return NextResponse.json({ deposits, collections, arAging, prodVsColl });
  } catch (error) {
    console.error("Error in /api/reports/financial:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
