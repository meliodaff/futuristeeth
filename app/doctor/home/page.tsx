import {
  FaCalendar,
  FaTooth,
  FaCheckCircle,
  FaTimesCircle,
} from "react-icons/fa";
import Link from "next/link";
import { IoMdPeople } from "react-icons/io";
import { FaChartLine, FaClock } from "react-icons/fa6";
import { getCurrentUser } from "@/app/actions/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import AppointmentsTable from "./_components/AppointmentsTable";
import NextAppointmentCard from "./_components/NextAppointmentCard";
import PendingNotes from "./_components/PendingNotes";
import OutstandingBills from "./_components/OutstandingBills";

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<{ scope?: string }>;
}) {
  const user = await getCurrentUser();
  const resolvedSearchParams = (await searchParams) ?? {};
  const scope = resolvedSearchParams.scope === "all" ? "all" : "mine";
  const supabase = await createServerSupabaseClient();
  const doctorRecord = Array.isArray(user?.doctors)
    ? user?.doctors?.[0]
    : user?.doctors;
  const doctorId = doctorRecord?.doctor_id ?? "";
  const canViewAllDoctors =
    user?.role === "doctor" || user?.role === "receptionist";

  // Use clinic timezone so "today" is stable regardless of server timezone.
  const clinicToday = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const appointmentsQuery = supabase
    .from("appointments")
    .select(
      "appointment_id, patient_id, display_id, appointment_date, appointment_time, duration_minutes, type, status, patients(first_name, last_name, date_of_birth, display_id), doctors(first_name, last_name)",
    )
    .eq("appointment_date", clinicToday)
    .order("appointment_time", { ascending: true });

  const pendingNotesQuery = supabase
    .from("appointments")
    .select("*, patients(first_name), doctor_notes(note_text)")
    .eq("status", "completed")
    .eq("appointment_date", clinicToday);

  // By default show only the current doctor's appointments; allow All when permitted.
  if (!canViewAllDoctors || scope === "mine") {
    appointmentsQuery.eq("doctor_id", doctorId);
    pendingNotesQuery.eq("doctor_id", doctorId);
  }

  // Fetch all data in parallel
  const [
    { data: appointments = [] },
    { data: pendingNotesList = [] },
    { data: outstandingBillsData = [] },
  ] = await Promise.all([
    appointmentsQuery,
    pendingNotesQuery,
    supabase
      .from("bills")
      .select(
        "bill_id, display_id, total_amount, amount_paid, payment_status, issued_at, appointments(patient_id, type, patients(first_name, last_name))",
      )
      .in("payment_status", ["unpaid", "partial"])
      .order("issued_at", { ascending: false })
      .limit(5),
  ]);

  console.log(appointments);
  // Filter for completed appointments without notes
  const appointmentsNeedingNotes = (pendingNotesList || [])
    .filter(
      (apt: any) =>
        !apt.doctor_notes ||
        apt.doctor_notes.length === 0 ||
        apt.doctor_notes.some((note: any) => !note.note_text),
    )
    .map((apt: any) => ({
      appointment_id: apt.appointment_id,
      patient_name: apt.patients?.first_name || "Unknown Patient",
      appointment_type: apt.type,
      appointment_time: apt.appointment_time,
    }));

  const billsList = (outstandingBillsData || []).map((bill: any) => ({
    bill_id: bill.bill_id,
    display_id: bill.display_id,
    patient_name:
      [
        bill.appointments?.patients?.first_name,
        bill.appointments?.patients?.last_name,
      ]
        .filter(Boolean)
        .join(" ") || "Unknown Patient",
    appointment_type: bill.appointments?.type || "Appointment",
    amount_due: bill.total_amount - (bill.amount_paid || 0),
    total_amount: bill.total_amount,
    amount_paid: bill.amount_paid || 0,
    payment_status: bill.payment_status,
    days_old: Math.floor(
      (new Date().getTime() - new Date(bill.issued_at).getTime()) /
        (1000 * 60 * 60 * 24),
    ),
  }));

  // Mock data for testing if no appointments found
  const appointmentsData =
    appointments && appointments.length > 0 ? appointments : [];

  // Calculate stats
  const totalAppointments = appointmentsData?.length || 0;
  const completedAppointments =
    appointmentsData?.filter((apt) => apt.status === "completed").length || 0;
  const remainingAppointments =
    appointmentsData?.filter(
      (apt) =>
        apt.status === "scheduled" ||
        apt.status === "re_scheduled" ||
        apt.status === "in-progress",
    ).length || 0;
  const cancelledAppointments =
    appointmentsData?.filter((apt) => apt.status === "cancelled").length || 0;

  const stats = [
    {
      label: "Total Appointments",
      value: totalAppointments,
      icon: FaCalendar,
      bgColor: "from-blue-50 to-blue-100",
      borderColor: "border-blue-200",
      textColor: "text-blue-900",
      iconColor: "text-blue-600",
    },
    {
      label: "Completed",
      value: completedAppointments,
      icon: FaCheckCircle,
      bgColor: "from-green-50 to-green-100",
      borderColor: "border-green-200",
      textColor: "text-green-900",
      iconColor: "text-green-600",
    },
    {
      label: "Remaining",
      value: remainingAppointments,
      icon: FaClock,
      bgColor: "from-amber-50 to-amber-100",
      borderColor: "border-amber-200",
      textColor: "text-amber-900",
      iconColor: "text-amber-600",
    },
    {
      label: "Cancelled",
      value: cancelledAppointments,
      icon: FaTimesCircle,
      bgColor: "from-red-50 to-red-100",
      borderColor: "border-red-200",
      textColor: "text-red-900",
      iconColor: "text-red-600",
    },
  ];

  // Find next appointment (scheduled, confirmed, or in-progress; earliest time)
  const nextAppointment = appointmentsData
    ?.filter(
      (apt) =>
        apt.status === "scheduled" ||
        apt.status === "re_scheduled" ||
        apt.status === "confirmed" ||
        apt.status === "in-progress",
    )
    .sort(
      (a, b) =>
        new Date(`${a.appointment_date}T${a.appointment_time}`).getTime() -
        new Date(`${b.appointment_date}T${b.appointment_time}`).getTime(),
    )[0];

  // Transform appointment data to match component expectations
  const transformedNextAppointment = nextAppointment
    ? {
        id: nextAppointment.appointment_id,
        display_id: nextAppointment.display_id,
        patient_name:
          [
            Array.isArray(nextAppointment.patients)
              ? nextAppointment.patients[0]?.first_name
              : (nextAppointment.patients as any)?.first_name,
            Array.isArray(nextAppointment.patients)
              ? nextAppointment.patients[0]?.last_name
              : (nextAppointment.patients as any)?.last_name,
          ]
            .filter(Boolean)
            .join(" ") || "Unknown Patient",
        patient_display_id: Array.isArray(nextAppointment.patients)
          ? nextAppointment.patients[0]?.display_id
          : (nextAppointment.patients as any)?.display_id,
        appointment_type: nextAppointment.type,
        appointment_date: nextAppointment.appointment_date,
        appointment_time: nextAppointment.appointment_time,
        duration_minutes: nextAppointment.duration_minutes || 30,
        time: new Date(
          `${nextAppointment.appointment_date}T${nextAppointment.appointment_time}`,
        ).toLocaleTimeString("en-PH", {
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        }),
        status: nextAppointment.status,
      }
    : null;

  return (
    <div className="space-y-4">
      {/* Pending Doctor Notes Alert */}
      {appointmentsNeedingNotes.length > 0 && (
        <PendingNotes appointments={appointmentsNeedingNotes} />
      )}

      {/* Today's Appointment Stats */}
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-emerald-900">
            Today's Appointments
          </h2>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-sm">
            <Link
              href="/doctor/home?scope=mine"
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                scope === "mine"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              Mine
            </Link>
            <Link
              href="/doctor/home?scope=all"
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                scope === "all"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-600 hover:bg-slate-50"
              } ${!canViewAllDoctors ? "pointer-events-none opacity-50" : ""}`}
              aria-disabled={!canViewAllDoctors}
              title={
                canViewAllDoctors
                  ? "Show appointments from all doctors"
                  : "Not allowed for this account"
              }
            >
              All Doctors
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className={`bg-linear-to-br ${stat.bgColor} border ${stat.borderColor} rounded-lg p-3`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <p
                      className={`text-xs font-medium ${stat.textColor} opacity-75`}
                    >
                      {stat.label}
                    </p>
                    <p className={`text-2xl font-bold ${stat.textColor} mt-1`}>
                      {stat.value}
                    </p>
                  </div>
                  <div className={`text-2xl ${stat.iconColor} opacity-20`}>
                    <Icon />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Table & Next Appointment - Side by Side */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch">
        {/* Full Appointments Table - Takes 2 columns */}
        <div className="lg:col-span-2">
          <AppointmentsTable appointments={appointmentsData} />
        </div>

        {/* Next Appointment Card - Takes 1 column */}
        <NextAppointmentCard
          appointment={transformedNextAppointment || undefined}
        />
      </div>

      {/* Outstanding Bills - Below Table */}
      <OutstandingBills bills={billsList} />
    </div>
  );
}
