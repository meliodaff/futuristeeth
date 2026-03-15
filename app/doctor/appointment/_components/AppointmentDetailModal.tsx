'use client';

import { AppointmentView, getStatusStyle } from '../types';

type Props = {
  appointment: AppointmentView;
  onClose: () => void;
};

export default function AppointmentDetailModal({ appointment, onClose }: Props) {
  const s = getStatusStyle(appointment.status);

  return (
    <div
      className="fixed inset-0 bg-black/25 backdrop-blur-[2px] flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Colored header */}
        <div className="px-5 py-4" style={{ backgroundColor: s.event }}>
          <h3 className="text-base font-semibold text-white">Appointment Details</h3>
          <p className="text-white/80 text-sm mt-0.5">{appointment.patient}</p>
        </div>

        {/* Details */}
        <div className="px-5 py-4 space-y-3">
          {[
            {
              label: 'Date & Time',
              value: new Date(appointment.time).toLocaleString('en-US', {
                weekday: 'short', month: 'long', day: 'numeric',
                hour: 'numeric', minute: '2-digit',
              }),
            },
            { label: 'Duration', value: appointment.duration },
            { label: 'Type',     value: appointment.type     },
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between text-sm">
              <span className="text-emerald-500 font-medium">{label}</span>
              <span className="text-emerald-900 font-medium capitalize">{value}</span>
            </div>
          ))}

          <div className="flex justify-between text-sm items-center">
            <span className="text-emerald-500 font-medium">Status</span>
            <span className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${s.bg} ${s.text}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
              {s.label}
            </span>
          </div>

          {appointment.notes && (
            <div className="pt-2 border-t border-emerald-50">
              <p className="text-xs font-medium text-emerald-500 mb-1">Notes</p>
              <p className="text-sm text-emerald-800">{appointment.notes}</p>
            </div>
          )}
        </div>

        <div className="px-5 pb-5">
          <button
            className="w-full py-2 bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-emerald-700 transition-colors"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}