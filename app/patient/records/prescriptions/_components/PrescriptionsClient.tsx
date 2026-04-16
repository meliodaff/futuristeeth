"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";

export type PatientPrescriptionView = {
  prescriptionId: string;
  prescriptionDisplayId: string;
  medication: string;
  dosage: string;
  frequency: string;
  duration: string;
  quantity: string;
  instructions: string;
  notes: string;
  status: string;
  prescribedDate: string;
  appointmentDisplayId: string | null;
};

type PrescriptionRow = {
  prescription_id?: string | null;
  display_id?: string | null;
  patient_id?: string | null;
  appointment_id?: string | null;
  medication_name?: string | null;
  generic_name?: string | null;
  dosage?: string | null;
  frequency?: string | null;
  duration?: string | null;
  quantity?: number | string | null;
  instructions?: string | null;
  notes?: string | null;
  status?: string | null;
  prescribed_at?: string | null;
  appointments?:
    | {
        display_id?: string | null;
      }
    | Array<{
        display_id?: string | null;
      }>
    | null;
};

type AppointmentKeyRow = {
  appointment_id?: string | null;
};

type Props = {
  patientId: string;
  initialRows: PatientPrescriptionView[];
};

const PATIENT_PRESCRIPTIONS_CACHE_TTL_MS = 60_000;
const PATIENT_PRESCRIPTIONS_CACHE_INVALIDATED_KEY =
  "patient-prescriptions-cache-invalidated";

let patientPrescriptionsCache: Record<
  string,
  {
    rows: PatientPrescriptionView[];
    fetchedAt: number;
  }
> = {};

let patientPrescriptionsInFlight: Record<
  string,
  Promise<PatientPrescriptionView[]>
> = {};

const PAGE_SIZE = 6;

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

const normalizeValue = (value: unknown) => {
  if (value === null || value === undefined) return "";
  return String(value).trim();
};

const getSingleRelation = <T,>(
  relation: T | T[] | null | undefined,
): T | null => {
  if (!relation) return null;
  return Array.isArray(relation) ? (relation[0] ?? null) : relation;
};

const mergePatientPrescriptionsCache = (
  patientId: string,
  rows: PatientPrescriptionView[],
) => {
  patientPrescriptionsCache[patientId] = {
    rows,
    fetchedAt: Date.now(),
  };
};

const isPrescriptionsCacheInvalidatedAfter = (fetchedAt: number) => {
  if (typeof window === "undefined") return false;

  const raw = localStorage.getItem(PATIENT_PRESCRIPTIONS_CACHE_INVALIDATED_KEY);
  const ts = raw ? Number(raw) : 0;
  return Number.isFinite(ts) && ts > fetchedAt;
};

const toPrescriptionView = (row: PrescriptionRow): PatientPrescriptionView => {
  const appointment = getSingleRelation(row.appointments);

  const medication =
    normalizeValue(row.medication_name) ||
    normalizeValue(row.generic_name) ||
    "-";

  const dosage = normalizeValue(row.dosage) || "-";

  const quantityValue = row.quantity;
  const quantity =
    quantityValue === null || quantityValue === undefined
      ? "-"
      : String(quantityValue);

  return {
    prescriptionId: String(row.prescription_id || ""),
    prescriptionDisplayId:
      normalizeValue(row.display_id) || normalizeValue(row.prescription_id) ||
      "Prescription",
    medication,
    dosage,
    frequency: normalizeValue(row.frequency) || "-",
    duration: normalizeValue(row.duration) || "-",
    quantity,
    instructions: normalizeValue(row.instructions) || "-",
    notes: normalizeValue(row.notes) || "-",
    status: toTitleLabel(normalizeValue(row.status) || "active"),
    prescribedDate: normalizeValue(row.prescribed_at),
    appointmentDisplayId: appointment?.display_id
      ? String(appointment.display_id)
      : null,
  };
};

