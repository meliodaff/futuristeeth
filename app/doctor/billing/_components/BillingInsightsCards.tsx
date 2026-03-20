import { BillRecord, formatAmount } from "./billingUtils";

type BillingInsightsCardsProps = {
  bills: BillRecord[];
};

export default function BillingInsightsCards({
  bills,
}: BillingInsightsCardsProps) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const metrics = bills.reduce(
    (acc, bill) => {
      const totalAmount =
        typeof bill.total_amount === "number" ? bill.total_amount : 0;
      const amountPaid =
        typeof bill.amount_paid === "number" ? bill.amount_paid : 0;
      const balance = Math.max(totalAmount - amountPaid, 0);
      const status = (bill.payment_status || "").toLowerCase().trim();

      acc.totalBilled += totalAmount;
      acc.totalPaid += amountPaid;
      acc.totalOutstanding += balance;

      if (balance > 0 && status !== "paid") {
        acc.unpaidCount += 1;
      }

      if (bill.due_date) {
        const dueDate = new Date(bill.due_date);
        dueDate.setHours(0, 0, 0, 0);

        if (!Number.isNaN(dueDate.getTime()) && dueDate < today && balance > 0) {
          acc.overdueCount += 1;
        }
      }

      return acc;
    },
    {
      totalBilled: 0,
      totalPaid: 0,
      totalOutstanding: 0,
      unpaidCount: 0,
      overdueCount: 0,
    },
  );

  const collectionRate =
    metrics.totalBilled > 0 ? (metrics.totalPaid / metrics.totalBilled) * 100 : 0;

  const cards = [
    {
      label: "Outstanding Balance",
      value: formatAmount(metrics.totalOutstanding),
      helper: "Still needs to be collected",
    },
    {
      label: "Open Invoices",
      value: metrics.unpaidCount.toString(),
      helper: "Bills with a remaining balance",
    },
    {
      label: "Overdue Bills",
      value: metrics.overdueCount.toString(),
      helper: "Past due and still unpaid",
    },
    {
      label: "Collection Rate",
      value: `${Math.round(collectionRate)}%`,
      helper: "Paid amount versus total billed",
    },
  ];

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          Billing Snapshot
        </h2>
        <p className="text-sm text-slate-600">
          A quick view of what needs attention today.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {card.label}
            </p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {card.value}
            </p>
            <p className="mt-1 text-sm text-slate-600">{card.helper}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
