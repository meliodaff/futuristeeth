import { BillingTotals, formatAmount } from "./billingUtils";

type BillingSummaryCardsProps = {
  totals: BillingTotals;
};

export default function BillingSummaryCards({
  totals,
}: BillingSummaryCardsProps) {
  return (
    <div id="payments-summary" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Total Billed
        </p>
        <p className="mt-1 text-xl font-semibold text-slate-900">
          {formatAmount(totals.billed)}
        </p>
      </div>
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Total Paid
        </p>
        <p className="mt-1 text-xl font-semibold text-slate-900">
          {formatAmount(totals.paid)}
        </p>
      </div>
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Outstanding
        </p>
        <p className="mt-1 text-xl font-semibold text-slate-900">
          {formatAmount(totals.outstanding)}
        </p>
      </div>
    </div>
  );
}
