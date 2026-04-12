"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import AuditLogsTableClient, {
  type AuditLogsDisplayRow,
} from "./AuditLogsTableClient";
import DoctorLogsSkeleton from "./DoctorLogsSkeleton";

const LOGS_CACHE_TTL_MS = 60_000;
const DOCTOR_LOGS_OPTIMISTIC_UPDATE_EVENT = "doctor-logs-optimistic-update";

type Filters = {
  q: string;
  action: string;
  entity: string;
  severity: "" | "info" | "warning" | "error";
  from: string;
  to: string;
  page: number;
};

type LogsPayload = {
  rows: AuditLogsDisplayRow[];
  totalCount: number;
  totalPages: number;
  safePage: number;
  pageSize: number;
  summaryLabel: string;
  actionOptions: Array<{ value: string; label: string }>;
  entityOptions: Array<{ value: string; label: string }>;
};

type CacheEntry = {
  data: LogsPayload;
  fetchedAt: number;
  filters: Filters;
};

type OptimisticDoctorLogPayload = {
  row: AuditLogsDisplayRow;
};

const logsCache = new Map<string, CacheEntry>();
const logsRequestInFlight = new Map<string, Promise<LogsPayload>>();

const normalizeFilters = (filters: Filters): Filters => ({
  q: filters.q.trim(),
  action: filters.action.trim(),
  entity: filters.entity.trim(),
  severity: filters.severity || "",
  from: filters.from.trim(),
  to: filters.to.trim(),
  page: Math.max(1, Number.isFinite(filters.page) ? filters.page : 1),
});

const buildQueryString = (filters: Filters) => {
  const search = new URLSearchParams();
  if (filters.q) search.set("q", filters.q);
  if (filters.action) search.set("action", filters.action);
  if (filters.entity) search.set("entity", filters.entity);
  if (filters.severity) search.set("severity", filters.severity);
  if (filters.from) search.set("from", filters.from);
  if (filters.to) search.set("to", filters.to);
  search.set("page", String(filters.page));
  return search.toString();
};

const buildCacheKey = (filters: Filters) => buildQueryString(filters);

const mergeLogsCache = (key: string, filters: Filters, data: LogsPayload) => {
  logsCache.set(key, {
    data,
    fetchedAt: Date.now(),
    filters,
  });
};

const buildSummaryLabel = (
  page: number,
  pageSize: number,
  totalCount: number,
  rowsLength: number,
) => {
  if (totalCount <= 0 || rowsLength <= 0) {
    return "Showing 0 of 0";
  }

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(start + rowsLength - 1, totalCount);
  return `Showing ${start}-${end} of ${totalCount}`;
};

export function optimisticallyPatchDoctorLogsCache(row: AuditLogsDisplayRow) {
  let wasPatched = false;

  logsCache.forEach((entry, key) => {
    const appliesToFirstUnfilteredPage =
      entry.filters.page === 1 &&
      !entry.filters.q &&
      !entry.filters.action &&
      !entry.filters.entity &&
      !entry.filters.severity &&
      !entry.filters.from &&
      !entry.filters.to;

    if (!appliesToFirstUnfilteredPage) {
      return;
    }

    const alreadyExists = entry.data.rows.some((existing) => existing.logId === row.logId);
    if (alreadyExists) {
      return;
    }

    const maxRows = entry.data.pageSize || 20;
    const nextRows = [row, ...entry.data.rows].slice(0, maxRows);
    const nextTotalCount = entry.data.totalCount + 1;
    const nextTotalPages = Math.max(1, Math.ceil(nextTotalCount / maxRows));

    logsCache.set(key, {
      ...entry,
      fetchedAt: Date.now(),
      data: {
        ...entry.data,
        rows: nextRows,
        totalCount: nextTotalCount,
        totalPages: nextTotalPages,
        summaryLabel: buildSummaryLabel(1, maxRows, nextTotalCount, nextRows.length),
      },
    });

    wasPatched = true;
  });

  if (wasPatched && typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<OptimisticDoctorLogPayload>(
        DOCTOR_LOGS_OPTIMISTIC_UPDATE_EVENT,
        {
          detail: { row },
        },
      ),
    );
  }
}

const fetchDoctorLogsPayload = async (
  key: string,
  filters: Filters,
): Promise<LogsPayload> => {
  const now = Date.now();
  const cached = logsCache.get(key);
  if (cached && now - cached.fetchedAt < LOGS_CACHE_TTL_MS) {
    return cached.data;
  }

  const existingRequest = logsRequestInFlight.get(key);
  if (existingRequest) {
    return existingRequest;
  }

  const query = buildQueryString(filters);

  const request = fetch(`/api/doctor/logs?${query}`, {
    method: "GET",
    cache: "no-store",
  })
    .then(async (response) => {
      const payload = (await response.json()) as LogsPayload & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || "Failed to load audit logs.");
      }

      mergeLogsCache(key, filters, payload);
      return payload;
    })
    .finally(() => {
      logsRequestInFlight.delete(key);
    });

  logsRequestInFlight.set(key, request);
  return request;
};

