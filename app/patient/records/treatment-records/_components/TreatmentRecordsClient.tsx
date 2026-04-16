"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";

export type TreatmentRecordView = {
  treatmentId: string;
  displayId: string | null;
  treatmentName: string | null;
  description: string | null;
  toothCodes: string[];
  surfaces: string[];
  cost: number | null;
  durationMinutes: number | null;
  notes: string | null;
  performedAt: string | null;
  appointmentDisplayId: string | null;
  appointmentType: string | null;
  appointmentDate: string | null;
  appointmentTime: string | null;
  appointmentDurationMinutes: number | null;
  doctorName: string;
};

type Props = {
  patientId: string;
  initialRows: TreatmentRecordView[];
};

type TreatmentRow = {
  treatment_id: string;
  display_id: string | null;
  treatment_name: string | null;
  description: string | null;
  tooth_codes: string[] | null;
  surfaces: string[] | null;
  cost: number | null;
  duration_minutes: number | null;
  notes: string | null;
  performed_at: string | null;
  appointments:
    | {
        display_id: string | null;
        appointment_date: string | null;
        appointment_time: string | null;
        duration_minutes: number | null;
        type: string | null;
      }
    | Array<{
        display_id: string | null;
        appointment_date: string | null;
        appointment_time: string | null;
        duration_minutes: number | null;
        type: string | null;
      }>
    | null;
  doctors:
    | {
        first_name: string | null;
        last_name: string | null;
      }
    | Array<{
        first_name: string | null;
        last_name: string | null;
      }>
    | null;
};

const PATIENT_TREATMENT_RECORDS_CACHE_TTL_MS = 60_000;
const PATIENT_TREATMENT_RECORDS_CACHE_INVALIDATED_KEY =
  "patient-treatment-records-cache-invalidated";

let patientTreatmentRecordsCache: Record<
  string,
  {
    rows: TreatmentRecordView[];
    fetchedAt: number;
  }
> = {};

let patientTreatmentRecordsInFlight: Record<
  string,
  Promise<TreatmentRecordView[]>
> = {};

const PAGE_SIZE = 6;

const getSingleRelation = <T,>(
  relation: T | T[] | null | undefined,
): T | null => {
  if (!relation) return null;
  return Array.isArray(relation) ? (relation[0] ?? null) : relation;
};

const mergePatientTreatmentRecordsCache = (
  patientId: string,
  rows: TreatmentRecordView[],
) => {
  patientTreatmentRecordsCache[patientId] = {
    rows,
    fetchedAt: Date.now(),
  };
};

const isTreatmentRecordsCacheInvalidatedAfter = (fetchedAt: number) => {
  if (typeof window === "undefined") return false;

  const raw = localStorage.getItem(
    PATIENT_TREATMENT_RECORDS_CACHE_INVALIDATED_KEY,
  );
  const ts = raw ? Number(raw) : 0;
  return Number.isFinite(ts) && ts > fetchedAt;
};

async function fetchPatientTreatmentRows(
  patientId: string,
): Promise<TreatmentRecordView[]> {
  const { data, error } = await supabase
    .from("treatments")
    .select(
      `
      treatment_id,
      display_id,
      treatment_name,
      description,
      tooth_codes,
      surfaces,
      cost,
      duration_minutes,
      notes,
      performed_at,
      appointments (
        display_id,
        appointment_date,
        appointment_time,
        duration_minutes,
        type
      ),
      doctors (
        first_name,
        last_name
      )
    `,
    )
    .eq("patient_id", patientId)
    .order("performed_at", { ascending: false, nullsFirst: false });

  if (error) {
    throw new Error(error.message || "Failed to load treatment records.");
  }

  return ((data as TreatmentRow[] | null) ?? []).map((row) => {
    const appointment = getSingleRelation(row.appointments);
    const doctor = getSingleRelation(row.doctors);

    const doctorName = [doctor?.first_name, doctor?.last_name]
      .filter(Boolean)
      .join(" ");

    return {
      treatmentId: row.treatment_id,
      displayId: row.display_id,
      treatmentName: row.treatment_name,
      description: row.description,
      toothCodes: Array.isArray(row.tooth_codes) ? row.tooth_codes : [],
      surfaces: Array.isArray(row.surfaces) ? row.surfaces : [],
      cost: row.cost,
      durationMinutes: row.duration_minutes,
      notes: row.notes,
      performedAt: row.performed_at,
      appointmentDisplayId: appointment?.display_id ?? null,
      appointmentType: appointment?.type ?? null,
      appointmentDate: appointment?.appointment_date ?? null,
      appointmentTime: appointment?.appointment_time ?? null,
      appointmentDurationMinutes: appointment?.duration_minutes ?? null,
      doctorName,
    };
  }) as TreatmentRecordView[];
}

