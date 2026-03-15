'use client';

import { STATUS_STYLES } from '../types';

type Props = {
  statusCounts: Record<string, number>;
};

export default function AppointmentStatusLegend({ statusCounts }: Props) {
  return (
    <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
      {Object.entries(STATUS_STYLES).map(([status, s]) => (
        <div
          key={status}
          className="flex items-center gap-1.5 text-xs sm:text-sm bg-white border border-emerald-100 rounded-lg px-2.5 py-1.5 shadow-sm"
        >
          <span className={`w-2 h-2 rounded-full flex-shrink-0 ${s.dot}`} />
          <span className="text-emerald-700 whitespace-nowrap">
            {s.label}{' '}
            <span className="font-bold text-emerald-900">
              ({statusCounts[status] ?? 0})
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}