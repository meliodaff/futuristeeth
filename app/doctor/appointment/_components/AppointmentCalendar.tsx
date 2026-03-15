'use client';

import { useEffect, useMemo, useRef } from 'react';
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

export default function AppointmentCalendar({
  appointments,
  currentView,
  loading,
  onViewChange,
  onEventClick,
  onDateClick,
}: Props) {
  const calendarRef = useRef<FullCalendar>(null);

  // Day/Week always snaps to today so the user sees the current day or week,
  // no matter what month they were browsing in Month view.
  // Month view keeps whatever month is currently displayed.
  const handleViewChange = (view: CalendarView) => {
    const api = calendarRef.current?.getApi();
    if (!api) { onViewChange(view); return; }
    if (view === 'timeGridDay' || view === 'timeGridWeek') {
      api.changeView(view);
      api.today(); // always land on today's day / this week
    } else {
      api.changeView(view); // month view — keep current navigation position
    }
    onViewChange(view);
  };

  const calendarEvents = useMemo(() =>
    appointments.map(apt => {
      const s = getStatusStyle(apt.status);
      return {
        id: apt.id,
        title: `${apt.patient} · ${apt.type}`,
        start: apt.time,
        backgroundColor: s.event,
        borderColor: s.event,
        textColor: '#ffffff',
      };
    }),
  [appointments]);

  return (
    <div className="w-full 2xl:flex-1 2xl:min-w-0 bg-white border border-emerald-100 rounded-xl shadow-sm overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-3 sm:px-5 pt-3 sm:pt-4 pb-2 sm:pb-3 border-b border-emerald-50">
        <div className="flex items-center gap-1 sm:gap-2">
          {(['timeGridDay', 'timeGridWeek', 'dayGridMonth'] as const).map(view => (
            <button
              key={view}
              onClick={() => handleViewChange(view)}
              className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors ${
                currentView === view
                  ? 'bg-emerald-600 text-white'
                  : 'text-emerald-700 hover:bg-emerald-50'
              }`}
            >
              {view === 'timeGridDay' ? 'Day' : view === 'timeGridWeek' ? 'Week' : 'Month'}
            </button>
          ))}
        </div>
      </div>

      <div className="p-2 sm:p-4">
        <style>{`
          .fc .fc-toolbar-title { font-size:0.9rem; font-weight:600; color:#065f46; }
          .fc .fc-button { display:none; }
          .fc .fc-prev-button, .fc .fc-next-button {
            display:inline-flex; align-items:center; justify-content:center;
            background:#f0fdf4; border:1px solid #bbf7d0; color:#059669;
            border-radius:6px; padding:3px 8px; font-size:13px;
          }
          .fc .fc-prev-button:hover, .fc .fc-next-button:hover { background:#dcfce7; }
          .fc .fc-daygrid-event {
            border-radius:4px; font-size:10px; padding:1px 4px;
            cursor:pointer; font-weight:500; border:none !important;
            white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
          }
          .fc .fc-daygrid-event:hover { filter: brightness(0.92); }
          .fc .fc-timegrid-event {
            border-radius:4px; font-size:10px; cursor:pointer;
            border:none !important; font-weight:500;
          }
          .fc .fc-timegrid-event:hover { filter: brightness(0.92); }
          .fc .fc-event-title { font-size:10px; font-weight:500; overflow:hidden; text-overflow:ellipsis; }
          .fc .fc-event-time { font-size:9px; opacity:0.85; }
          .fc .fc-col-header-cell { background:#f0fdf4; font-size:11px; color:#065f46; font-weight:600; }
          .fc .fc-day-today { background:#f0fdf4 !important; }
          .fc td, .fc th { border-color:#d1fae5 !important; }
          .fc .fc-scrollgrid { border-color:#d1fae5 !important; }
          .fc .fc-daygrid-day-number { color:#065f46; font-size:11px; }
          .fc .fc-daygrid-day:hover .fc-daygrid-day-frame { background:rgba(16,185,129,0.04); }
          @media (max-width: 640px) {
            .fc .fc-toolbar-title { font-size:0.8rem; }
            .fc .fc-daygrid-day-number { font-size:10px; }
            .fc .fc-col-header-cell-cushion { font-size:10px; padding:4px 2px; }
          }
        `}</style>

        {loading ? (
          <div className="flex items-center justify-center h-64 sm:h-[480px] text-emerald-600 text-sm animate-pulse">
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