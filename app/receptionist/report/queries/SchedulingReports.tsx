'use client';

import { Card, CardHeader, StatCard, EmptyState, Shimmer, Badge } from '../_components/ui';
import { AppointmentStatusSummary, NoShowPatient, UnscheduledTreatment, RecallPatient } from '../_components/types';

// ── 2a. Appointment Summary & Status ─────────────────────────────────────────
export function AppointmentStatusReport({ data, loading }: { data: AppointmentStatusSummary; loading: boolean }) {
  const items = [
    { label: 'Scheduled',  value: data.scheduled,  badge: 'blue'  as const },
    { label: 'Completed',  value: data.completed,  badge: 'green' as const },
    { label: 'Cancelled',  value: data.cancelled,  badge: 'red'   as const },
    { label: 'No-show',    value: data.noShow,     badge: 'amber' as const },
  ];

  return (
    <Card>
      <CardHeader
        icon={<svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>}
        title="Appointment Summary & Status"
        subtitle="Day-to-day operations overview"
      />
      <div className="p-5">
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">{[1,2,3,4].map(i => <Shimmer key={i} className="h-20" />)}</div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
              {items.map(s => <StatCard key={s.label} label={s.label} value={s.value} />)}
            </div>
            {/* Visual proportions */}
            <div className="flex h-3 rounded-full overflow-hidden gap-0.5">
              {items.map(s => {
                const pct = data.total === 0 ? 0 : (s.value / data.total) * 100;
                const colors: Record<string, string> = { blue: 'bg-blue-300', green: 'bg-green-400', red: 'bg-red-300', amber: 'bg-amber-300' };
                return pct > 0 ? <div key={s.label} className={`${colors[s.badge]} transition-all`} style={{ width: `${pct}%` }} /> : null;
              })}
            </div>
            <div className="flex gap-4 mt-2 flex-wrap">
              {items.map(s => (
                <div key={s.label} className="flex items-center gap-1.5 text-xs text-gray-500">
                  <Badge label={s.label} variant={s.badge} />
                  <span>{data.total === 0 ? '0' : Math.round((s.value / data.total) * 100)}%</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </Card>
  );
}

// ── 2b. No-Show / Cancellation Report ────────────────────────────────────────
export function NoShowReport({ data, loading }: { data: NoShowPatient[]; loading: boolean }) {
  return (
    <Card>
      <CardHeader
        icon={<svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" /></svg>}
        title="No-Show / Cancellation Report"
        subtitle="Frequent no-shows to reduce scheduling gaps"
      />
      <div className="p-5">
        {loading ? (
          <div className="space-y-3">{[1,2,3,4].map(i => <Shimmer key={i} className="h-12 w-full" />)}</div>
        ) : data.length === 0 ? <EmptyState message="No no-show records for this period" /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  {['Patient ID', 'Patient','No-shows','Last Missed'].map(h => (
                    <th key={h} className="text-left text-xs font-semibold text-gray-400 pb-2 pr-4">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {data.sort((a,b) => b.noShowCount - a.noShowCount).map((r, i) => (
                  <tr key={i} className="hover:bg-gray-50">
                    <td className="py-2.5 pr-4 text-gray-500 font-mono text-xs">{r.patient_display_id}</td>
                    <td className="py-2.5 pr-4 text-gray-700 font-medium">{r.patient_name}</td>
                    <td className="py-2.5 pr-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${r.noShowCount >= 3 ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-700'}`}>
                        {r.noShowCount}×
                      </span>
                    </td>
                    <td className="py-2.5 text-gray-400 text-xs">{r.lastMissed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Card>
  );
}

// ── 2c. Unscheduled Treatment Report ─────────────────────────────────────────
export function UnscheduledTreatmentReport({ data, loading }: { data: UnscheduledTreatment[]; loading: boolean }) {
  return (
    <Card>
      <CardHeader
        icon={<svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>}
        title="Unscheduled Treatment"
        subtitle="Recommended treatments not yet booked"
      />
      <div className="p-5">
        {loading ? (
          <div className="space-y-3">{[1,2,3,4].map(i => <Shimmer key={i} className="h-12 w-full" />)}</div>
        ) : data.length === 0 ? <EmptyState message="All treatments are scheduled" /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  {['Patient ID', 'Patient','Treatment','Recommended'].map(h => (
                    <th key={h} className="text-left text-xs font-semibold text-gray-400 pb-2 pr-4">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {data.map((r, i) => (
                  <tr key={i} className="hover:bg-gray-50">
                    <td className="py-2.5 pr-4 text-gray-500 font-mono text-xs">{r.patient_display_id}</td>
                    <td className="py-2.5 pr-4 text-gray-700 font-medium">{r.patient_name}</td>
                    <td className="py-2.5 pr-4 capitalize text-gray-600">{r.treatment}</td>
                    <td className="py-2.5 text-gray-400 text-xs">{r.recommendedDate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Card>
  );
}

// ── 2d. Patient Recall / Retention Report ─────────────────────────────────────
export function RecallReport({ data, loading }: { data: RecallPatient[]; loading: boolean }) {
  return (
    <Card>
      <CardHeader
        icon={<svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>}
        title="Patient Recall / Retention"
        subtitle="Overdue patients needing follow-up"
      />
      <div className="p-5">
        {loading ? (
          <div className="space-y-3">{[1,2,3,4].map(i => <Shimmer key={i} className="h-12 w-full" />)}</div>
        ) : data.length === 0 ? <EmptyState message="No overdue patients" /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  {['Patient ID', 'Patient','Last Visit','Days Overdue'].map(h => (
                    <th key={h} className="text-left text-xs font-semibold text-gray-400 pb-2 pr-4">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {data.sort((a,b) => b.daysOverdue - a.daysOverdue).map((r, i) => (
                  <tr key={i} className="hover:bg-gray-50">
                    <td className="py-2.5 pr-4 text-gray-500 font-mono text-xs">{r.patient_display_id}</td>
                    <td className="py-2.5 pr-4 text-gray-700 font-medium">{r.patient_name}</td>
                    <td className="py-2.5 pr-4 text-gray-400 text-xs">{r.lastVisit}</td>
                    <td className="py-2.5">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                        r.daysOverdue > 180 ? 'bg-red-50 text-red-600' :
                        r.daysOverdue > 90  ? 'bg-amber-50 text-amber-700' :
                        'bg-gray-50 text-gray-600'
                      }`}>
                        {r.daysOverdue}d
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Card>
  );
}
