"use client";
import {
  AppointmentView,
  getStatusStyle,
} from "@/app/receptionist/appointment/types";
type Variant = "cards" | "list";
type Props = {
  variant: Variant;
  appointments: AppointmentView[];
  selectedDate: string | null;
  loading: boolean;
  onAppointmentClick: (apt: AppointmentView) => void;
  onClearDate: () => void;
  onAddClick: () => void;
};
function fmt(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
function fmtTime(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}
function fmtDate(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
  });
}
function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}
function fmtType(t?: string | null) {
  if (!t) return "";
  return t
    .replace(/[_-]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

function Header({
  title,
  sub,
  selectedDate,
  onClear,
}: {
  title: string;
  sub?: string;
  selectedDate: string | null;
  onClear: () => void;
}) {
  return (
    <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center">
          <svg
            className="w-4 h-4 text-gray-500"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
        </div>
        <div>
          <h2 className="text-sm font-semibold text-gray-800">{title}</h2>
          {sub && <p className="text-xs text-gray-400">{sub}</p>}
        </div>
      </div>
      {selectedDate && (
        <button
          onClick={onClear}
          className="text-xs text-gray-400 hover:text-gray-600 px-2 py-1 rounded-lg hover:bg-gray-50"
        >
          Clear
        </button>
      )}
    </div>
  );
}

function Empty({ selectedDate }: { selectedDate: string | null }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="w-12 h-12 rounded-full bg-gray-50 flex items-center justify-center mb-3">
        <svg
          className="w-6 h-6 text-gray-300"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.5}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 9v7.5"
          />
        </svg>
      </div>
      <p className="text-sm font-medium text-gray-400">
        {selectedDate ? "No appointments this day" : "No upcoming appointments"}
      </p>
    </div>
  );
}

function AddBtn({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center justify-center gap-2 py-3 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition-colors"
    >
      <svg
        className="w-4 h-4"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2.5}
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
      </svg>
      Add Appointment
    </button>
  );
}