const formatCurrency = (value: number | null) => {
  if (typeof value !== "number") return "-";
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    maximumFractionDigits: 2,
  }).format(value);
};

const toTitleLabel = (value: string | null | undefined) => {
  const source = String(value || "").trim();
  if (!source) return "-";

  return source
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
};

const formatListLabel = (values: string[]) => {
  if (!Array.isArray(values) || values.length === 0) return "Not specified";
  return values.map((value) => toTitleLabel(value)).join(", ");
};

const formatWithFallback = (
  value: string | null | undefined,
  fallback: string,
) => {
  const source = String(value || "").trim();
  if (!source) return fallback;
  return toTitleLabel(source);
};

export default function TreatmentRecordsClient({
  patientId,
  initialRows,
}: Props) {
  const [rows, setRows] = useState<TreatmentRecordView[]>(initialRows);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const hasLoadedRowsRef = useRef(initialRows.length > 0);

  const applyRows = useCallback((nextRows: TreatmentRecordView[]) => {
    hasLoadedRowsRef.current = true;
    setRows(nextRows);
  }, []);

  const loadRows = useCallback(
    async ({ forceRefresh = false }: { forceRefresh?: boolean } = {}) => {
      const cacheEntry = patientTreatmentRecordsCache[patientId];
      const nowTs = Date.now();
      const hasFreshCache =
        !forceRefresh &&
        cacheEntry &&
        nowTs - cacheEntry.fetchedAt < PATIENT_TREATMENT_RECORDS_CACHE_TTL_MS &&
        !isTreatmentRecordsCacheInvalidatedAfter(cacheEntry.fetchedAt);

      if (hasFreshCache && cacheEntry) {
        applyRows(cacheEntry.rows);
        setLoadError(null);
        setLoading(false);
        return;
      }

      const shouldShowLoading = !hasLoadedRowsRef.current;
      if (shouldShowLoading) {
        setLoading(true);
      }
      setLoadError(null);

      try {
        if (!patientTreatmentRecordsInFlight[patientId]) {
          patientTreatmentRecordsInFlight[patientId] =
            fetchPatientTreatmentRows(patientId);
        }

        const freshRows = await patientTreatmentRecordsInFlight[patientId];
        mergePatientTreatmentRecordsCache(patientId, freshRows);
        applyRows(freshRows);
      } catch (fetchError) {
        const message =
          fetchError instanceof Error
            ? fetchError.message
            : "Failed to load treatment records.";
        setLoadError(message);
      } finally {
        delete patientTreatmentRecordsInFlight[patientId];
        if (shouldShowLoading) {
          setLoading(false);
        }
      }
    },
    [applyRows, patientId],
  );

  useEffect(() => {
    mergePatientTreatmentRecordsCache(patientId, initialRows);
    void loadRows();
  }, [initialRows, loadRows, patientId]);

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key !== PATIENT_TREATMENT_RECORDS_CACHE_INVALIDATED_KEY) {
        return;
      }

      delete patientTreatmentRecordsCache[patientId];
      delete patientTreatmentRecordsInFlight[patientId];
      void loadRows({ forceRefresh: true });
    };

    window.addEventListener("storage", handleStorageChange);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [loadRows, patientId]);

  const totalDuration = useMemo(
    () =>
      rows.reduce((sum, row) => {
        if (typeof row.durationMinutes !== "number") return sum;
        return sum + row.durationMinutes;
      }, 0),
    [rows],
  );

  const filteredRows = useMemo(() => {
    const fromTime = fromDate
      ? new Date(`${fromDate}T00:00:00`).getTime()
      : null;
    const toTime = toDate ? new Date(`${toDate}T23:59:59`).getTime() : null;

    return rows.filter((row) => {
      if (!row.performedAt) {
        if (fromTime || toTime) return false;
      } else {
        const performed = new Date(row.performedAt).getTime();
        if (Number.isNaN(performed)) {
          if (fromTime || toTime) return false;
        } else {
          if (fromTime && performed < fromTime) return false;
          if (toTime && performed > toTime) return false;
        }
      }

      return true;
    });
  }, [rows, fromDate, toDate]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const paginatedRows = filteredRows.slice(startIndex, startIndex + PAGE_SIZE);

  const clearFilters = () => {
    setFromDate("");
    setToDate("");
    setPage(1);
  };

  const onDateChange = (setter: (value: string) => void, value: string) => {
    setter(value);
    setPage(1);
  };

  return (
    <div className="w-full min-w-0 max-w-full space-y-4 overflow-x-hidden">
      {loading && rows.length === 0 ? (
        <div className="rounded-2xl border border-[#c8dbdd]/70 bg-white/80 p-4 text-xs text-slate-600 shadow-sm backdrop-blur sm:p-5">
          Loading treatment records...
        </div>
      ) : null}

      {loadError ? (
        <div className="rounded-2xl border-l-4 border-amber-400 bg-amber-50 p-4 text-xs text-amber-800 shadow-sm sm:p-5">
          {loadError}
        </div>
      ) : null}

      <div className="rounded-2xl border border-[#c8dbdd]/70 bg-white/80 p-4 shadow-sm backdrop-blur sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:items-end">
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.14em] text-[#045458]/70">
              From Date
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(event) =>
                onDateChange(setFromDate, event.target.value)
              }
              className="w-full rounded-xl border border-[#c8dbdd] bg-white px-3 py-2 text-sm text-slate-700 outline-none ring-[#8eb6b8] focus:ring-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.14em] text-[#045458]/70">
              To Date
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(event) => onDateChange(setToDate, event.target.value)}
              className="w-full rounded-xl border border-[#c8dbdd] bg-white px-3 py-2 text-sm text-slate-700 outline-none ring-[#8eb6b8] focus:ring-2"
            />
          </div>
          <div>
            <button
              type="button"
              onClick={clearFilters}
              className="w-full rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-200"
            >
              Clear Filters
            </button>
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Showing {filteredRows.length} treatment record
          {filteredRows.length === 1 ? "" : "s"}.
        </p>
      </div>

      {paginatedRows.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#c8dbdd] bg-white/60 p-8 text-center sm:p-12">
          <h3 className="text-sm font-bold text-slate-700 sm:text-base">
            No records for selected range
          </h3>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Try widening your date filters to find more treatment history.
          </p>
        </div>
      ) : (
        <>
          <div className="grid w-full min-w-0 grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2">
            {paginatedRows.map((row) => {
              const performedLabel = row.performedAt
                ? new Date(row.performedAt).toLocaleString("en-PH", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "Not recorded";

              const resolvedDurationMinutes =
                typeof row.durationMinutes === "number"
                  ? row.durationMinutes
                  : typeof row.appointmentDurationMinutes === "number"
                    ? row.appointmentDurationMinutes
                    : null;

              return (
                <div
                  key={row.treatmentId}
                  className="w-full min-w-0 max-w-full overflow-hidden rounded-[1.25rem] border border-[#c8dbdd]/80 bg-white/75 p-4 shadow-sm backdrop-blur-sm sm:p-5"
                >
                  <p className="min-w-0 break-all text-[10px] font-bold uppercase tracking-widest text-[#045458]/70">
                    {row.displayId || "Treatment"}
                  </p>
                  <h3 className="mt-1 break-words text-sm font-black leading-tight text-slate-900 sm:text-base">
                    {formatWithFallback(row.treatmentName, "Unnamed Procedure")}
                  </h3>

                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50/60 p-2.5 ring-1 ring-slate-100">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">
                        Cost
                      </p>
                      <p className="text-xs font-semibold text-slate-700">
                        {formatCurrency(row.cost)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">
                        Duration
                      </p>
                      <p className="text-xs font-semibold text-slate-700">
                        {typeof resolvedDurationMinutes === "number"
                          ? `${resolvedDurationMinutes} min`
                          : "Not recorded"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                    <p className="break-all">
                      <span className="font-semibold text-slate-700">
                        Appointment:
                      </span>{" "}
                      {row.appointmentDisplayId || "-"}
                    </p>
                    <p className="break-all">
                      <span className="font-semibold text-slate-700">
                        Appointment Type:
                      </span>{" "}
                      {toTitleLabel(row.appointmentType)}
                    </p>
                    <p className="break-words">
                      <span className="font-semibold text-slate-700">
                        Appointment Date:
                      </span>{" "}
                      {row.appointmentDate
                        ? new Date(row.appointmentDate).toLocaleDateString(
                            "en-PH",
                            {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            },
                          )
                        : "-"}
                    </p>
                    <p className="break-words">
                      <span className="font-semibold text-slate-700">
                        Appointment Time:
                      </span>{" "}
                      {row.appointmentTime || "-"}
                    </p>
                    <p className="break-words">
                      <span className="font-semibold text-slate-700">
                        Performed:
                      </span>{" "}
                      {performedLabel}
                    </p>
                    <p className="break-words">
                      <span className="font-semibold text-slate-700">
                        Doctor:
                      </span>{" "}
                      {row.doctorName || "-"}
                    </p>
                    <p className="break-words">
                      <span className="font-semibold text-slate-700">
                        Teeth:
                      </span>{" "}
                      {formatListLabel(row.toothCodes)}
                    </p>
                    <p className="break-words">
                      <span className="font-semibold text-slate-700">
                        Surfaces:
                      </span>{" "}
                      {formatListLabel(row.surfaces)}
                    </p>
                    <p className="break-words">
                      <span className="font-semibold text-slate-700">
                        Teeth Count:
                      </span>{" "}
                      {row.toothCodes.length}
                    </p>
                    <p className="break-words">
                      <span className="font-semibold text-slate-700">
                        Surface Count:
                      </span>{" "}
                      {row.surfaces.length}
                    </p>
                  </div>

                  {(row.description || row.notes) && (
                    <div className="mt-3 space-y-1.5 rounded-xl bg-white p-3 ring-1 ring-slate-100">
                      {row.description && (
                        <p className="break-all text-xs text-slate-600">
                          <span className="font-semibold text-slate-700">
                            Description:
                          </span>{" "}
                          {row.description}
                        </p>
                      )}
                      {row.notes && (
                        <p className="break-all text-xs text-slate-600">
                          <span className="font-semibold text-slate-700">
                            Notes:
                          </span>{" "}
                          {row.notes}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-[#c8dbdd]/70 bg-white/80 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between sm:text-sm">
            <p className="text-slate-600">
              Page {currentPage} of {totalPages}
            </p>
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <button
                type="button"
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                disabled={currentPage === 1}
                className="flex-1 rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() =>
                  setPage((value) => Math.min(totalPages, value + 1))
                }
                disabled={currentPage === totalPages}
                className="flex-1 rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
