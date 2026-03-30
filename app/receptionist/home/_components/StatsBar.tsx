import { FaCalendar, FaUsers, FaFileInvoice, FaClock, FaCheckCircle, FaTimesCircle } from "react-icons/fa";
import { StatsData } from "./types";

interface StatsBarProps {
  stats: StatsData;
}

export default function StatsBar({ stats }: StatsBarProps) {
  const now = new Date();
  const monthName = now.toLocaleString("en-PH", { month: "long", year: "numeric" });

  const overallStats = [
    {
      label: "Total Appointments",
      value: stats.totalAppointments,
      icon: FaCalendar,
    },
    {
      label: "Total Patients",
      value: stats.totalPatients,
      icon: FaUsers,
    },
    {
      label: "Outstanding Bills",
      value: `₱${(stats.outstandingBills || 0).toLocaleString()}`,
      icon: FaFileInvoice,
    },
    {
      label: "Pending Appointments",
      value: stats.pendingAppointments,
      icon: FaClock,
    },
  ];

  const monthStats = [
    {
      label: "This Month Total",
      value: stats.thisMonthTotal,
      icon: FaCalendar,
      accent: "border-l-gray-900",
    },
    {
      label: "Confirmed",
      value: stats.thisMonthConfirmed,
      icon: FaCheckCircle,
      accent: "border-l-gray-700",
    },
    {
      label: "Pending",
      value: stats.thisMonthPending,
      icon: FaClock,
      accent: "border-l-gray-500",
    },
    {
      label: "Completed",
      value: stats.thisMonthCompleted,
      icon: FaCheckCircle,
      accent: "border-l-gray-400",
    },
    {
      label: "Cancelled",
      value: stats.thisMonthCancelled,
      icon: FaTimesCircle,
      accent: "border-l-gray-300",
    },
  ];

  return (
    <div className="space-y-4">
      {/* Overall Stats */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {overallStats.map((item, index) => {
          const Icon = item.icon;
          return (
            <div
              key={index}
              className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">
                  {item.label}
                </p>
                <p className="text-2xl font-bold text-gray-900 mt-1">
                  {item.value}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center">
                <Icon className="text-gray-500 text-lg" />
              </div>
            </div>
          );
        })}
      </div>

      {/* This Month Summary */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-gray-900">Appointments This Month</h2>
            <p className="text-xs text-gray-400 mt-0.5">{monthName}</p>
          </div>
          <span className="text-xs font-semibold bg-gray-900 text-white px-2.5 py-1 rounded-full">
            {stats.thisMonthTotal} total
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-gray-100">
          {[
            { label: "Confirmed", value: stats.thisMonthConfirmed, dot: "bg-gray-900" },
            { label: "Pending", value: stats.thisMonthPending, dot: "bg-gray-400" },
            { label: "Completed", value: stats.thisMonthCompleted, dot: "bg-gray-600" },
            { label: "Cancelled", value: stats.thisMonthCancelled, dot: "bg-gray-300" },
          ].map((item, i) => (
            <div key={i} className="px-5 py-4 flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${item.dot}`} />
                <span className="text-xs text-gray-400 font-medium">{item.label}</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">{item.value}</p>
              {stats.thisMonthTotal > 0 && (
                <p className="text-xs text-gray-400">
                  {Math.round((item.value / stats.thisMonthTotal) * 100)}%
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}