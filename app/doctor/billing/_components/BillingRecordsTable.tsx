import {
  BillRecord,
  formatAmount,
  formatDate,
  prettifyEnumLabel,
  statusBadgeClass,
} from "./billingUtils";

type BillingRecordsTableProps = {
  bills: BillRecord[];
};

export default function BillingRecordsTable({
  bills,
}: BillingRecordsTableProps) {
  return (
    <div
      id="invoice-vault"
      className="rounded-lg border border-slate-200 bg-white overflow-hidden"
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-220">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                Bill ID
              </th>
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
            </tr>
          </thead>
          <tbody>
            {bills.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-8 text-center text-sm text-slate-600"
                >
                  No billing records found.
                </td>
              </tr>
            ) : (
              bills.map((row, index) => {
                const totalAmount =
                  typeof row.total_amount === "number" ? row.total_amount : 0;
                const amountPaid =
                  typeof row.amount_paid === "number" ? row.amount_paid : 0;
                const balance = Math.max(totalAmount - amountPaid, 0);

                return (
                  <tr
                    key={String(
                      row.display_id || row.bill_id || row.created_at || index,
                    )}
                    className="border-b border-slate-100 last:border-b-0"
                  >
                    <td className="px-4 py-3 text-sm text-slate-700 font-bold">
                      {row.display_id || "-"}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-800">
                      {formatDate(row.issued_at || row.created_at || "")}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-800">
                      {formatDate(row.due_date || "")}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${statusBadgeClass(row.payment_status || "")}`}
                      >
                        {prettifyEnumLabel(row.payment_status || "")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-800">
                      {formatAmount(totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-800">
                      {formatAmount(amountPaid)}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-800">
                      {formatAmount(balance)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
