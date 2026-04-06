import { Suspense } from "react";
import { getCurrentUser } from "@/app/actions/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  Badge,
  BarRow,
  Card,
  CardHeader,
  EmptyState,
  StatCard,
} from "../report/_components/ui";

type AppointmentRow = {
  appointment_id: string;
  display_id: string | null;
  patient_id: string;
  appointment_date: string;
  appointment_time: string;
  type: string | null;
  status: string | null;
  reason: string | null;
};

type PatientRow = {
  patient_id: string;
  display_id: string | null;
  first_name: string;
  last_name: string;
  created_at: string | null;
};

type TreatmentRow = {
  treatment_id: string;
  display_id: string | null;
  appointment_id: string | null;
  patient_id: string;
  treatment_name: string | null;
  cost: number | null;
  performed_at: string | null;
};

type PrescriptionRow = {
  prescription_id: string;
  display_id: string | null;
  patient_id: string;
  medication_name: string | null;
  status: string | null;
  prescribed_at: string | null;
  completed_at: string | null;
};

type BillRow = {
  bill_id: string;
  display_id: string | null;
  patient_id: string | null;
  appointment_id: string | null;
  total_amount: number | null;
  amount_paid: number | null;
  balance: number | null;
  payment_status: string | null;
  issued_at: string | null;
  due_date: string | null;
};

type InventoryStockRow = {
  stock_id: string;
  item_id: string;
  location_id: string | null;
  quantity_available: number | null;
  quantity_on_hand: number | null;
  quantity_reserved: number | null;
};

type InventoryItemRow = {
  item_id: string;
  display_id: string | null;
  item_name: string;
  reorder_level: number | null;
  unit_of_measure: string | null;
};

type NotificationRow = {
  notification_id: string;
  display_id: string | null;
  type: string | null;
  title: string | null;
  message: string | null;
  is_read: boolean | null;
  created_at: string | null;
};

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatTime(value: string | null) {
  if (!value) return "—";
  return value;
}