function Cards({
  appointments,
  selectedDate,
  loading,
  onAppointmentClick,
  onClearDate,
  onAddClick,
}: Omit<Props, "variant">) {
  const title = selectedDate
    ? new Date(selectedDate + "T00:00:00").toLocaleDateString("en-US", {
        weekday: "short",
        month: "long",
        day: "numeric",
      })
    : "Upcoming Appointments";
  return (
    <div className="w-full flex flex-col gap-3">
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <Header
          title={title}
          sub={!selectedDate ? "Showing up to 8 upcoming" : undefined}
          selectedDate={selectedDate}
          onClear={onClearDate}
        />
        {loading && (
          <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[...Array(6)].map((_, i) => (
              <div
                key={i}
                className="animate-pulse bg-gray-50 rounded-xl h-36 border border-gray-100"
              />
            ))}
          </div>
        )}
        {!loading && appointments.length === 0 && (
          <Empty selectedDate={selectedDate} />
        )}
        {!loading && appointments.length > 0 && (
          <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
            {appointments.map((apt) => {
              const s = getStatusStyle(apt.status);
              return (
                <button
                  key={apt.id}
                  onClick={() => onAppointmentClick(apt)}
                  className="text-left bg-white border border-gray-200 rounded-xl p-3.5 hover:border-gray-300 hover:shadow-sm active:scale-[0.98] transition-all focus:outline-none"
                >
                  <div className="flex items-start justify-between gap-1 mb-2.5">
                    <div
                      style={{ background: "#f3f4f6", color: "#374151" }}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                    >
                      {initials(apt.patient)}
                    </div>
                    <span
                      className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${s.bg} ${s.text}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
                      {s.label}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-gray-800 truncate mb-1">
                    {apt.patient}
                  </p>
                  <p className="text-sm font-bold text-gray-800 tabular-nums">
                    {fmtTime(apt.time)}
                  </p>
                  {!selectedDate && (
                    <p className="text-[11px] text-gray-400 mt-0.5">
                      {fmtDate(apt.time)}
                    </p>
                  )}
                  <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                    {apt.type && (
                      <span className="text-[10px] bg-gray-50 text-gray-500 px-1.5 py-0.5 rounded-md border border-gray-100">
                        {fmtType(apt.type)}
                      </span>
                    )}
                    {apt.duration && (
                      <span className="text-[10px] text-gray-400">
                        {apt.duration}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
        {!loading && appointments.length > 0 && (
          <div className="px-4 py-2.5 border-t border-gray-100">
            <p className="text-xs text-gray-400">
              {selectedDate
                ? `${appointments.length} appointment${appointments.length !== 1 ? "s" : ""} on this day`
                : `${appointments.length} upcoming appointment${appointments.length !== 1 ? "s" : ""}`}
            </p>
          </div>
        )}
      </div>
      <AddBtn onClick={onAddClick} />
    </div>
  );
}

function List({
  appointments,
  selectedDate,
  loading,
  onAppointmentClick,
  onClearDate,
  onAddClick,
}: Omit<Props, "variant">) {
  const title = selectedDate
    ? new Date(selectedDate + "T00:00:00").toLocaleDateString("en-US", {
        weekday: "short",
        month: "long",
        day: "numeric",
      })
    : "Upcoming Appointments";
  return (
    <div className="w-80 flex-shrink-0 flex flex-col gap-3">
      <div className="bg-white border border-gray-200 rounded-xl flex flex-col overflow-hidden">
        <Header
          title={title}
          sub={!selectedDate ? "Showing up to 8 upcoming" : undefined}
          selectedDate={selectedDate}
          onClear={onClearDate}
        />
        <div className="overflow-y-auto max-h-[520px]">
          {loading ? (
            <div className="p-3 space-y-2">
              {[...Array(3)].map((_, i) => (
                <div
                  key={i}
                  className="animate-pulse rounded-xl border border-gray-100 p-4 h-16"
                />
              ))}
            </div>
          ) : appointments.length === 0 ? (
            <Empty selectedDate={selectedDate} />
          ) : (
            <ul className="divide-y divide-gray-50">
              {appointments.map((apt) => {
                const s = getStatusStyle(apt.status);
                return (
                  <li
                    key={apt.id}
                    onClick={() => onAppointmentClick(apt)}
                    className="px-4 py-4 cursor-pointer hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <div
                        style={{ background: "#f3f4f6", color: "#374151" }}
                        className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                      >
                        {initials(apt.patient)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[15px] font-bold text-gray-900 truncate">
                            {apt.patient}
                          </p>
                          <span
                            className={`flex-shrink-0 flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold ${s.bg} ${s.text}`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${s.dot}`}
                            />
                            {s.label}
                          </span>
                        </div>
                        <p className="mt-1 text-[13px] font-semibold text-gray-600 tabular-nums">
                          {fmt(apt.time)}
                        </p>
                        <div className="mt-1.5 flex items-center gap-2 text-xs">
                          {apt.type && (
                            <span className="rounded-md border border-gray-200 bg-gray-50 px-2 py-0.5 font-semibold text-gray-700">
                              {fmtType(apt.type)}
                            </span>
                          )}
                          {apt.duration && (
                            <span className="rounded-md border border-gray-100 bg-white px-2 py-0.5 font-medium text-gray-500">
                              {apt.duration}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        {!loading && appointments.length > 0 && (
          <div className="px-4 py-2.5 border-t border-gray-100">
            <p className="text-xs text-gray-400">
              {selectedDate
                ? `${appointments.length} appointment${appointments.length !== 1 ? "s" : ""} on this day`
                : `${appointments.length} upcoming appointment${appointments.length !== 1 ? "s" : ""}`}
            </p>
          </div>
        )}
      </div>
      <AddBtn onClick={onAddClick} />
    </div>
  );
}

export default function AppointmentSidebar({ variant, ...props }: Props) {
  return variant === "cards" ? <Cards {...props} /> : <List {...props} />;
}
