'use client';

import { Card, CardHeader, StatCard, EmptyState, Shimmer, BarRow } from '../_components/ui';
import { NewPatientRecord, DemographicData } from '../_components/types';

// ── 3a. New Patient Acquisition ───────────────────────────────────────────────
export function NewPatientReport({ data, loading }: { data: NewPatientRecord[]; loading: boolean }) {
  const total = data.reduce((s, d) => s + d.count, 0);
  const max   = Math.max(...data.map(d => d.count), 1);

  return (
    <Card>
      <CardHeader
        icon={<svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" /></svg>}
        title="New Patient Acquisition"
        subtitle="New patients & referral source trends"
      />
      <div className="p-5 space-y-4">
        {loading ? (
          <div className="space-y-3">{[1,2,3,4,5].map(i => <Shimmer key={i} className="h-6 w-full" />)}</div>
        ) : data.length === 0 ? <EmptyState message="No new patients for this period" /> : (
          <>
            <StatCard label="Total New Patients" value={total} />
            <div className="space-y-2.5">
              {data.map((d, i) => <BarRow key={i} label={d.label} value={d.count} max={max} color="bg-gray-400" />)}
            </div>
          </>
        )}
      </div>
    </Card>
  );
}

// ── 3b. Patient Demographics ──────────────────────────────────────────────────
export function PatientDemographicsReport({ data, loading }: { data: DemographicData | null; loading: boolean }) {
  const total = data ? data.gender.male + data.gender.female + data.gender.other : 0;
  const gPct  = (n: number) => total === 0 ? 0 : Math.round((n / total) * 100);
  const maxAge = data ? Math.max(...data.ageGroups.map((a: { label: string; count: number }) => a.count), 1) : 1;

  const AGE_COLORS = ['bg-gray-300','bg-gray-400','bg-gray-500','bg-gray-600','bg-gray-700'];

  return (
    <Card>
      <CardHeader
        icon={<svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>}
        title="Patient Demographics"
        subtitle="Age ranges & gender breakdown"
      />
      <div className="p-5">
        {loading ? (
          <div className="space-y-4">{[1,2,3,4,5,6].map(i => <Shimmer key={i} className="h-6 w-full" />)}</div>
        ) : !data ? <EmptyState message="No demographics data" /> : (
          <div className="space-y-6">
            {/* Age groups */}
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Age Groups</p>
              <div className="space-y-2.5">
                {data.ageGroups.map((ag, i) => (
                  <div key={ag.label} className="flex items-center gap-3">
                    <span className="text-xs text-gray-500 w-14 flex-shrink-0">{ag.label}</span>
                    <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
                      <div className={`h-full ${AGE_COLORS[i % AGE_COLORS.length]} rounded-full transition-all duration-500`}
                        style={{ width: `${Math.max((ag.count / maxAge) * 100, 1)}%` }} />
                    </div>
                    <span className="text-xs font-semibold text-gray-700 w-6 text-right">{ag.count}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Gender */}
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Gender</p>
              <div className="flex h-3 rounded-full overflow-hidden mb-3 gap-0.5">
                {[
                  { n: data.gender.male,   color: 'bg-blue-300'  },
                  { n: data.gender.female, color: 'bg-rose-300'  },
                  { n: data.gender.other,  color: 'bg-gray-300'  },
                ].map((g, i) => gPct(g.n) > 0 ? (
                  <div key={i} className={`${g.color} transition-all`} style={{ width: `${gPct(g.n)}%` }} />
                ) : null)}
              </div>
              <div className="flex gap-4 flex-wrap">
                {[
                  { label: 'Male',   n: data.gender.male,   dot: 'bg-blue-300' },
                  { label: 'Female', n: data.gender.female, dot: 'bg-rose-300' },
                  { label: 'Other',  n: data.gender.other,  dot: 'bg-gray-300' },
                ].map(g => (
                  <div key={g.label} className="flex items-center gap-1.5 text-xs text-gray-600">
                    <span className={`w-2 h-2 rounded-full ${g.dot}`} />
                    {g.label} <span className="font-semibold">{g.n}</span>
                    <span className="text-gray-400">({gPct(g.n)}%)</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

// ── 3c. Patient Retention / Attrition ────────────────────────────────────────
export function RetentionReport({ retained, churned, loading }: { retained: number; churned: number; loading: boolean }) {
  const total = retained + churned;
  const retPct = total === 0 ? 0 : Math.round((retained / total) * 100);
  const churnPct = total === 0 ? 0 : Math.round((churned / total) * 100);

  return (
    <Card>
      <CardHeader
        icon={<svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>}
        title="Patient Retention / Attrition"
        subtitle="Patients who stayed vs. left the practice"
      />
      <div className="p-5">
        {loading ? (
          <div className="space-y-4"><Shimmer className="h-20" /><Shimmer className="h-5 rounded-full" /></div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 mb-5">
              <StatCard label="Retained" value={retained} sub={`${retPct}% of total`} />
              <StatCard label="Churned"  value={churned}  sub={`${churnPct}% of total`} />
            </div>
            <div className="flex h-3 rounded-full overflow-hidden gap-0.5 mb-2">
              {retPct > 0   && <div className="bg-green-400 rounded-l-full transition-all" style={{ width: `${retPct}%` }} />}
              {churnPct > 0 && <div className="bg-red-300 rounded-r-full transition-all"   style={{ width: `${churnPct}%` }} />}
            </div>
            <div className="flex gap-4">
              <div className="flex items-center gap-1.5 text-xs text-gray-500"><span className="w-2 h-2 rounded-full bg-green-400" />Retained {retPct}%</div>
              <div className="flex items-center gap-1.5 text-xs text-gray-500"><span className="w-2 h-2 rounded-full bg-red-300" />Churned {churnPct}%</div>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
