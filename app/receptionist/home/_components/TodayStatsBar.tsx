import {
  FaCalendarAlt,
  FaClock,
  FaCheckCircle,
  FaExclamationCircle,
} from "react-icons/fa";
import type { TodayStats } from "./types";

type StatCardProps = {
  label: string;
  value: number;
  icon: React.ReactNode;
  accent: string;
  iconBg: string;
  valueColor: string;
};

function StatCard({ label, value, icon, accent, iconBg, valueColor }: StatCardProps) {
  return (
    <div className={`bg-white rounded-xl border ${accent} shadow-sm p-5 flex items-center gap-4`}>
      <div className={`w-11 h-11 rounded-xl ${iconBg} flex items-center justify-center shrink-0 text-lg`}>
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-gray-500 uppercase tracking-wide truncate">{label}</p>
        <p className={`text-3xl font-bold mt-0.5 ${valueColor} leading-none`}>{value}</p>
      </div>
    </div>
  );
}

type Props = {
  stats: TodayStats;
};

export default function TodayStatsBar({ stats }: Props) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <StatCard
        label="Today's Appointments"
        value={stats.totalToday}
        icon={<FaCalendarAlt className="text-blue-600" />}
        accent="border-blue-100"
        iconBg="bg-blue-50"
        valueColor="text-blue-700"
      />
      <StatCard
        label="Remaining"
        value={stats.remaining}
        icon={<FaClock className="text-amber-600" />}
        accent="border-amber-100"
        iconBg="bg-amber-50"
        valueColor="text-amber-700"
      />
      <StatCard
        label="Completed"
        value={stats.completed}
        icon={<FaCheckCircle className="text-emerald-600" />}
        accent="border-emerald-100"
        iconBg="bg-emerald-50"
        valueColor="text-emerald-700"
      />
      <StatCard
        label="Pending Follow-up"
        value={stats.pendingFollowUp}
        icon={<FaExclamationCircle className="text-orange-500" />}
        accent="border-orange-100"
        iconBg="bg-orange-50"
        valueColor="text-orange-600"
      />
    </div>
  );
}