function formatCurrency(value: number) {
  return `PHP ${value.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

type ChartDatum = {
  label: string;
  value: number;
  color: string;
};

function DonutChart({
  data,
  size = 170,
  stroke = 20,
}: {
  data: ChartDatum[];
  size?: number;
  stroke?: number;
}) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex items-center gap-5">
      <svg
        width={size}
        height={size}
        className="shrink-0"
        role="img"
        aria-label="Appointment status chart"
      >
        <g transform={`translate(${size / 2}, ${size / 2})`}>
          <circle
            r={radius}
            fill="none"
            stroke="#f3f4f6"
            strokeWidth={stroke}
          />
          {total > 0 &&
            data.map((item) => {
              const segment = (item.value / total) * circumference;
              const node = (
                <circle
                  key={item.label}
                  r={radius}
                  fill="none"
                  stroke={item.color}
                  strokeWidth={stroke}
                  strokeDasharray={`${segment} ${circumference - segment}`}
                  strokeDashoffset={-offset}
                  strokeLinecap="butt"
                  transform="rotate(-90)"
                />
              );
              offset += segment;
              return node;
            })}
        </g>
      </svg>

      <div className="space-y-2">
        {data.map((item) => {
          const pct = total === 0 ? 0 : Math.round((item.value / total) * 100);
          return (
            <div
              key={item.label}
              className="flex items-center gap-2 text-xs text-gray-600"
            >
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="w-20">{item.label}</span>
              <span className="font-semibold text-gray-800">{item.value}</span>
              <span className="text-gray-400">({pct}%)</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function LineChart({
  points,
  width = 480,
  height = 170,
}: {
  points: Array<{ label: string; value: number }>;
  width?: number;
  height?: number;
}) {
  const max = Math.max(...points.map((point) => point.value), 1);
  const min = Math.min(...points.map((point) => point.value), 0);
  const range = Math.max(max - min, 1);
  const left = 28;
  const right = width - 8;
  const top = 12;
  const bottom = height - 28;
  const innerWidth = Math.max(right - left, 1);
  const innerHeight = Math.max(bottom - top, 1);

  const coordinates = points.map((point, index) => {
    const x = left + (index / Math.max(points.length - 1, 1)) * innerWidth;
    const y = top + ((max - point.value) / range) * innerHeight;
    return { x, y, ...point };
  });

  const path = coordinates
    .map((coord, index) => `${index === 0 ? "M" : "L"} ${coord.x} ${coord.y}`)
    .join(" ");
  const area = `${path} L ${right} ${bottom} L ${left} ${bottom} Z`;

  return (
    <div className="w-full overflow-x-auto">
      <svg
        width={width}
        height={height}
        role="img"
        aria-label="Appointments trend chart"
      >
        <line x1={left} y1={bottom} x2={right} y2={bottom} stroke="#e5e7eb" />
        <line x1={left} y1={top} x2={left} y2={bottom} stroke="#e5e7eb" />

        <path d={area} fill="#dbeafe" opacity="0.7" />
        <path d={path} fill="none" stroke="#2563eb" strokeWidth="2.5" />

        {coordinates.map((coord) => (
          <circle
            key={`${coord.label}-${coord.value}`}
            cx={coord.x}
            cy={coord.y}
            r="3"
            fill="#1d4ed8"
          />
        ))}

        {coordinates.map((coord, index) =>
          index % 2 === 0 || index === coordinates.length - 1 ? (
            <text
              key={`x-${coord.label}`}
              x={coord.x}
              y={height - 8}
              textAnchor="middle"
              fontSize="10"
              fill="#6b7280"
            >
              {coord.label}
            </text>
          ) : null,
        )}
      </svg>
    </div>
  );
}

function groupCounts(values: Array<string | null | undefined>) {
  return values.reduce<Record<string, number>>((accumulator, value) => {
    const key = (value ?? "unknown").toLowerCase();
    accumulator[key] = (accumulator[key] ?? 0) + 1;
    return accumulator;
  }, {});
}

function sumAmount(
  rows: Array<{
    amount_paid?: number | null;
    balance?: number | null;
    total_amount?: number | null;
  }>,
) {
  return rows.reduce(
    (accumulator, row) => ({
      collected: accumulator.collected + (row.amount_paid ?? 0),
      outstanding:
        accumulator.outstanding +
        (row.balance ??
          Math.max((row.total_amount ?? 0) - (row.amount_paid ?? 0), 0)),
      billed: accumulator.billed + (row.total_amount ?? 0),
    }),
    { collected: 0, outstanding: 0, billed: 0 },
  );
}

async function loadReportData(doctorId: string, userId: string) {
  const supabase = await createServerSupabaseClient();
  const today = new Date();
  const todayLabel = today.toLocaleDateString("en-CA");
  const monthStart = new Date(
    today.getFullYear(),
    today.getMonth(),
    1,
  ).toLocaleDateString("en-CA");
  const nextWeek = new Date(today);
  nextWeek.setDate(today.getDate() + 7);
  const nextWeekLabel = nextWeek.toLocaleDateString("en-CA");

  const [
    appointmentsResult,
    patientsResult,
    treatmentsResult,
    prescriptionsResult,
    billsResult,
    stockResult,
    itemsResult,
    notificationsResult,
  ] = await Promise.all([
    supabase
      .from("appointments")
      .select(
        "appointment_id, display_id, patient_id, appointment_date, appointment_time, type, status, reason",
      )
      .eq("doctor_id", doctorId)
      .gte("appointment_date", monthStart)
      .order("appointment_date", { ascending: true })
      .order("appointment_time", { ascending: true }),
    supabase
      .from("patients")
      .select("patient_id, display_id, first_name, last_name, created_at")
      .eq("assigned_doctor_id", doctorId)
      .order("created_at", { ascending: false }),
    supabase
      .from("treatments")
      .select(
        "treatment_id, display_id, appointment_id, patient_id, treatment_name, cost, performed_at",
      )
      .eq("doctor_id", doctorId)
      .gte("performed_at", monthStart)
      .order("performed_at", { ascending: false }),
    supabase
      .from("prescriptions")
      .select(
        "prescription_id, display_id, patient_id, medication_name, status, prescribed_at, completed_at",
      )
      .eq("doctor_id", doctorId)
      .gte("prescribed_at", monthStart)
      .order("prescribed_at", { ascending: false }),
    supabase
      .from("bills")
      .select(
        "bill_id, display_id, patient_id, appointment_id, total_amount, amount_paid, balance, payment_status, issued_at, due_date",
      )
      .order("issued_at", { ascending: false }),
    supabase
      .from("inventory_stock")
      .select(
        "stock_id, item_id, location_id, quantity_available, quantity_on_hand, quantity_reserved",
      )
      .order("quantity_available", { ascending: true }),
    supabase
      .from("inventory_items")
      .select("item_id, display_id, item_name, reorder_level, unit_of_measure")
      .eq("is_active", true)
      .order("item_name", { ascending: true }),
    supabase
      .from("notifications")
      .select(
        "notification_id, display_id, type, title, message, is_read, created_at",
      )
      .eq("user_id", userId)
      .eq("is_read", false)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  if (appointmentsResult.error)
    throw new Error(appointmentsResult.error.message);
  if (patientsResult.error) throw new Error(patientsResult.error.message);
  if (treatmentsResult.error) throw new Error(treatmentsResult.error.message);
  if (prescriptionsResult.error)
    throw new Error(prescriptionsResult.error.message);
  if (billsResult.error) throw new Error(billsResult.error.message);
  if (stockResult.error) throw new Error(stockResult.error.message);
  if (itemsResult.error) throw new Error(itemsResult.error.message);
  if (notificationsResult.error)
    throw new Error(notificationsResult.error.message);

  const appointments = (appointmentsResult.data ?? []) as AppointmentRow[];
  const patients = (patientsResult.data ?? []) as PatientRow[];
  const treatments = (treatmentsResult.data ?? []) as TreatmentRow[];
  const prescriptions = (prescriptionsResult.data ?? []) as PrescriptionRow[];
  const bills = (billsResult.data ?? []) as BillRow[];
  const stock = (stockResult.data ?? []) as InventoryStockRow[];
  const items = (itemsResult.data ?? []) as InventoryItemRow[];
  const notifications = (notificationsResult.data ?? []) as NotificationRow[];

  const appointmentStatusCounts = groupCounts(
    appointments.map((appointment) => appointment.status),
  );
  const completedAppointments = appointments.filter(
    (appointment) => appointment.status === "completed",
  );
  const upcomingAppointments = appointments.filter((appointment) => {
    const isUpcomingDate =
      appointment.appointment_date >= todayLabel &&
      appointment.appointment_date <= nextWeekLabel;
    const isActiveStatus = ["pending", "confirmed", "in_progress"].includes(
      (appointment.status ?? "").toLowerCase(),
    );
    return isUpcomingDate && isActiveStatus;
  });

  const patientCount = patients.length;
  const newPatientsThisMonth = patients.filter(
    (patient) => (patient.created_at ?? "").slice(0, 10) >= monthStart,
  ).length;

  const treatmentCounts = groupCounts(
    treatments.map((treatment) => treatment.treatment_name),
  );
  const topTreatments = Object.entries(treatmentCounts)
    .sort(([, left], [, right]) => right - left)
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }));

  const doctorBills = bills.filter((bill) => {
    const inPatientList = bill.patient_id
      ? patients.some((patient) => patient.patient_id === bill.patient_id)
      : false;
    const inAppointmentList = bill.appointment_id
      ? appointments.some(
          (appointment) => appointment.appointment_id === bill.appointment_id,
        )
      : false;
    return inPatientList || inAppointmentList;
  });

  const billTotals = sumAmount(doctorBills);
  const overdueBills = doctorBills.filter((bill) => {
    if ((bill.balance ?? 0) <= 0 || !bill.due_date) return false;
    return bill.due_date < todayLabel;
  });

  const activePrescriptions = prescriptions.filter(
    (prescription) => (prescription.status ?? "").toLowerCase() === "active",
  );
  const lowStockItems = stock
    .map((stockRow) => {
      const item = items.find(
        (inventoryItem) => inventoryItem.item_id === stockRow.item_id,
      );
      if (!item) return null;

      const available = stockRow.quantity_available ?? 0;
      const reorderLevel = item.reorder_level ?? 0;

      return {
        item,
        available,
        reorderLevel,
        unit: item.unit_of_measure ?? "pcs",
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    .filter((entry) => entry.available <= entry.reorderLevel)
    .slice(0, 5);

  const appointmentStatusChart: ChartDatum[] = [
    {
      label: "Pending",
      value: appointmentStatusCounts.pending ?? 0,
      color: "#f59e0b",
    },
    {
      label: "Confirmed",
      value: appointmentStatusCounts.confirmed ?? 0,
      color: "#16a34a",
    },
    {
      label: "Completed",
      value: appointmentStatusCounts.completed ?? 0,
      color: "#2563eb",
    },
    {
      label: "No-show",
      value:
        appointmentStatusCounts["no_show"] ??
        appointmentStatusCounts["no-show"] ??
        0,
      color: "#ef4444",
    },
  ];

  const trendWindowStart = new Date(today);
  trendWindowStart.setDate(today.getDate() - 13);

  const appointmentTrend = Array.from({ length: 14 }).map((_, index) => {
    const d = new Date(trendWindowStart);
    d.setDate(trendWindowStart.getDate() + index);
    const key = d.toLocaleDateString("en-CA");
    const label = d.toLocaleDateString("en-PH", {
      month: "short",
      day: "numeric",
    });
    const value = appointments.filter(
      (apt) => apt.appointment_date === key,
    ).length;
    return { label, value };
  });

  return {
    appointments,
    patients,
    treatments,
    prescriptions,
    bills: doctorBills,
    billTotals,
    completedAppointments,
    upcomingAppointments,
    appointmentStatusCounts,
    patientCount,
    newPatientsThisMonth,
    topTreatments,
    activePrescriptions,
    lowStockItems,
    notifications,
    overdueBills,
    appointmentStatusChart,
    appointmentTrend,
  };
}

async function Report1Content() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        You must be logged in to view this dashboard.
      </div>
    );
  }

  if (user.role !== "doctor") {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
        This report1 dashboard is currently scoped for doctors. Open the doctor
        account to view it.
      </div>
    );
  }

  const doctorId = user.doctors?.doctor_id;

  if (!doctorId) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        Doctor profile not found for the current user.
      </div>
    );
  }

  const data = await loadReportData(doctorId, user.id);
  const activeNotifications = data.notifications.length;

  const maxTreatmentCount = Math.max(
    ...data.topTreatments.map((entry) => entry.count),
    1,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gray-400">
            Report1
          </p>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">
            Doctor Analytics Snapshot
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Schema-backed overview of clinical flow, collections, and
            operational risk.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge label="Doctor" variant="blue" />
          <Badge
            label={`${activeNotifications} unread alerts`}
            variant={activeNotifications > 0 ? "amber" : "gray"}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Appointments This Month"
          value={data.appointments.length}
          sub="All doctor-linked visits"
        />
        <StatCard
          label="Completed Visits"
          value={data.completedAppointments.length}
          sub="Completed status count"
        />
        <StatCard
          label="Outstanding Balance"
          value={formatCurrency(data.billTotals.outstanding)}
          sub="Current A/R for this doctor"
        />
        <StatCard
          label="Low Stock Items"
          value={data.lowStockItems.length}
          sub="Reorder attention required"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader
            icon={
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            }
            title="Scheduling"
            subtitle="Appointments by status and upcoming patients"
          />
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                {
                  label: "Pending",
                  value: data.appointmentStatusCounts.pending ?? 0,
                },
                {
                  label: "Confirmed",
                  value: data.appointmentStatusCounts.confirmed ?? 0,
                },
                {
                  label: "Completed",
                  value: data.appointmentStatusCounts.completed ?? 0,
                },
                {
                  label: "No-show",
                  value:
                    data.appointmentStatusCounts["no_show"] ??
                    data.appointmentStatusCounts["no-show"] ??
                    0,
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-gray-200 bg-gray-50 p-3"
                >
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
                    {item.label}
                  </p>
                  <p className="mt-1 text-xl font-semibold text-gray-900">
                    {item.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-gray-100 bg-white p-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                Status Distribution
              </p>
              <DonutChart data={data.appointmentStatusChart} />
            </div>

            <div className="space-y-2">
              {data.upcomingAppointments.length > 0 ? (
                data.upcomingAppointments.slice(0, 6).map((appointment) => (
                  <div
                    key={appointment.appointment_id}
                    className="flex items-center justify-between rounded-xl border border-gray-100 bg-white px-3 py-2"
                  >
                    <div>
                      <p className="text-sm font-medium text-gray-800">
                        {appointment.display_id ?? appointment.appointment_id}
                      </p>
                      <p className="text-xs text-gray-400">
                        {formatDate(appointment.appointment_date)} ·{" "}
                        {formatTime(appointment.appointment_time)} ·{" "}
                        {appointment.type ?? "appointment"}
                      </p>
                    </div>
                    <Badge
                      label={appointment.status ?? "unknown"}
                      variant={
                        (appointment.status ?? "").toLowerCase() === "confirmed"
                          ? "green"
                          : "gray"
                      }
                    />
                  </div>
                ))
              ) : (
                <EmptyState message="No upcoming appointments in the next 7 days" />
              )}
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            icon={
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            }
            title="Billing"
            subtitle="Collections, overdue balances, and payment exposure"
          />
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <StatCard
                label="Billed"
                value={formatCurrency(data.billTotals.billed)}
              />
              <StatCard
                label="Collected"
                value={formatCurrency(data.billTotals.collected)}
              />
              <StatCard label="Overdue" value={data.overdueBills.length} />
            </div>
            <div className="space-y-2.5">
              {data.bills.slice(0, 5).map((bill) => {
                const balance =
                  bill.balance ??
                  Math.max(
                    (bill.total_amount ?? 0) - (bill.amount_paid ?? 0),
                    0,
                  );
                return (
                  <div
                    key={bill.bill_id}
                    className="flex items-center justify-between rounded-xl border border-gray-100 bg-white px-3 py-2"
                  >
                    <div>
                      <p className="text-sm font-medium text-gray-800">
                        {bill.display_id ?? bill.bill_id}
                      </p>
                      <p className="text-xs text-gray-400">
                        Issued {formatDate(bill.issued_at)} · Due{" "}
                        {formatDate(bill.due_date)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-gray-900">
                        {formatCurrency(balance)}
                      </p>
                      <p className="text-xs text-gray-400 capitalize">
                        {bill.payment_status ?? "unknown"}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader
            icon={
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z"
                />
              </svg>
            }
            title="Clinical Production"
            subtitle="Procedures performed and active prescriptions"
          />
          <div className="p-5 space-y-5">
            <div className="space-y-2.5">
              {data.topTreatments.length > 0 ? (
                data.topTreatments.map((treatment, index) => (
                  <BarRow
                    key={treatment.name}
                    label={`${index + 1}. ${treatment.name}`}
                    value={treatment.count}
                    max={maxTreatmentCount}
                  />
                ))
              ) : (
                <EmptyState message="No treatment data for this month" />
              )}
            </div>

            <div className="rounded-xl border border-gray-100 bg-white p-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                Appointments Trend (14 days)
              </p>
              <LineChart points={data.appointmentTrend} />
            </div>

            <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Prescriptions
              </p>
              <div className="mt-3 grid grid-cols-3 gap-3 text-sm">
                <div>
                  <p className="text-xs text-gray-400">Active</p>
                  <p className="font-semibold text-gray-900">
                    {data.activePrescriptions.length}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-400">Completed</p>
                  <p className="font-semibold text-gray-900">
                    {
                      data.prescriptions.filter(
                        (prescription) =>
                          (prescription.status ?? "").toLowerCase() ===
                          "completed",
                      ).length
                    }
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-400">Cancelled</p>
                  <p className="font-semibold text-gray-900">
                    {
                      data.prescriptions.filter(
                        (prescription) =>
                          (prescription.status ?? "").toLowerCase() ===
                          "cancelled",
                      ).length
                    }
                  </p>
                </div>
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            icon={
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 6h16M4 10h16M4 14h16M4 18h16"
                />
              </svg>
            }
            title="Inventory Risk and Alerts"
            subtitle="Items that need reorder attention"
          />
          <div className="p-5 space-y-4">
            {data.lowStockItems.length > 0 ? (
              <div className="space-y-2.5">
                {data.lowStockItems.map((entry) => (
                  <div
                    key={entry.item.item_id}
                    className="rounded-xl border border-gray-100 bg-white px-3 py-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-gray-800">
                          {entry.item.display_id ?? entry.item.item_name}
                        </p>
                        <p className="text-xs text-gray-400">
                          {entry.item.item_name}
                        </p>
                      </div>
                      <Badge label="Low" variant="red" />
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-3 text-xs text-gray-500">
                      <div>
                        <p className="uppercase tracking-wide text-gray-400">
                          Available
                        </p>
                        <p className="mt-1 font-semibold text-gray-900">
                          {entry.available} {entry.unit}
                        </p>
                      </div>
                      <div>
                        <p className="uppercase tracking-wide text-gray-400">
                          Reorder
                        </p>
                        <p className="mt-1 font-semibold text-gray-900">
                          {entry.reorderLevel} {entry.unit}
                        </p>
                      </div>
                      <div>
                        <p className="uppercase tracking-wide text-gray-400">
                          Stock gap
                        </p>
                        <p className="mt-1 font-semibold text-gray-900">
                          {Math.max(entry.reorderLevel - entry.available, 0)}{" "}
                          {entry.unit}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState message="No low-stock items found" />
            )}

            <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                Operational notes
              </p>
              <ul className="mt-3 space-y-2 text-sm text-blue-900">
                <li>New patients this month: {data.newPatientsThisMonth}</li>
                <li>Unread notifications: {activeNotifications}</li>
                <li>Patients under care: {data.patientCount}</li>
              </ul>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function Report1Page() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500">
          Loading report1 dashboard...
        </div>
      }
    >
      <Report1Content />
    </Suspense>
  );
}
