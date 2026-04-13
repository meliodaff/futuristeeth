export type BillRecord = {
  display_id?: string | null;
  bill_id?: string | null;
  patient_id?: string | null;
  appointment_id?: string | null;
  customer_type?: string | null;
  walkin_name?: string | null;
  walkin_phone?: string | null;
  patient_name?: string | null;
  total_amount?: number | null;
  subtotal?: number | null;
  discount?: number | null;
  tax?: number | null;
  amount_paid?: number | null;
  balance?: number | null;
  payment_status?: string | null;
  issued_at?: string | null;
  due_date?: string | null;
  created_at?: string | null;
  appointment_type?: string | null;
  patients?: {
    first_name: string;
    last_name: string;
  } | null;
  appointments?: {
    type: string;
  } | null;
};

export type BillingTotals = {
  billed: number;
  paid: number;
  outstanding: number;
};

export const formatAmount = (value: number) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  }).format(value || 0);

export const formatDate = (value: string) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
};

export const prettifyEnumLabel = (value: string) => {
  if (!value) return "-";
  return value
    .replace(/[_-]+/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
};

export const statusBadgeClass = (status: string) => {
  const lowered = status.toLowerCase().trim();

  if (lowered.includes("paid") && !lowered.includes("unpaid")) {
    return "bg-green-50 text-green-700 border-green-200";
  }

  if (lowered.includes("partial")) {
    return "bg-amber-50 text-amber-700 border-amber-200";
  }

  if (lowered.includes("unpaid")) {
    return "bg-red-50 text-red-700 border-red-200";
  }

  if (lowered.includes("waived")) {
    return "bg-blue-50 text-blue-700 border-blue-200";
  }

  if (lowered.includes("refunded")) {
    return "bg-purple-50 text-purple-700 border-purple-200";
  }

  return "bg-slate-100 text-slate-700 border-slate-200";
};
