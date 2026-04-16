"use client";

import { useRef, useMemo, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import {
  AppointmentView,
  STATUS_STYLES,
  formatLabel,
} from "@/app/receptionist/appointment/types";

type CalendarView = "dayGridMonth" | "timeGridWeek" | "timeGridDay";
type Props = {
  appointments: AppointmentView[];
  currentView: CalendarView;
  loading: boolean;
  selectedDate?: string | null;
  onViewChange: (view: CalendarView) => void;
  onEventClick: (appointment: AppointmentView) => void;
  onDateClick: (dateStr: string) => void;
};

const VIEW_BUTTONS: { view: CalendarView; label: string }[] = [
  { view: "timeGridDay", label: "Day" },
  { view: "timeGridWeek", label: "Week" },
  { view: "dayGridMonth", label: "Month" },
];
const LEGEND_ITEMS = Object.entries(STATUS_STYLES).map(([key, style]) => ({
  key,
  label: formatLabel(key),
  color: style.event,
}));

const formatPersonName = (value: string) =>
  String(value || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");

export default function AppointmentCalendar({
  appointments,
  currentView,
  loading,
  selectedDate,
  onViewChange,
  onEventClick,
  onDateClick,
}: Props) {
  const calendarRef = useRef<FullCalendar>(null);
  const [title, setTitle] = useState("");
  const getApi = () => calendarRef.current?.getApi();
  const handleViewChange = (view: CalendarView) => {
    const api = getApi();
    if (!api) {
      onViewChange(view);
      return;
    }
    if (view === "timeGridDay" || view === "timeGridWeek") {
      api.changeView(view);
      api.today();
    } else api.changeView(view);
    onViewChange(view);
  };

  const calendarEvents = useMemo(
    () =>
      appointments.map((apt) => {
        const style =
          STATUS_STYLES[apt.status?.toLowerCase()] ?? STATUS_STYLES["pending"];
        return {
          id: apt.id,
          title: formatPersonName(apt.patient),
          start: apt.time,
          backgroundColor: style.event + "22",
          borderColor: style.event,
          textColor: "#0f172a",
        };
      }),
    [appointments],
  );

  return (
    <div className="w-full 2xl:flex-1 2xl:min-w-0 bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
      <div className="flex flex-col gap-3 px-4 py-3 border-b border-gray-100">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              onClick={() => getApi()?.prev()}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 32,
                height: 32,
                borderRadius: 8,
                border: "1px solid #e5e7eb",
                background: "#fff",
                color: "#374151",
                cursor: "pointer",
                fontSize: 16,
              }}
            >
              ‹
            </button>
            <button
              onClick={() => getApi()?.next()}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 32,
                height: 32,
                borderRadius: 8,
                border: "1px solid #e5e7eb",
                background: "#fff",
                color: "#374151",
                cursor: "pointer",
                fontSize: 16,
              }}
            >
              ›
            </button>
            {title && (
              <span
                style={{
                  fontSize: 15,
                  fontWeight: 700,
                  color: "#111827",
                  marginLeft: 4,
                }}
              >
                {title}
              </span>
            )}
          </div>
          <div
            style={{
              display: "flex",
              border: "1px solid #e5e7eb",
              borderRadius: 8,
              overflow: "hidden",
            }}
          >
            {VIEW_BUTTONS.map(({ view, label }, i) => (
              <button
                key={view}
                onClick={() => handleViewChange(view)}
                style={{
                  padding: "6px 16px",
                  fontSize: 13,
                  fontWeight: currentView === view ? 600 : 400,
                  border: "none",
                  borderRight: i < 2 ? "1px solid #e5e7eb" : "none",
                  background: currentView === view ? "#2563eb" : "#fff",
                  color: currentView === view ? "#fff" : "#374151",
                  cursor: "pointer",
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "8px 16px",
            alignItems: "center",
          }}
        >
          {LEGEND_ITEMS.map((item) => (
            <div
              key={item.key}
              style={{ display: "flex", alignItems: "center", gap: 6 }}
            >
              <span
                style={{
                  display: "inline-block",
                  width: 9,
                  height: 9,
                  borderRadius: "50%",
                  background: item.color,
                }}
              />
              <span style={{ fontSize: 12, color: "#374151", fontWeight: 500 }}>
                {item.label}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="px-3 pb-3 pt-2 sm:px-4 sm:pb-4 sm:pt-3">
        <style>{`
          .fc .fc-toolbar{display:none!important}
          .fc td,.fc th{border-color:#e5e7eb!important}
          .fc .fc-scrollgrid{border-color:#e5e7eb!important}
          .fc .fc-col-header-cell{background:#f9fafb}
          .fc .fc-col-header-cell-cushion{font-size:12px;font-weight:600;color:#6b7280;letter-spacing:.05em;text-transform:uppercase;text-decoration:none!important;padding:10px 0;display:block}
          .fc .fc-daygrid-day-number{font-size:13px;font-weight:500;color:#111827;text-decoration:none!important;padding:6px 8px}
          .fc .fc-day-today{background:#fff!important}
          .fc .fc-day-today .fc-daygrid-day-number{background:#059669;color:#fff!important;border-radius:50%;width:26px;height:26px;display:flex;align-items:center;justify-content:center;margin:4px 6px;padding:0;font-weight:700}
          ${selectedDate ? `.fc-day[data-date="${selectedDate}"]{background-color:#dbeafe!important}.fc-day[data-date="${selectedDate}"] .fc-daygrid-day-frame{background-color:#dbeafe!important}` : ""}
          .fc .fc-daygrid-day-frame{min-height:100px}
          .fc .fc-daygrid-event{border-radius:5px!important;padding:0!important;margin:0 4px 3px 4px!important;cursor:pointer}
          .fc .fc-event-main{display:flex!important;align-items:center!important;gap:5px!important;padding:3px 7px!important;overflow:hidden!important;color:#000!important}
          .fc .fc-event-time{font-size:11px!important;font-weight:700!important;white-space:nowrap!important;flex-shrink:0!important;color:#000!important}
          .fc .fc-event-title{font-size:11px!important;font-weight:600!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;flex:1!important;min-width:0!important;color:#000!important}
          .fc .fc-timegrid-event{border-radius:5px!important;cursor:pointer}
          .fc .fc-timegrid-slot-label-cushion{font-size:11px;color:#9ca3af}
        `}</style>
        {loading ? (
          <div className="p-4 animate-pulse space-y-1">
            {[...Array(5)].map((_, row) => (
              <div key={row} className="grid grid-cols-7 gap-1">
                {[...Array(7)].map((_, col) => (
                  <div
                    key={col}
                    className="min-h-20 rounded-md border border-gray-100 bg-gray-50"
                  />
                ))}
              </div>
            ))}
          </div>
        ) : (
          <FullCalendar
            ref={calendarRef}
            plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
            initialView={currentView}
            headerToolbar={false}
            events={calendarEvents}
            height="auto"
            dayMaxEvents={3}
            eventTimeFormat={{
              hour: "numeric",
              minute: "2-digit",
              hour12: true,
            }}
            displayEventTime={true}
            selectable={false}
            datesSet={({ view }) => setTitle(view.title)}
            eventClick={({ event }) => {
              const apt = appointments.find((a) => a.id === event.id);
              if (apt) onEventClick(apt);
            }}
            dateClick={({ dateStr }) => onDateClick(dateStr)}
          />
        )}
      </div>
    </div>
  );
}
