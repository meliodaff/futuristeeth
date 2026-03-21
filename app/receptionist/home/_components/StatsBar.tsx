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
      bgColor: "from-teal-50 to-teal-100",
      borderColor: "border-teal-200",
      textColor: "text-teal-900",
      iconColor: "text-teal-600",
    },
    {
      label: "Total Patients",
      value: stats.totalPatients,
      icon: FaUsers,
      bgColor: "from-green-50 to-green-100",
      borderColor: "border-green-200",
      textColor: "text-green-900",
      iconColor: "text-green-600",
    },
    {
      label: "Outstanding Bills",
      value: `₱${(stats.outstandingBills || 0).toLocaleString()}`,
      icon: FaFileInvoice,
      bgColor: "from-red-50 to-red-100",
      borderColor: "border-red-200",
      textColor: "text-red-900",
      iconColor: "text-red-600",
    },
    {
      label: "Pending Appointments",
      value: stats.pendingAppointments,
      icon: FaClock,
      bgColor: "from-amber-50 to-amber-100",
      borderColor: "border-amber-200",
      textColor: "text-amber-900",
      iconColor: "text-amber-600",
    },
  ];

  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
      {statItems.map((item, index) => {
        const Icon = item.icon;
        return (
          <div
            key={index}
            className={`bg-linear-to-br ${item.bgColor} border ${item.borderColor} rounded-lg p-3`}
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <p className={`text-xs font-medium ${item.textColor} opacity-75`}>
                  {item.label}
                </p>
                <p className={`text-2xl font-bold ${item.textColor} mt-1`}>
                  {item.value}
                </p>
              </div>
              <div className={`text-2xl ${item.iconColor} opacity-20`}>
                <Icon />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}