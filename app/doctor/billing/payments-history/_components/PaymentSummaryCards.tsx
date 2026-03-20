type PaymentSummaryRecord = {
  amount: number | null;
  payment_method: string | null;
  paid_at: string | null;
};

type PaymentSummaryCardsProps = {
  payments: PaymentSummaryRecord[];
};

const formatAmount = (amount: number) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(amount);

const prettifyPaymentMethod = (method: string) =>
  method
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");

export default function PaymentSummaryCards({
  payments,
}: PaymentSummaryCardsProps) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const metrics = payments.reduce(
    (acc, payment) => {
      const amount =
        typeof payment.amount === "number" && !Number.isNaN(payment.amount)
          ? payment.amount
          : 0;

      acc.totalCollected += amount;
      acc.paymentCount += 1;

      if (payment.paid_at) {
        const paidDate = new Date(payment.paid_at);
        paidDate.setHours(0, 0, 0, 0);

        if (!Number.isNaN(paidDate.getTime()) && paidDate.getTime() === today.getTime()) {
          acc.todayCollected += amount;
          acc.todayCount += 1;
        }
      }

      const method = (payment.payment_method || "").trim().toLowerCase();
      if (method) {
        acc.methodCounts[method] = (acc.methodCounts[method] || 0) + 1;
      }

      return acc;
    },
    {
      totalCollected: 0,
      paymentCount: 0,
      todayCollected: 0,
      todayCount: 0,
      methodCounts: {} as Record<string, number>,
    },
  );

  const topMethodEntry = Object.entries(metrics.methodCounts).sort(
    (a, b) => b[1] - a[1],
  )[0];

  const cards = [
    {
      label: "Total Collected",
      value: formatAmount(metrics.totalCollected),
      helper: "All recorded payments",
    },
    {
      label: "Payments Logged",
      value: metrics.paymentCount.toString(),
      helper: "Transactions in history",
    },
    {
      label: "Collected Today",
      value: formatAmount(metrics.todayCollected),
      helper: `${metrics.todayCount} payment${metrics.todayCount === 1 ? "" : "s"} today`,
    },
    {
      label: "Top Payment Method",
      value: topMethodEntry ? prettifyPaymentMethod(topMethodEntry[0]) : "N/A",
      helper: topMethodEntry ? `${topMethodEntry[1]} transaction${topMethodEntry[1] === 1 ? "" : "s"}` : "No payment methods yet",
    },
  ];

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          Payment Snapshot
        </h2>
        <p className="text-sm text-slate-600">
          A quick view of collection activity and payment trends.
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
