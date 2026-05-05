"use client";

import { useEffect, useMemo, useState } from "react";
import { BillRecord, formatAmount } from "./billingUtils";

type BillingInsightsCardsProps = {
  bills: BillRecord[];
};

export default function BillingInsightsCards({
  bills,
}: BillingInsightsCardsProps) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const resolvedMonths = useMemo(() => {
    const months = new Set<string>();

    bills.forEach((bill) => {
      if (!bill.issued_at) return;
      const issuedAt = new Date(bill.issued_at);
      if (Number.isNaN(issuedAt.getTime())) return;

      const monthValue = `${issuedAt.getFullYear()}-${String(
        issuedAt.getMonth() + 1,
      ).padStart(2, "0")}`;
      months.add(monthValue);
    });

    return Array.from(months).sort((a, b) => b.localeCompare(a));
  }, [bills]);

  const currentMonthValue = `${today.getFullYear()}-${String(
    today.getMonth() + 1,
  ).padStart(2, "0")}`;

  const [selectedMonth, setSelectedMonth] = useState(() => {
    if (resolvedMonths.includes(currentMonthValue)) {
      return currentMonthValue;
    }

    return resolvedMonths[0] || "";
  });

  useEffect(() => {
    if (resolvedMonths.length === 0) {
      setSelectedMonth("");
      return;
    }

    if (!selectedMonth || !resolvedMonths.includes(selectedMonth)) {
      setSelectedMonth(
        resolvedMonths.includes(currentMonthValue)
          ? currentMonthValue
          : resolvedMonths[0],
      );
    }
  }, [currentMonthValue, resolvedMonths, selectedMonth]);

  const filteredBills = useMemo(() => {
    if (!selectedMonth) return bills;

    return bills.filter((bill) => {
      if (!bill.issued_at) return false;
      const issuedAt = new Date(bill.issued_at);
      if (Number.isNaN(issuedAt.getTime())) return false;

      const monthValue = `${issuedAt.getFullYear()}-${String(
        issuedAt.getMonth() + 1,
      ).padStart(2, "0")}`;

      return monthValue === selectedMonth;
    });
  }, [bills, selectedMonth]);

  const metrics = filteredBills.reduce(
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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Billing Snapshot
          </h2>
          <p className="text-sm text-slate-600">
            A quick view of what needs attention this month.
          </p>
        </div>
        <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Month
          <select
            className="mt-1 block rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm"
            value={selectedMonth}
            onChange={(event) => setSelectedMonth(event.target.value)}
          >
            {resolvedMonths.length === 0 ? (
              <option value="">No data</option>
            ) : (
              resolvedMonths.map((month) => (
                <option key={month} value={month}>
                  {month}
                </option>
              ))
            )}
          </select>
        </label>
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