export default function DoctorLogsClient({
  initialFilters,
}: {
  initialFilters: Filters;
}) {
  const filters = useMemo(() => normalizeFilters(initialFilters), [initialFilters]);
  const cacheKey = useMemo(() => buildCacheKey(filters), [filters]);

  const [payload, setPayload] = useState<LogsPayload | null>(() => {
    const cached = logsCache.get(cacheKey);
    return cached ? cached.data : null;
  });
  const [loading, setLoading] = useState(!payload);
  const [error, setError] = useState<string | null>(null);

  const loadPayload = useCallback(async () => {
    const cached = logsCache.get(cacheKey);
    if (!cached) {
      setLoading(true);
    }

    setError(null);

    try {
      const nextPayload = await fetchDoctorLogsPayload(cacheKey, filters);
      setPayload(nextPayload);
    } catch (fetchError) {
      const message =
        fetchError instanceof Error
          ? fetchError.message
          : "Failed to load audit logs.";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [cacheKey, filters]);

  useEffect(() => {
    void loadPayload();
  }, [loadPayload]);

  useEffect(() => {
    const handleOptimisticUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<OptimisticDoctorLogPayload>;
      if (!customEvent.detail) {
        return;
      }

      const entry = logsCache.get(cacheKey);
      if (!entry) {
        return;
      }

      setPayload(entry.data);
    };

    window.addEventListener(
      DOCTOR_LOGS_OPTIMISTIC_UPDATE_EVENT,
      handleOptimisticUpdate,
    );

    return () => {
      window.removeEventListener(
        DOCTOR_LOGS_OPTIMISTIC_UPDATE_EVENT,
        handleOptimisticUpdate,
      );
    };
  }, [cacheKey]);

  const buildPageHref = (nextPage: number) => {
    const search = new URLSearchParams();
    if (filters.q) search.set("q", filters.q);
    if (filters.action) search.set("action", filters.action);
    if (filters.entity) search.set("entity", filters.entity);
    if (filters.severity) search.set("severity", filters.severity);
    if (filters.from) search.set("from", filters.from);
    if (filters.to) search.set("to", filters.to);
    search.set("page", String(nextPage));
    return `/doctor/logs?${search.toString()}`;
  };

  if (loading && !payload) {
    return <DoctorLogsSkeleton />;
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3 sm:px-6">
          <h2 className="text-base sm:text-lg font-semibold text-slate-900">
            Filters
          </h2>
        </div>

        <form className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6 sm:p-6">
          <input
            name="q"
            defaultValue={filters.q}
            placeholder="Search action, entity, summary"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-slate-500 lg:col-span-2"
          />

          <select
            name="action"
            defaultValue={filters.action}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-slate-500"
          >
            <option value="">All Actions</option>
            {(payload?.actionOptions || []).map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>

          <select
            name="entity"
            defaultValue={filters.entity}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-slate-500"
          >
            <option value="">All Entities</option>
            {(payload?.entityOptions || []).map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>

          <select
            name="severity"
            defaultValue={filters.severity}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-slate-500"
          >
            <option value="">All Severity</option>
            <option value="info">Info</option>
            <option value="warning">Warning</option>
            <option value="error">Error</option>
          </select>

          <div className="flex gap-2 lg:justify-end">
            <button
              type="submit"
              className="inline-flex items-center rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Apply
            </button>
            <Link
              href="/doctor/logs"
              className="inline-flex items-center rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Reset
            </Link>
          </div>

          <div className="sm:col-span-1">
            <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">
              From
            </label>
            <input
              type="date"
              name="from"
              defaultValue={filters.from}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-slate-500"
            />
          </div>

          <div className="sm:col-span-1">
            <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">
              To
            </label>
            <input
              type="date"
              name="to"
              defaultValue={filters.to}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-slate-500"
            />
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {error ? (
          <div className="p-4 text-sm text-red-700 bg-red-50 border-b border-red-100 flex items-center justify-between">
            <span>Failed to load audit logs: {error}</span>
            <button
              type="button"
              onClick={() => void loadPayload()}
              className="rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              Retry
            </button>
          </div>
        ) : null}

        <AuditLogsTableClient rows={payload?.rows || []} />

        <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 m-3">
          <div className="text-xs text-slate-600">
            {payload?.summaryLabel || "Showing 0 of 0"}
          </div>
          <div className="flex gap-2">
            <Link
              href={buildPageHref(1)}
              aria-disabled={!payload || payload.safePage === 1}
              className={`px-2 py-1.5 text-xs border border-slate-300 rounded-md ${
                !payload || payload.safePage === 1
                  ? "pointer-events-none opacity-50 text-slate-400"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              First
            </Link>
            <Link
              href={buildPageHref(Math.max(1, (payload?.safePage || 1) - 1))}
              aria-disabled={!payload || payload.safePage === 1}
              className={`px-2 py-1.5 text-xs border border-slate-300 rounded-md ${
                !payload || payload.safePage === 1
                  ? "pointer-events-none opacity-50 text-slate-400"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              Previous
            </Link>
            <div className="flex items-center gap-1">
              <span className="text-xs text-slate-600">
                Page {payload?.safePage || 1} of {payload?.totalPages || 1}
              </span>
            </div>
            <Link
              href={
                buildPageHref(
                  Math.min(
                    payload?.totalPages || 1,
                    (payload?.safePage || 1) + 1,
                  ),
                )
              }
              aria-disabled={!payload || payload.safePage === payload.totalPages}
              className={`px-2 py-1.5 text-xs border border-slate-300 rounded-md ${
                !payload || payload.safePage === payload.totalPages
                  ? "pointer-events-none opacity-50 text-slate-400"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              Next
            </Link>
            <Link
              href={buildPageHref(payload?.totalPages || 1)}
              aria-disabled={!payload || payload.safePage === payload.totalPages}
              className={`px-2 py-1.5 text-xs border border-slate-300 rounded-md ${
                !payload || payload.safePage === payload.totalPages
                  ? "pointer-events-none opacity-50 text-slate-400"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              Last
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
