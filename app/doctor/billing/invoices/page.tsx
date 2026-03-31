import Link from "next/link";
import { IoArrowBack } from "react-icons/io5";
import InvoiceTableClient from "./_components/InvoiceTableClient";
import BillingSummaryCards from "../_components/BillingSummaryCards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { BillRecord } from "../_components/billingUtils";

type BillItemBreakdownRow = {
  bill_id: string;
  item_id: string;
  display_id: string | null;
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
    amount_paid: number;
    balance: number;
  };
};

const INVOICES_CACHE_TTL_MS = 60_000;
const invoicesCache = new Map<
  string,
  {
    expiresAt: number;
    data: {
      invoices: BillRecord[];
      initialBreakdowns: Record<string, InitialInvoiceBreakdown>;
    };
  }
>();

export default async function InvoiceVaultPage() {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const cacheKey = `doctor-invoices|${user?.id || "anonymous"}`;
  const cachedInvoices = invoicesCache.get(cacheKey);

  let invoices: BillRecord[] = [];
  let initialBreakdowns: Record<string, InitialInvoiceBreakdown> = {};
  let errorMessage: string | null = null;

  if (cachedInvoices && cachedInvoices.expiresAt > Date.now()) {
    invoices = cachedInvoices.data.invoices;
    initialBreakdowns = cachedInvoices.data.initialBreakdowns;
  } else {
    const { data: bills = [], error } = await supabase
      .from("bills")
      .select("*, patients(first_name, last_name), appointments(type)")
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
            "bill_id,item_id,display_id,description,quantity,unit_price,total_price,treatments(treatment_name)",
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
        const amountPaid = payments.reduce(
          (sum, row) => sum + (Number(row.amount) || 0),
          0,
        );

        initialBreakdowns[billId] = {
          items,
          payments,
          summary: {
            subtotal,
            amount_paid: amountPaid,
            balance: Math.max(subtotal - amountPaid, 0),
          },
        };
      }
    }

    if (!error) {
      invoicesCache.set(cacheKey, {
        expiresAt: Date.now() + INVOICES_CACHE_TTL_MS,
        data: {
          invoices,
          initialBreakdowns,
        },
      });

      if (invoicesCache.size > 200) {
        for (const [key, value] of invoicesCache.entries()) {
          if (value.expiresAt <= Date.now()) {
            invoicesCache.delete(key);
          }
        }
      }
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
