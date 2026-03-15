'use client';

import { ProcedureData } from './types';

type Props = {
  data: ProcedureData[];
  loading?: boolean;
};

function Shimmer({ className }: { className?: string }) {
  return <div className={`animate-pulse bg-emerald-100 rounded-md ${className ?? ''}`} />;
}

const COLORS = ['#059669','#10b981','#34d399','#6ee7b7','#a7f3d0','#d1fae5','#f59e0b','#ef4444'];

export default function MostCommonProcedures({ data, loading }: Props) {
  const total = data.reduce((s, d) => s + d.count, 0);

  return (
    <div className="bg-white border border-emerald-100 rounded-xl shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-emerald-50 flex items-center gap-2">
        <div className="w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center">
          <svg className="w-4 h-4 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
          </svg>
        </div>
        <div>
          <h3 className="text-sm font-bold text-gray-800">Most Common Procedures</h3>
          <p className="text-xs text-gray-400">Pie/bar chart of treatment types</p>
        </div>
      </div>

      <div className="p-5">
        {loading ? (
          <div className="space-y-3">
            {[1,2,3,4,5].map(i => (
              <div key={i} className="flex items-center gap-3">
                <Shimmer className="w-3 h-3 rounded-full flex-shrink-0" />
                <Shimmer className="flex-1 h-4" />
                <Shimmer className="w-10 h-4" />
              </div>
            ))}
          </div>
        ) : data.length === 0 ? (
          <div className="flex items-center justify-center h-40">
            <p className="text-sm text-gray-400">No procedure data</p>
          </div>
        ) : (
          <div className="space-y-3">
            {data.map((d, i) => (
              <div key={d.type} className="group">
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                    <span className="text-sm font-medium text-gray-700 capitalize">{d.type}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-400">{d.count}</span>
                    <span className="text-xs font-semibold text-gray-600 w-8 text-right">{d.percentage}%</span>
                  </div>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${d.percentage}%`, backgroundColor: COLORS[i % COLORS.length] }}
                  />
                </div>
              </div>
            ))}
            <div className="pt-2 border-t border-gray-100 flex justify-between text-xs text-gray-400">
              <span>Total procedures</span>
              <span className="font-semibold text-gray-600">{total}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}