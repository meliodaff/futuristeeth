'use client';

import { PatientFrequencyData } from './types';

type Props = {
  data: PatientFrequencyData[];
  loading?: boolean;
};

function Shimmer({ className }: { className?: string }) {
  return <div className={`animate-pulse bg-emerald-100 rounded-md ${className ?? ''}`} />;
}

const AVATAR_COLORS = [
  'bg-emerald-100 text-emerald-700',
  'bg-blue-100 text-blue-700',
  'bg-violet-100 text-violet-700',
  'bg-amber-100 text-amber-700',
  'bg-rose-100 text-rose-700',
];

function Avatar({ name }: { name: string }) {
  const initials = name.split(' ').map(w => w[0] ?? '').slice(0, 2).join('').toUpperCase();
  const color    = AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length];
  return (
    <span className={`w-8 h-8 ${color} rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0`}>
      {initials}
    </span>
  );
}

export default function PatientTreatmentFrequency({ data, loading }: Props) {
  const maxVisits = Math.max(...data.map(d => d.visit_count), 1);

  return (
    <div className="bg-white border border-emerald-100 rounded-xl shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-emerald-50 flex items-center gap-2">
        <div className="w-8 h-8 bg-rose-50 rounded-lg flex items-center justify-center">
          <svg className="w-4 h-4 text-rose-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </div>
        <div>
          <h3 className="text-sm font-bold text-gray-800">Per-patient Treatment Frequency</h3>
          <p className="text-xs text-gray-400">Which patients come most often</p>
        </div>
      </div>

      <div className="p-5">
        {loading ? (
          <div className="space-y-3">
            {[1,2,3,4,5].map(i => (
              <div key={i} className="flex items-center gap-3">
                <Shimmer className="w-8 h-8 rounded-full flex-shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <Shimmer className="h-3.5 w-1/3" />
                  <Shimmer className="h-2 w-full rounded-full" />
                </div>
                <Shimmer className="w-8 h-5" />
              </div>
            ))}
          </div>
        ) : data.length === 0 ? (
          <div className="flex items-center justify-center h-40">
            <p className="text-sm text-gray-400">No patient data</p>
          </div>
        ) : (
          <div className="space-y-3">
            {data.map((d, idx) => (
              <div key={d.patient_id} className="flex items-center gap-3 group">
                {/* Rank */}
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 ${
                  idx === 0 ? 'bg-amber-400 text-white' :
                  idx === 1 ? 'bg-gray-400 text-white'  :
                  idx === 2 ? 'bg-orange-400 text-white' :
                  'bg-gray-100 text-gray-500'
                }`}>
                  {idx + 1}
                </span>

                <Avatar name={d.patient_name} />

                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-800 truncate">{d.patient_name}</p>
                  <div className="h-1.5 bg-gray-100 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="h-full bg-emerald-400 rounded-full transition-all duration-500"
                      style={{ width: `${(d.visit_count / maxVisits) * 100}%` }}
                    />
                  </div>
                </div>

                <div className="flex-shrink-0 text-right">
                  <span className="text-sm font-bold text-gray-700">{d.visit_count}</span>
                  <p className="text-[10px] text-gray-400">visits</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}