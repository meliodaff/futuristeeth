'use client';

import { CancellationData } from './types';

type Props = {
  data: CancellationData[];
  loading?: boolean;
};

function Shimmer({ className }: { className?: string }) {
  return <div className={`animate-pulse bg-emerald-100 rounded-md ${className ?? ''}`} />;
}

export default function NoShowCancellationRate({ data, loading }: Props) {
  const maxVal = Math.max(...data.flatMap(d => [d.noShow, d.cancelled]), 1);

  const totalNoShow   = data.reduce((s, d) => s + d.noShow, 0);
  const totalCancelled = data.reduce((s, d) => s + d.cancelled, 0);

  return (
    <div className="bg-white border border-emerald-100 rounded-xl shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-emerald-50 flex items-center gap-2">
        <div className="w-8 h-8 bg-amber-50 rounded-lg flex items-center justify-center">
          <svg className="w-4 h-4 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13 17h8m0 0V9m0 8l-8-8-4 4-6-6" />
          </svg>
        </div>
        <div>
          <h3 className="text-sm font-bold text-gray-800">No-show &amp; Cancellation Rate</h3>
          <p className="text-xs text-gray-400">Trend over time</p>
        </div>
      </div>

      <div className="p-5">
        {loading ? (
          <div className="space-y-3">
            <div className="flex gap-4 mb-4">
              <Shimmer className="h-12 w-24 rounded-xl" />
              <Shimmer className="h-12 w-24 rounded-xl" />
            </div>
            <div className="flex items-end gap-2 h-32">
              {[1,2,3,4,5,6].map(i => <Shimmer key={i} className="flex-1 h-20" />)}
            </div>
          </div>
        ) : (
          <>
            {/* Summary pills */}
            <div className="flex gap-3 mb-5 flex-wrap">
              <div className="bg-amber-50 rounded-xl px-4 py-2.5">
                <p className="text-xs text-amber-600 font-medium">Total No-shows</p>
                <p className="text-xl font-bold text-amber-700">{totalNoShow}</p>
              </div>
              <div className="bg-red-50 rounded-xl px-4 py-2.5">
                <p className="text-xs text-red-500 font-medium">Total Cancelled</p>
                <p className="text-xl font-bold text-red-600">{totalCancelled}</p>
              </div>
            </div>

            {/* Grouped bar chart */}
            {data.length === 0 ? (
              <div className="flex items-center justify-center h-32">
                <p className="text-sm text-gray-400">No data for this period</p>
              </div>
            ) : (
              <div>
                <div className="flex items-end gap-3 h-36">
                  {data.map((d, i) => (
                    <div key={i} className="flex-1 flex flex-col items-center gap-1 group">
                      <div className="w-full flex items-end gap-0.5">
                        {/* No-show bar */}
                        <div
                          className="flex-1 bg-amber-400 rounded-t-sm transition-all hover:opacity-80 relative"
                          style={{ height: `${Math.max((d.noShow / maxVal) * 120, 3)}px` }}
                          title={`No-show: ${d.noShow}`}
                        />
                        {/* Cancelled bar */}
                        <div
                          className="flex-1 bg-red-400 rounded-t-sm transition-all hover:opacity-80"
                          style={{ height: `${Math.max((d.cancelled / maxVal) * 120, 3)}px` }}
                          title={`Cancelled: ${d.cancelled}`}
                        />
                      </div>
                      <span className="text-[10px] text-gray-400 truncate w-full text-center">{d.label}</span>
                    </div>
                  ))}
                </div>
                {/* Legend */}
                <div className="flex gap-4 mt-3">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
                    <span className="text-xs text-gray-500">No-show</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-red-400" />
                    <span className="text-xs text-gray-500">Cancelled</span>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}