import { BillingTotals, formatAmount } from "./billingUtils";

type BillingSummaryCardsProps = {
  totals: BillingTotals;
};

export default function BillingSummaryCards({ totals }: BillingSummaryCardsProps) {
  return (
    <div id="payments-summary" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {[
        { label: "Total Billed", value: formatAmount(totals.billed) },
        { label: "Total Paid", value: formatAmount(totals.paid) },
        { label: "Outstanding", value: formatAmount(totals.outstanding) },
      ].map((item) => (
        <div key={item.label} className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{item.label}</p>
          <p className="mt-1 text-xl font-semibold text-slate-900">{item.value}</p>
        </div>
      ))}
    </div>
  );
}