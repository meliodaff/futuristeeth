'use client';

import { useRef, useMemo } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { AppointmentView, getStatusStyle } from '../types';

type CalendarView = 'dayGridMonth' | 'timeGridWeek' | 'timeGridDay';

type Props = {
  appointments: AppointmentView[];
  currentView: CalendarView;
  loading: boolean;
  onViewChange: (view: CalendarView) => void;
  onEventClick: (appointment: AppointmentView) => void;
  onDateClick: (dateStr: string) => void;
};

const LEGEND = [
  { key: 'confirmed', label: 'Confirmed', dot: '#059669' },
  { key: 'pending',   label: 'Pending',   dot: '#d97706' },
  { key: 'cancelled', label: 'Cancelled', dot: '#dc2626' },
];

const STATUS_COLOR: Record<string, { bg: string; border: string; text: string }> = {
  confirmed: { bg: '#dcfce7', border: '#86efac', text: '#14532d' },
  pending:   { bg: '#fef9c3', border: '#fde047', text: '#713f12' },
  cancelled: { bg: '#fee2e2', border: '#fca5a5', text: '#7f1d1d' },
  default:   { bg: '#f1f5f9', border: '#cbd5e1', text: '#1e293b' },
};

export default function AppointmentCalendar({
  appointments,
  currentView,
  loading,
  onViewChange,
  onEventClick,
  onDateClick,
}: Props) {
  const calendarRef = useRef<FullCalendar>(null);

  const handleViewChange = (view: CalendarView) => {
    const api = calendarRef.current?.getApi();
    if (!api) { onViewChange(view); return; }
    if (view === 'timeGridDay' || view === 'timeGridWeek') {
      api.changeView(view);
      api.today();
    } else {
      api.changeView(view);
    }
    onViewChange(view);
  };

  const calendarEvents = useMemo(() =>
    appointments.map(apt => {
      const c = STATUS_COLOR[apt.status?.toLowerCase()] ?? STATUS_COLOR.default;
      return {
        id:              apt.id,
        title:           apt.patient,
        start:           apt.time,
        backgroundColor: c.bg,
        borderColor:     c.border,
        textColor:       c.text,
      };
    }),
  [appointments]);

  return (
    <div className="w-full 2xl:flex-1 2xl:min-w-0 bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">

      {/* ── Toolbar ── */}
      <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-gray-100">

        {/* Day / Week / Month toggle */}
        <div style={{ display: 'flex', border: '1px solid #e5e7eb', borderRadius: 8, overflow: 'hidden' }}>
          {(['timeGridDay', 'timeGridWeek', 'dayGridMonth'] as const).map((view, i, arr) => (
            <button
              key={view}
              onClick={() => handleViewChange(view)}
              style={{
                padding: '6px 16px',
                fontSize: 13,
                fontWeight: currentView === view ? 600 : 400,
                border: 'none',
                borderRight: i < arr.length - 1 ? '1px solid #e5e7eb' : 'none',
                background: currentView === view ? '#059669' : '#ffffff',
                color: currentView === view ? '#ffffff' : '#374151',
                cursor: 'pointer',
                transition: 'background 0.15s',
                whiteSpace: 'nowrap',
              }}
            >
              {view === 'timeGridDay' ? 'Day' : view === 'timeGridWeek' ? 'Week' : 'Month'}
            </button>
          ))}
        </div>

        {/* Legend */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px 20px', alignItems: 'center' }}>
          {LEGEND.map(s => (
            <div key={s.key} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <span style={{
                display: 'inline-block', width: 10, height: 10,
                borderRadius: '50%', background: s.dot, flexShrink: 0,
              }} />
              <span style={{ fontSize: 13, color: '#374151', fontWeight: 500 }}>{s.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Calendar body ── */}
      <div className="px-3 pb-3 pt-2 sm:px-4 sm:pb-4 sm:pt-3">
        <style>{`
          /* Title */
          .fc .fc-toolbar-title {
            font-size: 1rem;
            font-weight: 700;
            color: #111827;
          }

          /* Hide all fc buttons except prev/next */
          .fc .fc-button-group .fc-button { display: none !important; }
          .fc .fc-prev-button,
          .fc .fc-next-button {
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            width: 30px !important;
            height: 30px !important;
            padding: 0 !important;
            background: #ffffff !important;
            border: 1px solid #e5e7eb !important;
            color: #374151 !important;
            border-radius: 6px !important;
            font-size: 14px !important;
            box-shadow: none !important;
            outline: none !important;
          }
          .fc .fc-prev-button:hover,
          .fc .fc-next-button:hover {
            background: #f9fafb !important;
          }
          .fc .fc-prev-button:focus,
          .fc .fc-next-button:focus {
            box-shadow: none !important;
          }

          /* Column headers */
          .fc .fc-col-header-cell {
            background: #f9fafb;
          }
          .fc .fc-col-header-cell-cushion {
            font-size: 12px;
            font-weight: 600;
            color: #6b7280;
            letter-spacing: 0.05em;
            text-transform: uppercase;
            text-decoration: none !important;
            padding: 10px 0;
            display: block;
          }

          /* Grid borders */
          .fc td, .fc th {
            border-color: #e5e7eb !important;
          }
          .fc .fc-scrollgrid {
            border-color: #e5e7eb !important;
          }

          /* Day numbers */
          .fc .fc-daygrid-day-number {
            font-size: 13px;
            font-weight: 500;
            color: #111827;
            text-decoration: none !important;
            padding: 6px 8px;
            line-height: 1;
          }
          .fc .fc-day-other .fc-daygrid-day-number {
            color: #d1d5db !important;
          }

          /* Today */
          .fc .fc-day-today {
            background: #fff !important;
          }
          .fc .fc-day-today .fc-daygrid-day-number {
            background: #059669;
            color: #ffffff !important;
            border-radius: 50%;
            width: 26px;
            height: 26px;
            display: flex;
            align-items: center;
            justify-content: center;
            margin: 4px 6px;
            padding: 0;
            font-weight: 700;
          }

          /* Day cell size */
          .fc .fc-daygrid-day-frame {
            min-height: 100px;
          }

          /* ── EVENT PILLS — the key fix ── */
          .fc .fc-daygrid-event-harness {
            margin-bottom: 3px !important;
          }
          .fc .fc-daygrid-event {
            border-radius: 5px !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 4px 3px 4px !important;
            cursor: pointer;
            white-space: nowrap !important;
            overflow: visible !important;        /* let pill expand */
          }
          .fc .fc-daygrid-event:hover {
            filter: brightness(0.9);
          }
          /* Inner wrapper — gives the pill its height and text layout */
          .fc .fc-event-main {
            display: flex !important;
            align-items: center !important;
            gap: 5px !important;
            padding: 4px 8px !important;
            overflow: hidden !important;
          }
          .fc .fc-event-time {
            font-size: 12px !important;
            font-weight: 600 !important;
            opacity: 1 !important;
            white-space: nowrap !important;
            flex-shrink: 0 !important;
            color: inherit !important;
          }
          .fc .fc-event-title {
            font-size: 12px !important;
            font-weight: 600 !important;
            white-space: nowrap !important;
            overflow: hidden !important;
            text-overflow: ellipsis !important;
            flex: 1 !important;
            min-width: 0 !important;
            color: inherit !important;
          }

          /* "+N more" link */
          .fc .fc-daygrid-more-link {
            font-size: 11px;
            font-weight: 600;
            color: #6b7280;
            margin-left: 6px;
            text-decoration: none;
          }
          .fc .fc-daygrid-more-link:hover {
            color: #374151;
          }

          /* Hover on day cells */
          .fc .fc-daygrid-day:hover .fc-daygrid-day-frame {
            background: rgba(5, 150, 105, 0.02);
          }

          /* Time-grid (week / day view) */
          .fc .fc-timegrid-event {
            border-radius: 5px !important;
            border: none !important;
            cursor: pointer;
          }
          .fc .fc-timegrid-event:hover {
            filter: brightness(0.9);
          }
          .fc .fc-timegrid-slot-label-cushion {
            font-size: 11px;
            color: #9ca3af;
          }

          /* Mobile tweaks */
          @media (max-width: 640px) {
            .fc .fc-toolbar-title { font-size: 0.85rem; }
            .fc .fc-daygrid-day-number { font-size: 11px; }
            .fc .fc-daygrid-day-frame { min-height: 70px; }
            .fc .fc-event-time,
            .fc .fc-event-title { font-size: 11px !important; }
          }
        `}</style>

        {loading ? (
          <div className="flex items-center justify-center h-64 text-emerald-600 text-sm animate-pulse">
            Loading appointments…
          </div>
        ) : (
          <FullCalendar
            ref={calendarRef}
            plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
            initialView={currentView}
            headerToolbar={{ left: 'prev,next', center: 'title', right: '' }}
            events={calendarEvents}
            height="auto"
            dayMaxEvents={3}
            eventTimeFormat={{ hour: 'numeric', minute: '2-digit', hour12: true }}
            displayEventTime={true}
            selectable={false}
            eventClick={({ event }) => {
              const apt = appointments.find(a => a.id === event.id);
              if (apt) onEventClick(apt);
            }}
            dateClick={({ dateStr }) => onDateClick(dateStr)}
          />
        )}
      </div>
    </div>
  );
}