async function fetchPatientPrescriptions(
  patientId: string,
): Promise<PatientPrescriptionView[]> {
  const { data, error } = await supabase
    .from("prescriptions")
    .select(
      "prescription_id, display_id, patient_id, appointment_id, medication_name, generic_name, dosage, frequency, duration, quantity, instructions, status, prescribed_at, appointments(display_id), notes",
    )
    .eq("patient_id", patientId)
    .order("prescribed_at", { ascending: false, nullsFirst: false });

  if (error) {
    throw new Error(error.message || "Failed to load prescriptions.");
  }

  let rows = (data as PrescriptionRow[] | null) ?? [];

  if (rows.length === 0) {
    const { data: appointments } = await supabase
      .from("appointments")
      .select("appointment_id")
      .eq("patient_id", patientId)
      .order("appointment_date", { ascending: false });

    const appointmentIds = ((appointments as AppointmentKeyRow[] | null) ?? [])
      .map((row) => row.appointment_id)
      .filter((value): value is string => Boolean(value));

    if (appointmentIds.length > 0) {
      const fallback = await supabase
        .from("prescriptions")
        .select(
          "prescription_id, display_id, patient_id, appointment_id, medication_name, generic_name, dosage, frequency, duration, quantity, instructions, status, prescribed_at, appointments(display_id), notes",
        )
        .in("appointment_id", appointmentIds)
        .order("prescribed_at", { ascending: false, nullsFirst: false });

      if (fallback.error) {
        throw new Error(
          fallback.error.message || "Failed to load prescriptions.",
        );
      }

      rows = (fallback.data as PrescriptionRow[] | null) ?? [];
    }
  }

  const dedupedRows = rows.filter((row, index, arr) => {
    const rowId = String(row.prescription_id || "");
    if (!rowId) return true;
    return (
      arr.findIndex((item) => String(item.prescription_id || "") === rowId) ===
      index
    );
  });

  return dedupedRows.map(toPrescriptionView);
}

const getStatusBadgeClass = (status: string) => {
  const normalized = status.toLowerCase();
  if (normalized.includes("active")) {
    return "bg-blue-50 text-blue-700 ring-blue-200";
  }
  if (normalized.includes("completed")) {
    return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  }
  if (normalized.includes("cancel")) {
    return "bg-rose-50 text-rose-700 ring-rose-200";
  }
  return "bg-slate-100 text-slate-700 ring-slate-200";
};

