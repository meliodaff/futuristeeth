import Link from "next/link";
import { IoArrowBack } from "react-icons/io5";
import InvoiceTableClient from "./_components/InvoiceTableClient";
import BillingSummaryCards from "../_components/BillingSummaryCards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { BillRecord } from "../_components/billingUtils";
import { unstable_noStore as noStore } from "next/cache";

type BillItemBreakdownRow = {
  bill_id: string;
  item_id: string;
  display_id: string | null;
  treatment_id: string | null;
  description: string | null;
  quantity: number | null;
  unit_price: number | null;
  total_price: number | null;
  treatments?:
    | { treatment_name: string | null }
    | { treatment_name: string | null }[]
    | null;
};

type PaymentBreakdownRow = {
  bill_id: string;
  payment_id: string;
  display_id: string | null;
  amount: number | null;
  payment_method: string | null;
  reference_no: string | null;
  paid_at: string | null;
  notes: string | null;
};

type InitialInvoiceBreakdown = {
  items: Array<{
    item_id: string;
    display_id?: string | null;
    treatment_id?: string | null;
    description?: string | null;
    quantity: number;
    unit_price: number;
    line_total: number;
    treatments?: { treatment_name: string | null } | null;
  }>;
  payments: Array<{
    payment_id: string;
    display_id?: string | null;
    amount?: number | null;
    payment_method?: string | null;
    reference_no?: string | null;
    paid_at?: string | null;
    notes?: string | null;
  }>;
  summary: {
    subtotal: number;
    discount: number;
    tax: number;
    total: number;
    amount_paid: number;
    balance: number;
  };
};

const CLINIC_TIME_ZONE = "Asia/Manila";

const getCurrentClinicMonthBounds = () => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CLINIC_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());

  const year = Number(parts.find((part) => part.type === "year")?.value || 0);
  const month = Number(parts.find((part) => part.type === "month")?.value || 0);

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

export default async function InvoiceVaultPage() {
  noStore();
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let invoices: BillRecord[] = [];
  let initialBreakdowns: Record<string, InitialInvoiceBreakdown> = {};
  let errorMessage: string | null = null;

  const { monthStartIso, nextMonthStartIso } = getCurrentClinicMonthBounds();

  const { data: bills = [], error } = await supabase
    .from("bills")
    .select("*, patients(first_name, last_name), appointments(type)")
    .gte("issued_at", monthStartIso)
    .lt("issued_at", nextMonthStartIso)
    .order("issued_at", { ascending: false })
    .limit(500);

  if (error) {
    errorMessage = error.message;
    console.error("Error fetching invoices:", error);
  }

  invoices = (bills as BillRecord[]) || [];
  const billIds = invoices
    .map((row) => String(row.bill_id || "").trim())
    .filter(Boolean);

  if (billIds.length > 0) {
    const [billItemsResult, paymentsResult] = await Promise.all([
      supabase
        .from("bill_items")
        .select(
          "bill_id,item_id,display_id,treatment_id,description,quantity,unit_price,total_price,treatments(treatment_name)",
        )
        .in("bill_id", billIds),
      supabase
        .from("payments")
        .select(
          "bill_id,payment_id,display_id,amount,payment_method,reference_no,paid_at,notes",
        )
        .in("bill_id", billIds),
    ]);

    const billItemsData =
      (billItemsResult.data as BillItemBreakdownRow[] | null) ?? [];
    const paymentsData =
      (paymentsResult.data as PaymentBreakdownRow[] | null) ?? [];

    for (const billId of billIds) {
      const items = billItemsData
        .filter((item) => String(item.bill_id) === billId)
        .map((item) => {
          const quantity = Number(item.quantity) || 0;
          const unitPrice = Number(item.unit_price) || 0;
          const lineTotal =
            Number(item.total_price) || Math.max(quantity, 1) * unitPrice;
          const treatmentName = Array.isArray(item.treatments)
            ? item.treatments[0]?.treatment_name || null
            : item.treatments?.treatment_name || null;

          return {
            item_id: item.item_id,
            display_id: item.display_id,
            treatment_id: item.treatment_id,
            description: item.description,
            quantity,
            unit_price: unitPrice,
            line_total: lineTotal,
            treatments: treatmentName
              ? { treatment_name: treatmentName }
              : null,
          };
        });

      const payments = paymentsData
        .filter((payment) => String(payment.bill_id) === billId)
        .map((payment) => ({
          payment_id: payment.payment_id,
          display_id: payment.display_id,
          amount: Number(payment.amount) || 0,
          payment_method: payment.payment_method,
          reference_no: payment.reference_no,
          paid_at: payment.paid_at,
          notes: payment.notes,
        }));

      const subtotal = items.reduce(
        (sum, row) => sum + (Number(row.line_total) || 0),
        0,
      );
      const persistedDiscount =
        Number(invoices.find((row) => row.bill_id === billId)?.discount) || 0;
      const persistedTotal =
        Number(invoices.find((row) => row.bill_id === billId)?.total_amount) ||
        0;
      const rawPersistedTax = Number(
        invoices.find((row) => row.bill_id === billId)?.tax,
      );
      const inferredTax = Math.max(
        persistedTotal - (subtotal - persistedDiscount),
        0,
      );
      const persistedTax = Number.isFinite(rawPersistedTax)
        ? Math.max(rawPersistedTax, 0)
        : inferredTax;
      const resolvedTotal =
        persistedTotal > 0
          ? persistedTotal
          : Math.max(subtotal - persistedDiscount + persistedTax, 0);
      const amountPaid = payments.reduce(
        (sum, row) => sum + (Number(row.amount) || 0),
        0,
      );

      initialBreakdowns[billId] = {
        items,
        payments,
        summary: {
          subtotal,
          discount: persistedDiscount,
          tax: persistedTax,
          total: resolvedTotal,
          amount_paid: amountPaid,
          balance: Math.max(resolvedTotal - amountPaid, 0),
        },
      };
    }
  }

  const totals = invoices.reduce(
    (acc, row) => {
      const totalAmount =
        typeof row.total_amount === "number" ? row.total_amount : 0;
      const amountPaid =
        typeof row.amount_paid === "number" ? row.amount_paid : 0;
      const balance = Math.max(totalAmount - amountPaid, 0);

      acc.billed += totalAmount;
      acc.paid += amountPaid;
      acc.outstanding += balance;

      return acc;
    },
    { billed: 0, paid: 0, outstanding: 0 },
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3 mb-2"></div>
          <Link
            href="/doctor/billing"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
          >
            <IoArrowBack className="text-base" />
            <span>Back to Billing & Payments</span>
          </Link>
        </div>
      </div>

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-black">
          Failed to load invoices: {errorMessage}
        </div>
      )}

      <BillingSummaryCards totals={totals} />

      {/* Invoice Table */}
      <InvoiceTableClient
        invoices={invoices}
        initialBreakdowns={initialBreakdowns}
      />
    </div>
  );
}
