import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import MobilePageShell from "../_components/MobilePageShell";
import MobileNavButton from "../_components/MobileNavButton";
import InvoicesClient, {
  PatientInvoiceView,
} from "./_components/InvoicesClient";

type BillRow = {
  bill_id: string;
  display_id: string | null;
  subtotal: number | null;
  discount: number | null;
  tax: number | null;
  total_amount: number | null;
  amount_paid: number | null;
  balance: number | null;
  payment_status: string | null;
  due_date: string | null;
  issued_at: string | null;
  notes: string | null;
  appointment_id: string | null;
  appointments:
    | {
        display_id: string | null;
        appointment_date: string | null;
        type: string | null;
      }
    | Array<{
        display_id: string | null;
        appointment_date: string | null;
        type: string | null;
      }>
    | null;
};

type PaymentRow = {
  bill_id: string;
  amount: number | null;
  payment_method: string | null;
  paid_at: string | null;
  reference_no: string | null;
};

const getSingleRelation = <T,>(
  relation: T | T[] | null | undefined,
): T | null => {
  if (!relation) return null;
  return Array.isArray(relation) ? (relation[0] ?? null) : relation;
};

export default async function PatientInvoicesPage() {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: patientData } = await supabase
    .from("patients")
    .select("patient_id")
    .eq("user_id", user.id)
    .single();

  if (!patientData) {
    redirect("/login");
  }

  const { data: bills, error: billsError } = await supabase
    .from("bills")
    .select(
      `
      bill_id,
      display_id,
      subtotal,
      discount,
      tax,
      total_amount,
      amount_paid,
      balance,
      payment_status,
      due_date,
      issued_at,
      notes,
      appointment_id,
      appointments (
        display_id,
        appointment_date,
        type
      )
    `,
    )
    .eq("patient_id", patientData.patient_id)
    .order("issued_at", { ascending: false, nullsFirst: false });

  const billRows = (bills as BillRow[] | null) ?? [];
  const billIds = billRows.map((bill) => bill.bill_id).filter(Boolean);

  let paymentsErrorMessage: string | null = null;
  let paymentsMap = new Map<string, PaymentRow[]>();

  if (billIds.length > 0) {
    const { data: payments, error: paymentsError } = await supabase
      .from("payments")
      .select("bill_id, amount, payment_method, paid_at, reference_no")
      .in("bill_id", billIds)
      .order("paid_at", { ascending: false, nullsFirst: false });

    if (paymentsError) {
      paymentsErrorMessage = paymentsError.message;
    } else {
      const paymentRows = (payments as PaymentRow[] | null) ?? [];
      paymentsMap = paymentRows.reduce((map, row) => {
        const list = map.get(row.bill_id) ?? [];
        list.push(row);
        map.set(row.bill_id, list);
        return map;
      }, new Map<string, PaymentRow[]>());
    }
  }

  const invoiceViews: PatientInvoiceView[] = billRows.map((bill) => {
    const appointment = getSingleRelation(bill.appointments);
    const payments = paymentsMap.get(bill.bill_id) ?? [];
    const latestPayment = payments[0] ?? null;

    const paidFromPayments = payments.reduce((sum, payment) => {
      if (typeof payment.amount !== "number") return sum;
      return sum + payment.amount;
    }, 0);

    return {
      id: bill.bill_id,
      displayId: bill.display_id,
      subtotal: bill.subtotal,
      discount: bill.discount,
      tax: bill.tax,
      totalAmount: bill.total_amount,
      amountPaid: bill.amount_paid,
      balance: bill.balance,
      paymentStatus: bill.payment_status,
      dueDate: bill.due_date,
      issuedAt: bill.issued_at,
      notes: bill.notes,
      appointmentDisplayId: appointment?.display_id ?? null,
      appointmentDate: appointment?.appointment_date ?? null,
      appointmentType: appointment?.type ?? null,
      paymentCount: payments.length,
      paidFromPayments,
      latestPayment: latestPayment
        ? {
            amount: latestPayment.amount,
            paymentMethod: latestPayment.payment_method,
            paidAt: latestPayment.paid_at,
            referenceNo: latestPayment.reference_no,
          }
        : null,
    };
  });

  return (
    <div className="max-w-full overflow-x-clip">
      <MobilePageShell
        id="patient-invoices-shell"
        className="relative min-h-screen max-w-full overflow-x-hidden bg-[linear-gradient(160deg,#fffdf3_0%,#f8fbfb_35%,#edf5f5_100%)] p-4 font-['Sora',_'Nunito_Sans',_sans-serif] sm:p-6 lg:p-8"
      >
        <div className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-[#ffcd08]/25 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 top-24 h-56 w-56 rounded-full bg-[#045458]/20 blur-3xl" />

        <div className="relative mx-auto w-full max-w-5xl min-w-0 space-y-6 overflow-x-hidden sm:space-y-8">
          <div>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#045458]/70">
              Patient Records
            </p>
            <h1 className="text-2xl font-black tracking-tight text-slate-800 sm:text-3xl">
              Acknowledgement Receipts
            </h1>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm md:text-base">
              Track your receipts, payment status, and billing history for
              dental visits.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <MobileNavButton
              href="/patient/records"
              targetId="patient-invoices-shell"
              direction="back"
              className="inline-flex rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-700 ring-1 ring-[#c8dbdd] transition hover:bg-slate-50"
            >
              Back to Records
            </MobileNavButton>
            <MobileNavButton
              href="/patient/appointment"
              targetId="patient-invoices-shell"
              className="inline-flex rounded-xl bg-gradient-to-r from-[#045458] to-[#0a6b70] px-4 py-2.5 text-xs font-bold text-white transition hover:shadow-md"
            >
              Open Appointments
            </MobileNavButton>
          </div>

          {billsError ? (
            <div className="rounded-2xl border-l-4 border-rose-400 bg-rose-50 p-4 shadow-sm sm:p-6">
              <h3 className="text-sm font-bold text-rose-900 sm:text-base">
                Failed to Load Invoices
              </h3>
              <p className="mt-1 text-xs text-rose-700 sm:text-sm">
                {billsError.message}
              </p>
            </div>
          ) : invoiceViews.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#c8dbdd] bg-white/60 p-8 text-center sm:p-12">
              <h3 className="text-sm font-bold text-slate-700 sm:text-base">
                No acknowledgement receipts yet
              </h3>
              <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                Acknowledgement receipts will appear here once billing is
                generated for your completed or confirmed visits.
              </p>
            </div>
          ) : (
            <InvoicesClient
              patientId={patientData.patient_id}
              initialRows={invoiceViews}
              initialPaymentsErrorMessage={paymentsErrorMessage}
            />
          )}
        </div>
      </MobilePageShell>
    </div>
  );
}
