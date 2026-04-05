"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatLabel, getStatusStyle } from "@/app/doctor/appointment/types";

type SearchMode = "name" | "date";

type AppointmentResult = {
  appointment_id: string;
  patient_id: string;
  patient_name: string;
  appointment_date: string;
  appointment_time: string;
  type: string;
  status: string;
  reason: string | null;
};

const AVATAR_COLORS = [
  "bg-emerald-100 text-emerald-700",
  "bg-blue-100 text-blue-700",
  "bg-violet-100 text-violet-700",
  "bg-amber-100 text-amber-700",
  "bg-rose-100 text-rose-700",
];

function Avatar({ name }: { name: string }) {
  const initials = name
    .split(" ")
    .map((w) => w[0] ?? "")
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const color = AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length];
  return (
    <span
      className={`w-9 h-9 ${color} rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0`}
    >
      {initials}
    </span>
  );
}

function formatTime(time: string) {
  const [h = 0, m = 0] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

function formatDate(date: string) {
  return new Date(date + "T00:00:00").toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export default function AppointmentSearchBar() {
  const [mode, setMode] = useState<SearchMode>("name");
  const [query, setQuery] = useState("");
  const [date, setDate] = useState("");
  const [results, setResults] = useState<AppointmentResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(-1);
  const [error, setError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Close on outside click
  useEffect(() => {
    const fn = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
        setFocused(-1);
      }
    };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, []);

  // Scroll focused item
  useEffect(() => {
    if (focused >= 0 && listRef.current)
      (listRef.current.children[focused] as HTMLElement)?.scrollIntoView({
        block: "nearest",
      });
  }, [focused]);

  // ⌘K shortcut
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        (mode === "name" ? inputRef : dateRef).current?.focus();
      }
    };
    document.addEventListener("keydown", fn);
    return () => document.removeEventListener("keydown", fn);
  }, [mode]);

  // Reset on mode change
  useEffect(() => {
    setQuery("");
    setDate("");
    setResults([]);
    setOpen(false);
    setError(null);
    setFocused(-1);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setTimeout(
      () => (mode === "name" ? inputRef : dateRef).current?.focus(),
      50,
    );
  }, [mode]);

  // ── search by name ─────────────────────────────────────────────────────────
  const searchByName = useCallback(async (q: string) => {
    const t = q.trim();
    if (!t) {
      setResults([]);
      setOpen(false);
      setError(null);
      return;
    }

    setLoading(true);
    setOpen(true);
    setError(null);
    try {
      const { data: patients, error: pErr } = await supabase
        .from("patients")
        .select("patient_id, first_name, last_name")
        .or(`first_name.ilike.%${t}%,last_name.ilike.%${t}%`)
        .limit(10);

      if (pErr) throw new Error(pErr.message);
      if (!patients?.length) {
        setResults([]);
        return;
      }

      const ids = patients.map((p: any) => p.patient_id);
      const { data: apts, error: aErr } = await supabase
        .from("appointments")
        .select(
          "appointment_id, patient_id, appointment_date, appointment_time, type, status, reason",
        )
        .in("patient_id", ids)
        .order("appointment_date", { ascending: true })
        .order("appointment_time", { ascending: true })
        .limit(20);

      if (aErr) throw new Error(aErr.message);

      const pMap: Record<string, string> = {};
      patients.forEach((p: any) => {
        pMap[p.patient_id] = `${p.first_name} ${p.last_name}`;
      });

      setResults(
        (apts ?? []).map((a: any) => ({
          appointment_id: a.appointment_id,
          patient_id: a.patient_id,
          patient_name: pMap[a.patient_id] ?? "Unknown",
          appointment_date: a.appointment_date,
          appointment_time: a.appointment_time,
          type: a.type ?? "",
          status: a.status ?? "",
          reason: a.reason ?? null,
        })),
      );
    } catch (err: any) {
      console.error("[Search]", err);
      setError(err.message);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // ── search by date ─────────────────────────────────────────────────────────
  const searchByDate = useCallback(async (d: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      setResults([]);
      setOpen(false);
      return;
    }

    setLoading(true);
    setOpen(true);
    setError(null);
    try {
      const { data: apts, error: aErr } = await supabase
        .from("appointments")
        .select(
          "appointment_id, patient_id, appointment_date, appointment_time, type, status, reason",
        )
        .eq("appointment_date", d)
        .order("appointment_time", { ascending: true })
        .limit(20);

      if (aErr) throw new Error(aErr.message);
      if (!apts?.length) {
        setResults([]);
        return;
      }

      const ids = [...new Set(apts.map((a: any) => a.patient_id))];
      const { data: patients } = await supabase
        .from("patients")
        .select("patient_id, first_name, last_name")
        .in("patient_id", ids);

      const pMap: Record<string, string> = {};
      (patients ?? []).forEach((p: any) => {
        pMap[p.patient_id] = `${p.first_name} ${p.last_name}`;
      });

      setResults(
        apts.map((a: any) => ({
          appointment_id: a.appointment_id,
          patient_id: a.patient_id,
          patient_name: pMap[a.patient_id] ?? "Unknown",
          appointment_date: a.appointment_date,
          appointment_time: a.appointment_time,
          type: a.type ?? "",
          status: a.status ?? "",
          reason: a.reason ?? null,
        })),
      );
    } catch (err: any) {
      console.error("[Search]", err);
      setError(err.message);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const q = e.target.value;
    setQuery(q);
    setFocused(-1);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => searchByName(q), 300);
  };

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const d = e.target.value;
    setDate(d);
    setFocused(-1);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => searchByDate(d), 200);
  };

  const handleClear = () => {
    setQuery("");
    setDate("");
    setResults([]);
    setOpen(false);
    setError(null);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    (mode === "name" ? inputRef : dateRef).current?.focus();
  };

  const handleSelect = (r: AppointmentResult) => {
    setOpen(false);
    setQuery("");
    setDate("");
    setResults([]);
    window.location.href = `/receptionist/patients/${r.patient_id}`;
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocused((f) => Math.min(f + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocused((f) => Math.max(f - 1, -1));
    } else if (e.key === "Enter" && focused >= 0) {
      e.preventDefault();
      handleSelect(results[focused]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const hasInput = mode === "name" ? query.trim().length > 0 : date.length > 0;

  return (
    <div
      ref={containerRef}
      className="relative w-full max-w-sm"
      onKeyDown={handleKeyDown}
    >
      {/* ── Input box ── */}
      <div
        className={`bg-white border rounded-xl transition-all overflow-hidden ${
          open
            ? "border-gray-300 shadow-sm"
            : "border-gray-200 hover:border-gray-300"
        }`}
      >
        {/* Tabs */}
        <div className="flex border-b border-gray-100">
          {(["name", "date"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold transition-colors ${
                mode === m
                  ? "text-emerald-600 border-b-2 border-emerald-500 bg-emerald-50/50"
                  : "text-gray-400 hover:text-gray-600"
              }`}
            >
              {m === "name" ? (
                <>
                  <svg
                    className="w-3 h-3"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                    />
                  </svg>
                  By Name
                </>
              ) : (
                <>
                  <svg
                    className="w-3 h-3"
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
                  By Date
                </>
              )}
            </button>
          ))}
        </div>

        {/* Input */}
        <div className="flex items-center gap-2 px-3 py-2">
          {loading ? (
            <svg
              className="w-4 h-4 text-emerald-500 animate-spin flex-shrink-0"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8v8H4z"
              />
            </svg>
          ) : (
            <svg
              className="w-4 h-4 text-gray-400 flex-shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          )}

          {mode === "name" ? (
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={handleNameChange}
              onFocus={() => {
                if (query.trim()) setOpen(true);
              }}
              placeholder="Search appointments by patient name..."
              autoComplete="off"
              spellCheck={false}
              className="flex-1 text-sm bg-transparent focus:outline-none placeholder:text-gray-400 text-gray-800 min-w-0"
            />
          ) : (
            <input
              ref={dateRef}
              type="date"
              value={date}
              onChange={handleDateChange}
              onFocus={() => {
                if (date) setOpen(true);
              }}
              className="flex-1 text-sm bg-transparent focus:outline-none text-gray-800 min-w-0"
            />
          )}

          {hasInput ? (
            <button
              type="button"
              onClick={handleClear}
              className="text-gray-400 hover:text-gray-600 transition flex-shrink-0"
            >
              <svg
                className="w-3.5 h-3.5"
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
            </button>
          ) : (
            <kbd className="hidden sm:flex items-center px-1.5 py-0.5 text-[10px] text-gray-400 bg-gray-100 border border-gray-200 rounded font-mono">
              ⌘K
            </kbd>
          )}
        </div>
      </div>

      {/* ── Dropdown ── */}
      {open && (
        <div className="absolute z-[9999] top-full mt-2 left-0 w-full min-w-[340px] bg-white border border-gray-200 rounded-xl shadow-2xl overflow-hidden">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
            <span className="text-xs font-medium text-gray-400">
              {loading
                ? "Searching…"
                : error
                  ? "Error occurred"
                  : `${results.length} appointment${results.length !== 1 ? "s" : ""} found`}
            </span>
            <span className="text-xs text-gray-300 hidden sm:block">
              ↑↓ · Enter
            </span>
          </div>

          <ul
            ref={listRef}
            className="max-h-[360px] overflow-y-auto divide-y divide-gray-50"
          >
            {loading &&
              [1, 2, 3].map((i) => (
                <li key={i} className="px-4 py-3 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-gray-100 animate-pulse flex-shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 bg-gray-100 rounded animate-pulse w-2/5" />
                    <div className="h-3 bg-gray-100 rounded animate-pulse w-3/5" />
                  </div>
                  <div className="w-16 h-5 bg-gray-100 rounded-full animate-pulse" />
                </li>
              ))}

            {!loading && error && (
              <li className="px-4 py-6 text-center">
                <svg
                  className="w-8 h-8 text-red-200 mx-auto mb-2"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.5}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
                  />
                </svg>
                <p className="text-sm font-medium text-red-400">
                  Search failed
                </p>
                <p className="text-xs text-gray-400 mt-1 px-4 break-words">
                  {error}
                </p>
              </li>
            )}

            {!loading && !error && results.length === 0 && (
              <li className="px-4 py-8 text-center">
                <svg
                  className="w-10 h-10 text-gray-200 mx-auto mb-2"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.5}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
                <p className="text-sm text-gray-400">
                  {mode === "date"
                    ? "No appointments on this date"
                    : "No appointments found"}
                </p>
                <p className="text-xs text-gray-300 mt-0.5">
                  {mode === "date"
                    ? "Try a different date"
                    : "Try a different name"}
                </p>
              </li>
            )}

            {!loading &&
              !error &&
              results.map((r, idx) => {
                const sc = getStatusStyle(r.status);
                return (
                  <li
                    key={r.appointment_id}
                    onClick={() => handleSelect(r)}
                    className={`px-4 py-3 flex items-center gap-3 cursor-pointer transition-colors
                    ${idx === focused ? "bg-emerald-50" : "hover:bg-gray-50"}`}
                  >
                    <Avatar name={r.patient_name} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-800 truncate">
                        {r.patient_name}
                      </p>
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        <span
                          className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${sc.dot}`}
                        />
                        <span className="text-xs text-gray-500">
                          {formatDate(r.appointment_date)}
                        </span>
                        <span className="text-xs text-gray-300">·</span>
                        <span className="text-xs text-gray-500">
                          {formatTime(r.appointment_time)}
                        </span>
                        <span className="text-xs text-gray-300">·</span>
                        <span className="text-xs text-gray-400">
                          {formatLabel(r.type)}
                        </span>
                      </div>
                      {r.reason && (
                        <p className="text-xs text-gray-400 mt-0.5 truncate">
                          {r.reason}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${sc.bg} ${sc.text}`}
                      >
                        {formatLabel(r.status)}
                      </span>
                      <svg
                        className="w-3.5 h-3.5 text-gray-300"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                    </div>
                  </li>
                );
              })}
          </ul>

          {!loading && !error && results.length > 0 && (
            <div className="px-4 py-2 bg-gray-50 border-t border-gray-100">
              <p className="text-xs text-gray-400">
                Click to view patient profile
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
