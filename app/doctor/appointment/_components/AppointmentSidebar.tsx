'use client';

import { AppointmentView, getStatusStyle } from '../types';

type Props = {
  appointments: AppointmentView[];
  selectedDate: string | null;
  loading: boolean;
  onAppointmentClick: (apt: AppointmentView) => void;
  onClearDate: () => void;
  onAddClick: () => void;
};

function formatTime(iso: string) {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function AppointmentSidebar({
  appointments,
  selectedDate,
  loading,
  onAppointmentClick,
  onClearDate,
  onAddClick,
}: Props) {
  const title = selectedDate
    ? new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-US', {
        weekday: 'short', month: 'long', day: 'numeric',
      })
    : 'Upcoming Appointments';

  return (
    <div className="w-full xl:w-80 xl:flex-shrink-0 flex flex-col gap-3">

      {/* ── Card ── */}
      <div className="bg-white border border-gray-100 rounded-xl shadow-sm flex flex-col overflow-hidden">

        {/* Header */}
        <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {/* Calendar icon */}
            <div className="w-7 h-7 rounded-lg bg-emerald-50 flex items-center justify-center flex-shrink-0">
              <svg className="w-4 h-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-gray-800 leading-tight">{title}</h2>
              {!selectedDate && (
                <p className="text-xs text-gray-400">Next 5 scheduled</p>
              )}
            </div>
          </div>
          {selectedDate && (
            <button
              onClick={onClearDate}
              className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 transition-colors px-2 py-1 rounded-lg hover:bg-gray-50"
            >
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
              Clear
            </button>
          )}
        </div>

        {/* Body */}
        <div className="overflow-y-auto max-h-[420px] xl:max-h-[520px]">
          {loading ? (
            /* Skeleton loader */
            <div className="p-3 space-y-2">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="animate-pulse rounded-xl border border-gray-100 p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-gray-100 flex-shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 bg-gray-100 rounded w-3/4" />
                      <div className="h-2.5 bg-gray-100 rounded w-1/2" />
                    </div>
                    <div className="h-5 w-16 bg-gray-100 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : appointments.length === 0 ? (
            /* Empty state */
            <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
              <div className="w-12 h-12 rounded-full bg-gray-50 flex items-center justify-center mb-3">
                <svg className="w-6 h-6 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 9v7.5" />
                </svg>
              </div>
              <p className="text-sm font-medium text-gray-400">
                {selectedDate ? 'No appointments this day' : 'No upcoming appointments'}
              </p>
              <p className="text-xs text-gray-300 mt-1">
                {selectedDate ? 'Try selecting another date' : 'Schedule one using the button below'}
              </p>
            </div>
          ) : (
            /* Appointment list — single layout for all screen sizes */
            <ul className="divide-y divide-gray-50">
              {appointments.map(apt => {
                const s = getStatusStyle(apt.status);
                // Initials avatar from patient name
                const initials = apt.patient
                  .split(' ')
                  .slice(0, 2)
                  .map(w => w[0])
                  .join('')
                  .toUpperCase();

                return (
                  <li
                    key={apt.id}
                    onClick={() => onAppointmentClick(apt)}
                    className="group px-4 py-3.5 cursor-pointer hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center gap-3">

                      {/* Avatar */}
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${s.bg} ${s.text}`}>
                        {initials}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-800 truncate">
                          {apt.patient}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <span className="text-xs text-gray-400">{formatTime(apt.time)}</span>
                          <span className="text-gray-200">·</span>
                          <span className="text-xs text-gray-400 capitalize">{apt.type}</span>
                          <span className="text-gray-200">·</span>
                          <span className="text-xs text-gray-400">{apt.duration}</span>
                        </div>
                      </div>

                      {/* Status badge */}
                      <span className={`flex-shrink-0 flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${s.bg} ${s.text}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
                        {s.label}
                      </span>
                    </div>

                    {/* Notes preview if available */}
                    {apt.notes && (
                      <p className="mt-1.5 ml-12 text-xs text-gray-400 truncate">
                        {apt.notes}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer count */}
        {!loading && appointments.length > 0 && (
          <div className="px-4 py-2.5 border-t border-gray-50 bg-gray-50/50">
            <p className="text-xs text-gray-400">
              {appointments.length} appointment{appointments.length !== 1 ? 's' : ''}
              {selectedDate ? ' on this day' : ' upcoming'}
            </p>
          </div>
        )}
      </div>

      {/* ── Add Appointment button ── */}
      <button
        onClick={onAddClick}
        className="w-full flex items-center justify-center gap-2 py-3 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-sm font-semibold rounded-xl shadow-sm transition-colors"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
        </svg>
        Add Appointment
      </button>

    </div>
  );
}