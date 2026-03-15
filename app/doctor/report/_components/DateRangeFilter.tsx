'use client';

import { DateRange } from './types';

type Props = {
  value: DateRange;
  onChange: (range: DateRange) => void;
};

const OPTIONS: { label: string; value: DateRange }[] = [
  { label: 'This Week',    value: 'week'    },
  { label: 'This Month',   value: 'month'   },
  { label: 'This Quarter', value: 'quarter' },
  { label: 'This Year',    value: 'year'    },
];

export default function DateRangeFilter({ value, onChange }: Props) {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <div className="flex items-center gap-1.5 mr-1">
        <svg className="w-4 h-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">View by</span>
      </div>
      {OPTIONS.map(opt => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            value === opt.value
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-white text-gray-500 border border-gray-200 hover:border-emerald-300 hover:text-emerald-600'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}