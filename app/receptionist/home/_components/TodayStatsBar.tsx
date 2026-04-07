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
  borderAccent: string;
  iconBg: string;
  valueColor: string;
};

function StatCard({ label, value, icon, borderAccent, iconBg, valueColor }: StatCardProps) {
  return (
    <div className={`bg-white rounded-xl border border-gray-100 border-l-4 ${borderAccent} shadow-sm p-4 flex items-center gap-4`}>
      <div className={`w-10 h-10 rounded-lg ${iconBg} flex items-center justify-center shrink-0 text-base`}>
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-gray-400 uppercase tracking-wide truncate">{label}</p>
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
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <StatCard
        label="Today's Appointments"
        value={stats.totalToday}
        icon={<FaCalendarAlt className="text-[#045458]" />}
        borderAccent="border-l-[#045458]"
        iconBg="bg-teal-50"
        valueColor="text-[#045458]"
      />
      <StatCard
        label="Remaining"
        value={stats.remaining}
        icon={<FaClock className="text-amber-600" />}
        borderAccent="border-l-amber-400"
        iconBg="bg-amber-50"
        valueColor="text-amber-700"
      />
      <StatCard
        label="Completed"
        value={stats.completed}
        icon={<FaCheckCircle className="text-slate-600" />}
        borderAccent="border-l-slate-400"
        iconBg="bg-slate-50"
        valueColor="text-slate-700"
      />
      <StatCard
        label="Pending Follow-up"
        value={stats.pendingFollowUp}
        icon={<FaExclamationCircle className="text-orange-500" />}
        borderAccent="border-l-orange-400"
        iconBg="bg-orange-50"
        valueColor="text-orange-600"
      />
    </div>
  );
}
