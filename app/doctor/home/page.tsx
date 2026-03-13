import {
  FaCalendar,
  FaTooth,
  FaCheckCircle,
  FaTimesCircle,
  FaClock,
} from "react-icons/fa";
import { IoMdPeople } from "react-icons/io";
import { FaChartLine } from "react-icons/fa6";
import { getCurrentUser } from "@/app/actions/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import AppointmentsTable from "./_components/AppointmentsTable";
import NextAppointmentCard from "./_components/NextAppointmentCard";

export default async function HomePage() {
  const user = await getCurrentUser();
  const supabase = await createServerSupabaseClient();

  // Get today's date range
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  // Fetch today's appointments
  const { data: appointments = [] } = await supabase
    .from("appointments")
    .select("*, patients(patient_name)")
    .eq("doctor_id", user?.doctors?.id)
    .gte("appointment_date", today.toISOString())
    .lt("appointment_date", tomorrow.toISOString())
    .order("appointment_time", { ascending: true });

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
    <div className="space-y-6">
      {/* Today's Appointment Stats */}
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-emerald-900 mb-4">
          Today's Appointments
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className={`bg-gradient-to-br ${stat.bgColor} border ${stat.borderColor} rounded-lg p-4 sm:p-6`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <p
                      className={`text-xs sm:text-sm font-medium ${stat.textColor} opacity-75`}
                    >
                      {stat.label}
                    </p>
                    <p
                      className={`text-3xl sm:text-4xl font-bold ${stat.textColor} mt-2`}
                    >
                      {stat.value}
                    </p>
                  </div>
                  <div
                    className={`text-3xl sm:text-4xl ${stat.iconColor} opacity-20`}
                  >
                    <Icon />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Appointments Section - Table and Next Appointment Side by Side */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Appointments Table - Takes 2 columns */}
        <div className="lg:col-span-2">
          <AppointmentsTable appointments={appointmentsData} />
        </div>

        {/* Up Next Appointment Card - Takes 1 column */}
        {transformedNextAppointment && (
          <div>
            <NextAppointmentCard appointment={transformedNextAppointment} />
          </div>
        )}
      </div>
    </div>
  );
}
