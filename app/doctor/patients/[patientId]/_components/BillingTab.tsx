"use client";

type BillingItem = {
  billId: string;
  appointmentId: string;
  totalAmount: number;
  amountPaid: number;
  balance: number;
  paymentStatus: string;
  issuedDate: string;
  dueDate: string;
};

type BillingTabProps = {
  billing: BillingItem[];
};

const formatDate = (value: string) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
};

const formatAmount = (value: number) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  }).format(value || 0);

const statusBadgeClass = (status: string) => {
  const lowered = status.toLowerCase();

  if (lowered.includes("paid"))
    return "bg-green-50 text-green-700 border-green-200";
  if (lowered.includes("partial")) {
    return "bg-amber-50 text-amber-700 border-amber-200";
  }
  if (lowered.includes("unpaid"))
    return "bg-red-50 text-red-700 border-red-200";

  return "bg-slate-100 text-slate-700 border-slate-200";
};

export default function BillingTab({ billing }: BillingTabProps) {
  const totalBilled = billing.reduce((sum, item) => sum + item.totalAmount, 0);
  const totalPaid = billing.reduce((sum, item) => sum + item.amountPaid, 0);
  const totalBalance = billing.reduce((sum, item) => sum + item.balance, 0);

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-slate-900">Billing</h2>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Billed
          </p>
          <p className="mt-1 text-xl font-semibold text-slate-900">
            {formatAmount(totalBilled)}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Paid
          </p>
          <p className="mt-1 text-xl font-semibold text-slate-900">
            {formatAmount(totalPaid)}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Outstanding
          </p>
          <p className="mt-1 text-xl font-semibold text-slate-900">
            {formatAmount(totalBalance)}
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-220">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Issued Date
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Due Date
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Status
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Total Amount
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Amount Paid
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Balance
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Bill ID
                </th>
              </tr>
            </thead>
            <tbody>
              {billing.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-sm text-slate-600"
                  >
                    No billing records found for this patient.
                  </td>
                </tr>
              ) : (
                billing.map((item) => (
                  <tr
                    key={item.billId || item.appointmentId}
                    className="border-b border-slate-100 last:border-b-0"
                  >
                    <td className="px-4 py-3 text-sm text-slate-800">
                      {formatDate(item.issuedDate)}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-800">
                      {formatDate(item.dueDate)}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${statusBadgeClass(item.paymentStatus)}`}
                      >
                        {item.paymentStatus || "-"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-800">
                      {formatAmount(item.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-800">
                      {formatAmount(item.amountPaid)}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-800">
                      {formatAmount(item.balance)}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-700">
                      {item.billId || "-"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
