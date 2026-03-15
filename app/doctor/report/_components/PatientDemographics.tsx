'use client';

import { DemographicsData } from './types';

type Props = {
  data: DemographicsData | null;
  loading?: boolean;
};

function Shimmer({ className }: { className?: string }) {
  return <div className={`animate-pulse bg-emerald-100 rounded-md ${className ?? ''}`} />;
}

export default function PatientDemographics({ data, loading }: Props) {
  const total = data ? data.gender.male + data.gender.female + data.gender.other : 0;

  const genderPct = (n: number) => total === 0 ? 0 : Math.round((n / total) * 100);

  return (
    <div className="bg-white border border-emerald-100 rounded-xl shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-emerald-50 flex items-center gap-2">
        <div className="w-8 h-8 bg-violet-50 rounded-lg flex items-center justify-center">
          <svg className="w-4 h-4 text-violet-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        </div>
        <div>
          <h3 className="text-sm font-bold text-gray-800">Patient Demographics</h3>
          <p className="text-xs text-gray-400">Age groups &amp; gender breakdown</p>
        </div>
      </div>

      <div className="p-5">
        {loading ? (
          <div className="space-y-4">
            <Shimmer className="h-4 w-24 mb-3" />
            {[1,2,3,4].map(i => <Shimmer key={i} className="h-8 w-full" />)}
            <Shimmer className="h-4 w-24 mt-4 mb-3" />
            <Shimmer className="h-6 w-full rounded-full" />
          </div>
        ) : !data ? (
          <div className="flex items-center justify-center h-40">
            <p className="text-sm text-gray-400">No demographics data</p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Age Groups */}
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Age Groups</p>
              <div className="space-y-2">
                {data.ageGroups.map((ag, i) => {
                  const maxCount = Math.max(...data.ageGroups.map(a => a.count), 1);
                  const pct = Math.round((ag.count / maxCount) * 100);
                  const colors = ['bg-emerald-400','bg-blue-400','bg-violet-400','bg-amber-400','bg-rose-400'];
                  return (
                    <div key={ag.label} className="flex items-center gap-3">
                      <span className="text-xs text-gray-500 w-14 flex-shrink-0">{ag.label}</span>
                      <div className="flex-1 h-5 bg-gray-100 rounded-md overflow-hidden">
                        <div
                          className={`h-full ${colors[i % colors.length]} rounded-md transition-all duration-500 flex items-center px-2`}
                          style={{ width: `${Math.max(pct, 3)}%` }}
                        >
                          {pct > 15 && <span className="text-[10px] text-white font-semibold">{ag.count}</span>}
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-gray-600 w-6 text-right">{ag.count}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Gender */}
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Gender</p>
              {/* Stacked bar */}
              <div className="flex h-5 rounded-full overflow-hidden mb-3">
                {data.gender.male > 0 && (
                  <div className="bg-blue-400 h-full transition-all" style={{ width: `${genderPct(data.gender.male)}%` }} />
                )}
                {data.gender.female > 0 && (
                  <div className="bg-rose-400 h-full transition-all" style={{ width: `${genderPct(data.gender.female)}%` }} />
                )}
                {data.gender.other > 0 && (
                  <div className="bg-violet-400 h-full transition-all" style={{ width: `${genderPct(data.gender.other)}%` }} />
                )}
              </div>
              <div className="flex gap-4 flex-wrap">
                {[
                  { label: 'Male',   count: data.gender.male,   color: 'bg-blue-400'   },
                  { label: 'Female', count: data.gender.female, color: 'bg-rose-400'   },
                  { label: 'Other',  count: data.gender.other,  color: 'bg-violet-400' },
                ].map(g => (
                  <div key={g.label} className="flex items-center gap-1.5">
                    <span className={`w-2.5 h-2.5 rounded-full ${g.color}`} />
                    <span className="text-xs text-gray-600">{g.label}</span>
                    <span className="text-xs font-semibold text-gray-800">{g.count}</span>
                    <span className="text-xs text-gray-400">({genderPct(g.count)}%)</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}