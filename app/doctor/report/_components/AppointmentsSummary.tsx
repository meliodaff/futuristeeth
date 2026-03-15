'use client';

import { AppointmentSummaryData, ReportStats } from './types';

type Props = {
  data: AppointmentSummaryData[];
  stats: ReportStats;
  loading?: boolean;
};

function Shimmer({ className }: { className?: string }) {
  return <div className={`animate-pulse bg-emerald-100 rounded-md ${className ?? ''}`} />;
}

export default function AppointmentsSummary({ data, stats, loading }: Props) {
  const max = Math.max(...data.map(d => d.count), 1);

  return (
    <div className="bg-white border border-emerald-100 rounded-xl shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-emerald-50 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
            <svg className="w-4 h-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-bold text-gray-800">Appointments Summary</h3>
            <p className="text-xs text-gray-400">Total per period — bar chart</p>
          </div>
        </div>
      </div>

      <div className="p-5">
        {loading ? (
          <div className="space-y-3">
            {/* Stat cards skeleton */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
              {[1,2,3,4].map(i => <Shimmer key={i} className="h-16" />)}
            </div>
            {/* Bar chart skeleton */}
            <div className="flex items-end gap-2 h-40">
              {[60,80,45,90,70,55,85].map((h,i) => (
                <div key={i} className="flex-1 flex flex-col justify-end">
                  <Shimmer className={`w-full`} style={{ height: `${h}%` } as any} />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <>
            {/* Stat cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              {[
                { label: 'Total',     value: stats.totalAppointments, color: 'text-gray-800',    bg: 'bg-gray-50'     },
                { label: 'Completed', value: stats.completed,         color: 'text-emerald-700', bg: 'bg-emerald-50'  },
                { label: 'Cancelled', value: stats.cancelled,         color: 'text-red-600',     bg: 'bg-red-50'      },
                { label: 'No-show',   value: stats.noShow,            color: 'text-amber-600',   bg: 'bg-amber-50'    },
              ].map(s => (
                <div key={s.label} className={`${s.bg} rounded-xl p-3`}>
                  <p className="text-xs font-medium text-gray-500">{s.label}</p>
                  <p className={`text-2xl font-bold mt-1 ${s.color}`}>{s.value}</p>
                </div>
              ))}
            </div>

            {/* Bar chart */}
            {data.length > 0 ? (
              <div>
                <div className="flex items-end gap-1.5 h-44">
                  {data.map((d, i) => (
                    <div key={i} className="flex-1 flex flex-col items-center gap-1 group">
                      <div className="relative w-full flex justify-center">
                        {/* Tooltip */}
                        <span className="absolute -top-7 left-1/2 -translate-x-1/2 bg-gray-800 text-white text-[10px] px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10">
                          {d.count}
                        </span>
                        <div
                          className="w-full rounded-t-md transition-all hover:opacity-80"
                          style={{
                            height: `${Math.max((d.count / max) * 160, 4)}px`,
                            backgroundColor: d.color,
                          }}
                        />
                      </div>
                      <span className="text-[10px] text-gray-400 truncate w-full text-center">{d.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="h-44 flex items-center justify-center">
                <p className="text-sm text-gray-400">No data for this period</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}