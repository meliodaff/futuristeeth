import { FaCalendar, FaUsers, FaFileInvoice, FaClock } from "react-icons/fa";
import { StatsData } from "./types";

interface StatsBarProps {
  stats: StatsData;
}

export default function StatsBar({ stats }: StatsBarProps) {
  const statItems = [
    {
      label: "Total Appointments",
      value: stats.totalAppointments,
      icon: FaCalendar,
      color: "bg-teal-100 text-teal-600",
      borderColor: "border-teal-200",
      valueColor: "text-teal-600",
    },
    {
      label: "Total Patients",
      value: stats.totalPatients,
      icon: FaUsers,
      color: "bg-green-100 text-green-600",
      borderColor: "border-green-200",
      valueColor: "text-green-600",
    },
    {
      label: "Outstanding Bills",
      value: `₱${(stats.outstandingBills || 0).toLocaleString()}`,
      icon: FaFileInvoice,
      color: "bg-red-100 text-red-600",
      borderColor: "border-red-200",
      valueColor: "text-red-600",
    },
    {
      label: "Pending Appointments",
      value: stats.pendingAppointments,
      icon: FaClock,
      color: "bg-amber-100 text-amber-600",
      borderColor: "border-amber-200",
      valueColor: "text-amber-600",
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {statItems.map((item, index) => {
        const Icon = item.icon;
        return (
          <div
            key={index}
            className={`rounded-lg border-2 ${item.borderColor} bg-white p-6 shadow-sm transition-all hover:shadow-md`}
          >
            <div className="flex items-center gap-4">
              <div className={`rounded-lg p-3 ${item.color}`}>
                <Icon className="text-xl" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-gray-600">{item.label}</p>
                <p className={`mt-1 text-2xl font-bold ${item.valueColor}`}>{item.value}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
