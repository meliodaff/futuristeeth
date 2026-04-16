"use client";

import { useRef, useMemo, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import { AppointmentView, STATUS_STYLES, formatLabel } from "../types";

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

const LEGEND_ITEMS = [
  ...Object.entries(STATUS_STYLES).map(([key, style]) => ({
    key,
    label: formatLabel(key),
    color: style.event,
  })),
];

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

  // title is kept in sync exclusively via FullCalendar's datesSet callback
  const handleViewChange = (view: CalendarView) => {
    const api = getApi();
    if (!api) {
      onViewChange(view);
      return;
    }
    if (view === "timeGridDay" || view === "timeGridWeek") {
      api.changeView(view);
      api.today();
    } else {
      api.changeView(view);
    }
    onViewChange(view);
  };

  const handlePrev = () => getApi()?.prev();
  const handleNext = () => getApi()?.next();

  const calendarEvents = useMemo(
    () =>
      appointments.map((apt) => {
        const key = apt.status?.toLowerCase();
        const style = STATUS_STYLES[key] ?? STATUS_STYLES["scheduled"];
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
      {/* ── Toolbar ── */}
      <div className="flex flex-col gap-3 px-4 py-3 border-b border-gray-100">
        {/* Row 1: Nav + Title + View toggle */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          {/* ← Prev / Today / Next → */}
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrev}
              title="Previous"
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
                transition: "background 0.15s",
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.background = "#f9fafb")
              }
              onMouseLeave={(e) => (e.currentTarget.style.background = "#fff")}
            >
              ‹
            </button>

            <button
              onClick={handleNext}
              title="Next"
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
                transition: "background 0.15s",
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.background = "#f9fafb")
              }
              onMouseLeave={(e) => (e.currentTarget.style.background = "#fff")}
            >
              ›
            </button>

            {/* Current period title */}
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

          {/* Day / Week / Month toggle */}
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
                  borderRight:
                    i < VIEW_BUTTONS.length - 1 ? "1px solid #e5e7eb" : "none",
                  background: currentView === view ? "#2563eb" : "#ffffff",
                  color: currentView === view ? "#ffffff" : "#374151",
                  cursor: "pointer",
                  transition: "background 0.15s",
                  whiteSpace: "nowrap",
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Row 2: Legend */}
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
                  flexShrink: 0,
                }}
              />
              <span style={{ fontSize: 12, color: "#374151", fontWeight: 500 }}>
                {item.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Calendar body ── */}
      <div className="px-3 pb-3 pt-2 sm:px-4 sm:pb-4 sm:pt-3">
        <style>{`
          /* Hide FullCalendar's own toolbar title — we render it ourselves */
          .fc .fc-toolbar { display: none !important; }

          .fc td, .fc th { border-color: #e5e7eb !important; }
          .fc .fc-scrollgrid { border-color: #e5e7eb !important; }

          .fc .fc-col-header-cell { background: #f9fafb; }
          .fc .fc-col-header-cell-cushion {
            font-size: 12px; font-weight: 600; color: #0f172a;
            letter-spacing: 0.05em; text-transform: uppercase;
            text-decoration: none !important; padding: 10px 0; display: block;
          }

          .fc .fc-daygrid-day-number {
            font-size: 13px; font-weight: 500; color: #111827;
            text-decoration: none !important; padding: 6px 8px; line-height: 1;
          }
          .fc .fc-day-other .fc-daygrid-day-number { color: #0f172a !important; opacity: 0.38; }

          .fc .fc-day-today { background: #fff !important; }
          .fc .fc-day-today .fc-daygrid-day-number {
            background: #059669; color: #ffffff !important;
            border-radius: 50%; width: 26px; height: 26px;
            display: flex; align-items: center; justify-content: center;
            margin: 4px 6px; padding: 0; font-weight: 700;
          }

          /* Highlight selected date */
          ${
            selectedDate
              ? `
          .fc-day[data-date="${selectedDate}"] { background-color: #dbeafe !important; }
          .fc-day[data-date="${selectedDate}"] .fc-daygrid-day-frame { background-color: #dbeafe !important; }
          `
              : ""
          }

          .fc .fc-daygrid-day-frame { min-height: 100px; }

          .fc .fc-daygrid-event-harness { margin-bottom: 3px !important; }
          .fc .fc-daygrid-event {
            border-radius: 5px !important; padding: 0 !important;
            margin: 0 4px 3px 4px !important; cursor: pointer;
            white-space: nowrap !important; overflow: visible !important;
          }
          .fc .fc-daygrid-event:hover { filter: brightness(0.92); }
          .fc .fc-event-main {
            display: flex !important; align-items: center !important;
            gap: 5px !important; padding: 3px 7px !important; overflow: hidden !important;
          }
          .fc .fc-event-time {
            font-size: 11px !important; font-weight: 700 !important;
            white-space: nowrap !important; flex-shrink: 0 !important; color: #0f172a !important;
          }
          .fc .fc-event-title {
            font-size: 11px !important; font-weight: 600 !important;
            white-space: nowrap !important; overflow: hidden !important;
            text-overflow: ellipsis !important; flex: 1 !important;
            min-width: 0 !important; color: #0f172a !important;
          }
          .fc .fc-daygrid-more-link {
            font-size: 11px; font-weight: 600; color: #0f172a;
            margin-left: 6px; text-decoration: none;
          }
          .fc .fc-daygrid-more-link:hover { color: #0f172a; }
          .fc .fc-popover {
            border-color: #e5e7eb !important;
            box-shadow: 0 10px 25px rgba(15, 23, 42, 0.12) !important;
          }
          .fc .fc-popover-header {
            background: #f8fafc !important;
            color: #0f172a !important;
          }
          .fc .fc-popover-title,
          .fc .fc-popover-header .fc-popover-title,
          .fc .fc-popover-header .fc-popover-close,
          .fc .fc-more-popover .fc-popover-title,
          .fc .fc-more-popover .fc-popover-close {
            color: #0f172a !important;
          }
          .fc .fc-popover-body {
            background: #ffffff !important;
            color: #0f172a !important;
          }
          .fc .fc-popover-body .fc-daygrid-event,
          .fc .fc-popover-body .fc-daygrid-event .fc-event-title,
          .fc .fc-popover-body .fc-daygrid-event .fc-event-time {
            color: #0f172a !important;
          }
          .fc .fc-daygrid-day:hover .fc-daygrid-day-frame {
            background: rgba(5, 150, 105, 0.02);
          }
          .fc .fc-timegrid-event {
            border-radius: 5px !important; cursor: pointer;
          }
          .fc .fc-timegrid-event:hover { filter: brightness(0.92); }
          .fc .fc-timegrid-slot-label-cushion { font-size: 11px; color: #0f172a; }

          @media (max-width: 640px) {
            .fc .fc-col-header-cell-cushion { font-size: 10px; }
            .fc .fc-daygrid-day-number { font-size: 11px; }
            .fc .fc-daygrid-day-frame { min-height: 70px; }
            .fc .fc-event-time, .fc .fc-event-title { font-size: 10px !important; }
          }
        `}</style>

        {loading ? (
          <div className="p-3 sm:p-4 animate-pulse">
            <div className="grid grid-cols-7 gap-1 mb-2">
              {[...Array(7)].map((_, i) => (
                <div key={i} className="h-5 rounded bg-gray-200" />
              ))}
            </div>
            <div className="space-y-1">
              {[...Array(5)].map((_, row) => (
                <div key={row} className="grid grid-cols-7 gap-1">
                  {[...Array(7)].map((_, col) => (
                    <div
                      key={col}
                      className="min-h-18 sm:min-h-22.5 rounded-md border border-gray-100 p-1"
                    >
                      <div className="mb-1 ml-auto h-3 w-5 rounded bg-gray-200" />
                      {(row * 7 + col) % 3 === 0 && (
                        <div className="mb-1 h-4 w-full rounded-sm bg-gray-200" />
                      )}
                      {(row * 7 + col) % 5 === 0 && (
                        <div className="h-4 w-3/4 rounded-sm bg-gray-200" />
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <FullCalendar
            ref={calendarRef}
            plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
            initialView={currentView}
            headerToolbar={false} // hide FC toolbar — we built our own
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
            datesSet={({ view }) => setTitle(view.title)} // keep title in sync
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