export default function PrescriptionsClient({ patientId, initialRows }: Props) {
  const [rows, setRows] = useState<PatientPrescriptionView[]>(initialRows);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const hasLoadedRowsRef = useRef(initialRows.length > 0);

  const applyRows = useCallback((nextRows: PatientPrescriptionView[]) => {
    hasLoadedRowsRef.current = true;
    setRows(nextRows);
  }, []);

  const loadRows = useCallback(
    async ({ forceRefresh = false }: { forceRefresh?: boolean } = {}) => {
      const cacheEntry = patientPrescriptionsCache[patientId];
      const nowTs = Date.now();
      const hasFreshCache =
        !forceRefresh &&
        cacheEntry &&
        nowTs - cacheEntry.fetchedAt < PATIENT_PRESCRIPTIONS_CACHE_TTL_MS &&
        !isPrescriptionsCacheInvalidatedAfter(cacheEntry.fetchedAt);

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
        if (!patientPrescriptionsInFlight[patientId]) {
          patientPrescriptionsInFlight[patientId] =
            fetchPatientPrescriptions(patientId);
        }

        const freshRows = await patientPrescriptionsInFlight[patientId];
        mergePatientPrescriptionsCache(patientId, freshRows);
        applyRows(freshRows);
      } catch (fetchError) {
        const message =
          fetchError instanceof Error
            ? fetchError.message
            : "Failed to load prescriptions.";
        setLoadError(message);
      } finally {
        delete patientPrescriptionsInFlight[patientId];
        if (shouldShowLoading) {
          setLoading(false);
        }
      }
    },
    [applyRows, patientId],
  );

  useEffect(() => {
    mergePatientPrescriptionsCache(patientId, initialRows);
    void loadRows();
  }, [initialRows, loadRows, patientId]);

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key !== PATIENT_PRESCRIPTIONS_CACHE_INVALIDATED_KEY) {
        return;
      }

      delete patientPrescriptionsCache[patientId];
      delete patientPrescriptionsInFlight[patientId];
      void loadRows({ forceRefresh: true });
    };

    window.addEventListener("storage", handleStorageChange);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [loadRows, patientId]);

  const filteredRows = useMemo(() => {
    const fromTime = fromDate
      ? new Date(`${fromDate}T00:00:00`).getTime()
      : null;
    const toTime = toDate ? new Date(`${toDate}T23:59:59`).getTime() : null;

    return rows.filter((row) => {
      if (statusFilter !== "all") {
        const status = row.status.toLowerCase();
        if (!status.includes(statusFilter.toLowerCase())) {
          return false;
        }
      }

      if (!row.prescribedDate) {
        return !fromTime && !toTime;
      }

      const prescribed = new Date(row.prescribedDate).getTime();
      if (Number.isNaN(prescribed)) {
        return !fromTime && !toTime;
      }

      if (fromTime && prescribed < fromTime) return false;
      if (toTime && prescribed > toTime) return false;
      return true;
    });
  }, [fromDate, rows, statusFilter, toDate]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const paginatedRows = filteredRows.slice(startIndex, startIndex + PAGE_SIZE);

  const clearFilters = () => {
    setFromDate("");
    setToDate("");
    setStatusFilter("all");
    setPage(1);
  };

  return (
    <div className="w-full min-w-0 max-w-full space-y-4 overflow-x-hidden">
      {loading && rows.length === 0 ? (
        <div className="rounded-2xl border border-[#c8dbdd]/70 bg-white/80 p-4 text-xs text-slate-600 shadow-sm backdrop-blur sm:p-5">
          Loading prescriptions...
        </div>
      ) : null}

      {loadError ? (
        <div className="rounded-2xl border-l-4 border-amber-400 bg-amber-50 p-4 text-xs text-amber-800 shadow-sm sm:p-5">
          {loadError}
        </div>
      ) : null}

      <div className="rounded-2xl border border-[#c8dbdd]/70 bg-white/80 p-4 shadow-sm backdrop-blur sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.14em] text-[#045458]/70">
              From Date
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(event) => {
                setFromDate(event.target.value);
                setPage(1);
              }}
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
              onChange={(event) => {
                setToDate(event.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#c8dbdd] bg-white px-3 py-2 text-sm text-slate-700 outline-none ring-[#8eb6b8] focus:ring-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.14em] text-[#045458]/70">
              Status
            </label>
            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#c8dbdd] bg-white px-3 py-2 text-sm text-slate-700 outline-none ring-[#8eb6b8] focus:ring-2"
            >
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="cancel">Cancelled</option>
            </select>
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
          Showing {filteredRows.length} prescription record
          {filteredRows.length === 1 ? "" : "s"}.
        </p>
      </div>

      {paginatedRows.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#c8dbdd] bg-white/60 p-8 text-center sm:p-12">
          <h3 className="text-sm font-bold text-slate-700 sm:text-base">
            No prescription records for selected filters
          </h3>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Try widening your filters to see more prescribed medications.
          </p>
        </div>
      ) : (
        <>
          <div className="grid w-full min-w-0 grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2">
            {paginatedRows.map((row) => (
              <div
                key={row.prescriptionId}
                className="w-full min-w-0 max-w-full overflow-hidden rounded-[1.25rem] border border-[#c8dbdd]/80 bg-white/75 p-4 shadow-sm backdrop-blur-sm sm:p-5"
              >
                <div className="mb-2 flex items-start justify-between gap-2">
                  <p className="min-w-0 break-all text-[10px] font-bold uppercase tracking-widest text-[#045458]/70">
                    {row.prescriptionDisplayId}
                  </p>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest ring-1 ${getStatusBadgeClass(row.status)}`}
                  >
                    {row.status || "-"}
                  </span>
                </div>

                <h3 className="break-words text-sm font-black leading-tight text-slate-900 sm:text-base">
                  {row.medication}
                </h3>

                <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50/60 p-2.5 ring-1 ring-slate-100">
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400">
                      Dosage
                    </p>
                    <p className="text-xs font-semibold text-slate-700">
                      {row.dosage}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400">
                      Frequency
                    </p>
                    <p className="text-xs font-semibold text-slate-700">
                      {row.frequency}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400">
                      Duration
                    </p>
                    <p className="text-xs font-semibold text-slate-700">
                      {row.duration}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400">
                      Quantity
                    </p>
                    <p className="text-xs font-semibold text-slate-700">
                      {row.quantity}
                    </p>
                  </div>
                </div>

                <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <p className="break-words">
                    <span className="font-semibold text-slate-700">
                      Instructions:
                    </span>{" "}
                    {row.instructions}
                  </p>
                  <p className="break-words">
                    <span className="font-semibold text-slate-700">Notes:</span>{" "}
                    {row.notes}
                  </p>
                  <p className="break-words">
                    <span className="font-semibold text-slate-700">
                      Prescribed:
                    </span>{" "}
                    {row.prescribedDate
                      ? new Date(row.prescribedDate).toLocaleString("en-PH", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "-"}
                  </p>
                  <p className="break-all">
                    <span className="font-semibold text-slate-700">
                      Appointment:
                    </span>{" "}
                    {row.appointmentDisplayId || "-"}
                  </p>
                </div>
              </div>
            ))}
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
