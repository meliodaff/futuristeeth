import {
  FaCalendar,
  FaTooth,
  FaCheckCircle,
  FaTimesCircle,
} from "react-icons/fa";
import { IoMdPeople } from "react-icons/io";
import { FaChartLine, FaClock } from "react-icons/fa6";
import { getCurrentUser } from "@/app/actions/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import AppointmentsTable from "./_components/AppointmentsTable";
import NextAppointmentCard from "./_components/NextAppointmentCard";
import PendingNotes from "./_components/PendingNotes";
import OutstandingBills from "./_components/OutstandingBills";

export default async function HomePage() {
  const user = await getCurrentUser();
  const supabase = await createServerSupabaseClient();

  // Get today's date range
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const toDateStr = (d: Date) => d.toLocaleDateString("en-CA"); // gives YYYY-MM-DD

  // Fetch today's appointments
  const { data: appointments = [] } = await supabase
    .from("appointments")
    .select("*, patients(patient_name)")
    .eq("doctor_id", user?.doctors?.doctor_id)
    .gte("appointment_date", toDateStr(today))
    .lt("appointment_date", toDateStr(tomorrow))
    .order("appointment_time", { ascending: true });

  // Fetch pending doctor notes (completed appointments today without notes)
  const { data: pendingNotesList = [] } = await supabase
    .from("appointments")
    .select("*, patients(first_name), doctor_notes(note_text)")
    .eq("doctor_id", user?.doctors?.doctor_id)
    .eq("status", "completed")
    .gte("appointment_date", toDateStr(today))
    .lt("appointment_date", toDateStr(tomorrow));

  console.log(pendingNotesList);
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

  console.log(appointmentsNeedingNotes);

  // Fetch outstanding bills
  const { data: outstandingBillsData = [] } = await supabase
    .from("bills")
    .select("*, appointments(patients(patient_name), appointment_type)")
    .in("payment_status", ["unpaid", "partial"])
    .order("created_at", { ascending: false })
    .limit(5);

  const billsList = (outstandingBillsData || []).map((bill: any) => ({
    bill_id: bill.id,
    patient_name:
      bill.appointments?.patients?.patient_name || "Unknown Patient",
    appointment_type: bill.appointments?.appointment_type || "Appointment",
    amount_due: bill.total_amount - (bill.amount_paid || 0),
    total_amount: bill.total_amount,
    amount_paid: bill.amount_paid || 0,
    payment_status: bill.payment_status,
    days_old: Math.floor(
      (new Date().getTime() - new Date(bill.created_at).getTime()) /
        (1000 * 60 * 60 * 24),
    ),
  }));

  // Mock data for testing if no appointments found
  const appointmentsData =
    appointments && appointments.length > 0
      ? appointments
      : [
          {
            id: "mock-1",
            patient_id: "patient-1",
            doctor_id: user?.doctors?.id,
            appointment_date: today.toISOString().split("T")[0],
            appointment_time: "09:00",
            appointment_type: "Regular Checkup",
            status: "scheduled",
            patients: { patient_name: "John Doe" },
          },
          {
            id: "mock-2",
            patient_id: "patient-2",
            doctor_id: user?.doctors?.id,
            appointment_date: today.toISOString().split("T")[0],
            appointment_time: "10:30",
            appointment_type: "Cleaning",
            status: "confirmed",
            patients: { patient_name: "Jane Smith" },
          },
        ];

  // Calculate stats
  const totalAppointments = appointmentsData?.length || 0;
  const completedAppointments =
    appointmentsData?.filter((apt) => apt.status === "completed").length || 0;
  const remainingAppointments =
    appointmentsData?.filter(
      (apt) => apt.status === "scheduled" || apt.status === "in-progress",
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

  // Find next appointment (scheduled or in-progress, earliest time)
  const nextAppointment = appointmentsData
    ?.filter(
      (apt) => apt.status === "scheduled" || apt.status === "in-progress",
    )
    .sort(
      (a, b) =>
        new Date(`${a.appointment_date}T${a.appointment_time}`).getTime() -
        new Date(`${b.appointment_date}T${b.appointment_time}`).getTime(),
    )[0];

  // Transform appointment data to match component expectations
  const transformedNextAppointment = nextAppointment
    ? {
        id: nextAppointment.id,
        patient_name:
          nextAppointment.patients?.patient_name || "Unknown Patient",
        appointment_type: nextAppointment.appointment_type,
        time: new Date(
          `${nextAppointment.appointment_date}T${nextAppointment.appointment_time}`,
        ).toLocaleTimeString("en-US", {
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
        <h2 className="text-lg font-bold text-emerald-900 mb-3">
          Today's Appointments
        </h2>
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
        {transformedNextAppointment && (
          <NextAppointmentCard appointment={transformedNextAppointment} />
        )}
      </div>

      {/* Outstanding Bills - Below Table */}
      <OutstandingBills bills={billsList} />
    </div>
  );
}
