"use client";

import { AppointmentView } from "../types";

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

// ── Formatters ────────────────────────────────────────────────────────────────

function formatFull(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatTimeOnly(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDateOnly(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function getInitials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

function formatAppointmentType(type?: string | null) {
  if (!type) return "";
  return type
    .replace(/[_-]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

// ── Status styles (inline hex, no Tailwind color classes) ─────────────────────

const STATUS_HEX: Record<
  string,
  { bg: string; text: string; dot: string; label: string }
> = {
  confirmed: {
    bg: "#dcfce7",
    text: "#14532d",
    dot: "#059669",
    label: "Confirmed",
  },
  pending: { bg: "#fef9c3", text: "#713f12", dot: "#d97706", label: "Pending" },
  cancelled: {
    bg: "#fee2e2",
    text: "#7f1d1d",
    dot: "#dc2626",
    label: "Cancelled",
  },
  default: {
    bg: "#f1f5f9",
    text: "#334155",
    dot: "#94a3b8",
    label: "Scheduled",
  },
};

function statusStyle(status: string) {
  return STATUS_HEX[status?.toLowerCase()] ?? STATUS_HEX.default;
}

// ── Shared pieces ─────────────────────────────────────────────────────────────

function SectionHeader({
  title,
  subtitle,
  selectedDate,
  onClearDate,
}: {
  title: string;
  subtitle?: string;
  selectedDate: string | null;
  onClearDate: () => void;
}) {
  return (
    <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
      <div className="flex items-center gap-2">
        {/* Plain white icon box */}
        <div className="w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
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
          <h2 className="text-sm font-semibold text-gray-800 leading-tight">
            {title}
          </h2>
          {subtitle && <p className="text-xs text-gray-400">{subtitle}</p>}
        </div>
      </div>
      {selectedDate && (
        <button
          onClick={onClearDate}
          className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600
                     transition-colors px-2 py-1 rounded-lg hover:bg-gray-50"
        >
          <svg
            className="w-3 h-3"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
          Clear
        </button>
      )}
    </div>
  );
}

function SectionFooter({
  count,
  selectedDate,
}: {
  count: number;
  selectedDate: string | null;
}) {
  return (
    <div className="px-4 py-2.5 border-t border-gray-100 bg-white">
      <p className="text-xs text-gray-400">
        {count} appointment{count !== 1 ? "s" : ""}
        {selectedDate ? " on this day" : " upcoming"}
      </p>
    </div>
  );
}

function EmptyState({ selectedDate }: { selectedDate: string | null }) {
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
      <p className="text-xs text-gray-300 mt-1">
        {selectedDate
          ? "Try selecting another date"
          : "Schedule one using the button below"}
      </p>
    </div>
  );
}

function AddButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center justify-center gap-2 py-3 bg-emerald-600
                 hover:bg-emerald-700 active:bg-emerald-800 text-white text-sm
                 font-semibold rounded-xl transition-colors"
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

// ── Cards view (tablet) ───────────────────────────────────────────────────────

function CardsView({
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
        <SectionHeader
          title={title}
          subtitle={!selectedDate ? "Next 8 scheduled" : undefined}
          selectedDate={selectedDate}
          onClearDate={onClearDate}
        />

        {/* Skeleton */}
        {loading && (
          <div className="p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {[...Array(8)].map((_, i) => (
              <div
                key={i}
                className="animate-pulse bg-gray-50 rounded-xl h-36 border border-gray-100"
              />
            ))}
          </div>
        )}

        {!loading && appointments.length === 0 && (
          <EmptyState selectedDate={selectedDate} />
        )}

        {/* Cards grid */}
        {!loading && appointments.length > 0 && (
          <div className="p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {appointments.map((apt) => {
              const s = statusStyle(apt.status);
              const initials = getInitials(apt.patient);

              return (
                <button
                  key={apt.id}
                  onClick={() => onAppointmentClick(apt)}
                  className="group text-left bg-white border border-gray-200 rounded-xl p-3.5
                             hover:border-gray-300 hover:shadow-sm
                             active:scale-[0.98] transition-all duration-150
                             focus:outline-none focus:ring-2 focus:ring-gray-300 focus:ring-offset-1"
                >
                  {/* Avatar + status badge */}
                  <div className="flex items-start justify-between gap-1 mb-2.5">
                    {/* Plain gray avatar */}
                    <div
                      style={{ background: "#f3f4f6", color: "#374151" }}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                    >
                      {initials}
                    </div>
                    {/* Status badge */}
                    <span
                      style={{ background: s.bg, color: s.text }}
                      className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold"
                    >
                      <span
                        style={{ background: s.dot }}
                        className="w-1.5 h-1.5 rounded-full"
                      />
                      {s.label}
                    </span>
                  </div>

                  {/* Patient name */}
                  <p className="text-xs font-semibold text-gray-800 truncate leading-snug mb-1">
                    {apt.patient}
                  </p>

                  {/* Time */}
                  <p className="text-sm font-bold text-gray-800 tabular-nums leading-tight">
                    {formatTimeOnly(apt.time)}
                  </p>

                  {/* Date */}
                  {!selectedDate && (
                    <p className="text-[11px] text-gray-400 font-medium mt-0.5">
                      {formatDateOnly(apt.time)}
                    </p>
                  )}

                  {/* Type + duration */}
                  <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                    {apt.type && (
                      <span
                        className="text-[10px] bg-gray-50 text-gray-500 px-1.5 py-0.5
                                       rounded-md border border-gray-100"
                      >
                        {formatAppointmentType(apt.type)}
                      </span>
                    )}
                    {apt.duration && (
                      <span className="text-[10px] text-gray-400 font-medium">
                        {apt.duration}
                      </span>
                    )}
                  </div>

                  {/* Notes */}
                  {apt.notes && (
                    <p className="text-[10px] text-gray-400 mt-1.5 line-clamp-1 leading-snug">
                      {apt.notes}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {!loading && appointments.length > 0 && (
          <SectionFooter
            count={appointments.length}
            selectedDate={selectedDate}
          />
        )}
      </div>

      <AddButton onClick={onAddClick} />
    </div>
  );
}

// ── List view (desktop) ───────────────────────────────────────────────────────

function ListView({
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
        <SectionHeader
          title={title}
          subtitle={!selectedDate ? "Next 8 scheduled" : undefined}
          selectedDate={selectedDate}
          onClearDate={onClearDate}
        />

        <div className="overflow-y-auto max-h-[520px]">
          {loading ? (
            <div className="p-3 space-y-2">
              {[...Array(3)].map((_, i) => (
                <div
                  key={i}
                  className="animate-pulse rounded-xl border border-gray-100 p-4"
                >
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
            <EmptyState selectedDate={selectedDate} />
          ) : (
            <ul className="divide-y divide-gray-50">
              {appointments.map((apt) => {
                const s = statusStyle(apt.status);
                const initials = getInitials(apt.patient);
                return (
                  <li
                    key={apt.id}
                    onClick={() => onAppointmentClick(apt)}
                    className="group px-4 py-4 cursor-pointer hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      {/* Plain gray avatar */}
                      <div
                        style={{ background: "#f3f4f6", color: "#374151" }}
                        className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                      >
                        {initials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[15px] font-bold text-gray-900 truncate leading-tight">
                            {apt.patient}
                          </p>
                          {/* Status badge */}
                          <span
                            style={{ background: s.bg, color: s.text }}
                            className="flex-shrink-0 flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold"
                          >
                            <span
                              style={{ background: s.dot }}
                              className="w-1.5 h-1.5 rounded-full"
                            />
                            {s.label}
                          </span>
                        </div>

                        <p className="mt-1 text-[13px] font-semibold text-gray-600 tabular-nums leading-tight">
                          {formatFull(apt.time)}
                        </p>

                        <div className="mt-1.5 flex items-center gap-2 text-xs">
                          {apt.type && (
                            <span className="max-w-[140px] truncate rounded-md border border-gray-200 bg-gray-50 px-2 py-0.5 font-semibold text-gray-700">
                              {formatAppointmentType(apt.type)}
                            </span>
                          )}
                          {apt.duration && (
                            <span className="rounded-md border border-gray-100 bg-white px-2 py-0.5 font-medium text-gray-500">
                              {apt.duration}
                            </span>
                          )}
                        </div>

                        {apt.notes && (
                          <p className="mt-1.5 text-xs text-gray-400 truncate leading-snug">
                            {apt.notes}
                          </p>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {!loading && appointments.length > 0 && (
          <SectionFooter
            count={appointments.length}
            selectedDate={selectedDate}
          />
        )}
      </div>

      <AddButton onClick={onAddClick} />
    </div>
  );
}

// ── Export ────────────────────────────────────────────────────────────────────

export default function AppointmentSidebar({ variant, ...props }: Props) {
  return variant === "cards" ? (
    <CardsView {...props} />
  ) : (
    <ListView {...props} />
  );
}
