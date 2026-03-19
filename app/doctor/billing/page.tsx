import { createServerSupabaseClient } from "@/lib/supabase/server";

type BillRecord = {
  display_id?: string | null;
  bill_id?: string | null;
  total_amount?: number | null;
  amount_paid?: number | null;
  payment_status?: string | null;
  issued_at?: string | null;
  due_date?: string | null;
  created_at?: string | null;
};

const formatAmount = (value: number) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  }).format(value || 0);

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

const prettifyEnumLabel = (value: string) => {
  if (!value) return "-";
  return value
    .replace(/[_-]+/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
};

const statusBadgeClass = (status: string) => {
  const lowered = status.toLowerCase();

  if (lowered.includes("paid")) {
    return "bg-green-50 text-green-700 border-green-200";
  }

  if (lowered.includes("partial")) {
    return "bg-amber-50 text-amber-700 border-amber-200";
  }

  if (lowered.includes("unpaid")) {
    return "bg-red-50 text-red-700 border-red-200";
  }

  return "bg-slate-100 text-slate-700 border-slate-200";
};

export default async function BillingPage() {
  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .from("bills")
    .select("*")
    .order("issued_at", { ascending: false })
    .limit(200);

  const bills = (data as BillRecord[] | null) ?? [];

  const totals = bills.reduce(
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
      <div>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900">
          Billing
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-1">
          Track invoice status, collections, and outstanding balances
        </p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
          Failed to load billing records: {error.message}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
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
                        row.display_id ||
                          row.bill_id ||
                          row.created_at ||
                          index,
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
    </div>
  );
}
