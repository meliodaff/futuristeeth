"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { FaSort, FaSortDown, FaSortUp } from "react-icons/fa";
import CreatePatientAccountModal from "@/app/_components/patients/CreatePatientAccountModal";

type PatientRow = {
  patient_id?: string;
  id?: string;
  display_id?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  patient_name?: string | null;
  email?: string | null;
  phone?: string | null;
  created_at?: string | null;
};

type PatientView = PatientRow & {
  _id: string;
  _displayId: string;
  _name: string;
  _contact: string;
};

type SortKey = "patient_id" | "patient_name" | "contact" | "email" | "date";
type SortDirection = "asc" | "desc";

const PATIENTS_CACHE_TTL_MS = 60_000;
const PATIENTS_CACHE_INVALIDATION_KEY = "patients-cache-invalidated";
const PATIENTS_OPTIMISTIC_UPDATE_EVENT = "patients-optimistic-update";
const PATIENTS_PAGE_LIMIT = 500;

const patientsCache = new Map<
  string,
  { expiresAt: number; data: PatientView[] }
>();
const patientsRequestInFlight = new Map<string, Promise<PatientView[]>>();

type PatientsOptimisticUpdate =
  | {
      cacheKey: string;
      type: "upsert";
      patient: PatientRow;
    }
  | {
      cacheKey: string;
      type: "remove";
      patientId: string;
    };

function getPatientName(patient: PatientRow) {
  if (patient.patient_name) return patient.patient_name;

  const parts = [patient.first_name, patient.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();

  return parts || "Unknown Patient";
}

function capitalizeName(value: string) {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

function formatDate(value?: string | null) {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

function getSortableValue(patient: PatientView, sortKey: SortKey) {
  switch (sortKey) {
    case "patient_id":
      return patient._displayId || "";
    case "patient_name":
      return patient._name || "";
    case "contact":
      return patient._contact || "";
    case "email":
      return patient.email || "";
    case "date":
      return patient.created_at || "";
  }
}

function getSortIndicator(
  activeKey: SortKey,
  activeSortKey: SortKey,
  sortDirection: SortDirection,
) {
  if (activeKey !== activeSortKey) {
    return <FaSort className="text-[11px] text-slate-400" aria-hidden="true" />;
  }

  return sortDirection === "asc" ? (
    <FaSortUp className="text-[11px] text-slate-500" aria-hidden="true" />
  ) : (
    <FaSortDown className="text-[11px] text-slate-500" aria-hidden="true" />
  );
}

function PatientsTableSkeleton() {
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-180">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              {Array.from({ length: 5 }).map((_, index) => (
                <th
                  key={index}
                  className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 6 }).map((_, rowIndex) => (
              <tr
                key={rowIndex}
                className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50"
              >
                {Array.from({ length: 5 }).map((_, cellIndex) => (
                  <td key={cellIndex} className="p-0">
                    <div className="px-4 py-3 text-slate-700">
                      <div className="h-4 w-full animate-pulse rounded bg-slate-200" />
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

async function fetchPatients(): Promise<PatientView[]> {
  const response = await fetch(`/api/patients?limit=${PATIENTS_PAGE_LIMIT}`, {
    method: "GET",
    cache: "no-store",
  });

  const payload = (await response.json()) as {
    success?: boolean;
    data?: PatientRow[];
    error?: string;
  };

  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.error || "Failed to load patients.");
  }

  return payload.data.map((patient) => ({
    ...patient,
    _id: patient.patient_id || patient.id || "",
    _displayId: patient.display_id || "",
    _name: capitalizeName(getPatientName(patient)),
    _contact: patient.phone || "-",
  }));
}

function toPatientView(patient: PatientRow): PatientView {
  return {
    ...patient,
    _id: patient.patient_id || patient.id || "",
    _displayId: patient.display_id || "",
    _name: capitalizeName(getPatientName(patient)),
    _contact: patient.phone || "-",
  };
}

function setPatientsCacheEntry(cacheKey: string, data: PatientView[]) {
  patientsCache.set(cacheKey, {
    expiresAt: Date.now() + PATIENTS_CACHE_TTL_MS,
    data,
  });
}

function applyOptimisticPatientsUpdate(
  current: PatientView[],
  update: PatientsOptimisticUpdate,
): PatientView[] {
  if (update.type === "remove") {
    return current.filter((patient) => patient._id !== update.patientId);
  }

  const nextPatient = toPatientView(update.patient);
  if (!nextPatient._id) {
    return current;
  }

  const exists = current.some((patient) => patient._id === nextPatient._id);
  if (exists) {
    return current.map((patient) =>
      patient._id === nextPatient._id
        ? { ...patient, ...nextPatient }
        : patient,
    );
  }

  return [nextPatient, ...current];
}

export function invalidatePatientsCache(cacheKey?: string) {
  if (cacheKey) {
    patientsCache.delete(cacheKey);
    patientsRequestInFlight.delete(cacheKey);
  } else {
    patientsCache.clear();
    patientsRequestInFlight.clear();
  }

  if (typeof window !== "undefined") {
    localStorage.setItem(
      PATIENTS_CACHE_INVALIDATION_KEY,
      Date.now().toString(),
    );
  }
}

export function optimisticallyUpsertPatient(
  cacheKey: string,
  patient: PatientRow,
) {
  const existing = patientsCache.get(cacheKey)?.data || [];
  const nextData = applyOptimisticPatientsUpdate(existing, {
    cacheKey,
    type: "upsert",
    patient,
  });
  setPatientsCacheEntry(cacheKey, nextData);

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<PatientsOptimisticUpdate>(
        PATIENTS_OPTIMISTIC_UPDATE_EVENT,
        {
          detail: {
            cacheKey,
            type: "upsert",
            patient,
          },
        },
      ),
    );
  }
}

export function optimisticallyRemovePatient(
  cacheKey: string,
  patientId: string,
) {
  const existing = patientsCache.get(cacheKey)?.data || [];
  const nextData = applyOptimisticPatientsUpdate(existing, {
    cacheKey,
    type: "remove",
    patientId,
  });
  setPatientsCacheEntry(cacheKey, nextData);

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<PatientsOptimisticUpdate>(
        PATIENTS_OPTIMISTIC_UPDATE_EVENT,
        {
          detail: {
            cacheKey,
            type: "remove",
            patientId,
          },
        },
      ),
    );
  }
}

type PatientsPageClientProps = {
  cacheKey: string;
  profileBasePath: string;
  title: string;
  description: string;
  initialSearchText?: string;
};

export default function PatientsPageClient({
  cacheKey,
  profileBasePath,
  title,
  description,
  initialSearchText = "",
}: PatientsPageClientProps) {
  const cachedPatients = patientsCache.get(cacheKey);

  const [patients, setPatients] = useState<PatientView[]>(
    cachedPatients?.data ?? [],
  );
  const [loading, setLoading] = useState(!cachedPatients);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchText, setSearchText] = useState(initialSearchText);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("patient_name");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [showCreateAccountModal, setShowCreateAccountModal] = useState(false);
  const pageSize = 10;

  useEffect(() => {
    let isActive = true;
    const cached = patientsCache.get(cacheKey);
    const isFresh = cached && cached.expiresAt > Date.now();

    if (isFresh) {
      setPatients(cached.data);
      setLoading(false);
      return () => {
        isActive = false;
      };
    }

    if (!cached) {
      setLoading(true);
    }

    const loadPatients = async () => {
      try {
        if (!patientsRequestInFlight.has(cacheKey)) {
          const request = fetchPatients();
          patientsRequestInFlight.set(cacheKey, request);
          request.finally(() => {
            patientsRequestInFlight.delete(cacheKey);
          });
        }

        const freshPatients = await patientsRequestInFlight.get(cacheKey)!;

        if (!isActive) return;

        setPatientsCacheEntry(cacheKey, freshPatients);

        if (patientsCache.size > 200) {
          for (const [key, value] of patientsCache.entries()) {
            if (value.expiresAt <= Date.now()) {
              patientsCache.delete(key);
            }
          }
        }

        setPatients(freshPatients);
      } catch (error) {
        if (!isActive) return;

        setErrorMessage(
          error instanceof Error ? error.message : "Failed to load patients.",
        );

        if (!cached) {
          setPatients([]);
        }
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    void loadPatients();

    return () => {
      isActive = false;
    };
  }, [cacheKey]);

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key !== PATIENTS_CACHE_INVALIDATION_KEY) {
        return;
      }

      patientsCache.delete(cacheKey);
      patientsRequestInFlight.delete(cacheKey);
    };

    const handleOptimisticUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<PatientsOptimisticUpdate>;
      const detail = customEvent.detail;
      if (!detail || detail.cacheKey !== cacheKey) {
        return;
      }

      setPatients((previous) => {
        const next = applyOptimisticPatientsUpdate(previous, detail);
        setPatientsCacheEntry(cacheKey, next);
        return next;
      });
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener(
      PATIENTS_OPTIMISTIC_UPDATE_EVENT,
      handleOptimisticUpdate,
    );

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener(
        PATIENTS_OPTIMISTIC_UPDATE_EVENT,
        handleOptimisticUpdate,
      );
    };
  }, [cacheKey]);

  const filteredPatients = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();

    return patients.filter((patient) => {
      const patientId = (patient._displayId || "").toLowerCase();
      const patientName = (patient._name || "").toLowerCase();
      const contact = (patient._contact || "").toLowerCase();
      const email = (patient.email || "").toLowerCase();
      const registeredDate = formatDate(patient.created_at).toLowerCase();

      return (
        keyword.length === 0 ||
        patientId.includes(keyword) ||
        patientName.includes(keyword) ||
        contact.includes(keyword) ||
        email.includes(keyword) ||
        registeredDate.includes(keyword)
      );
    });
  }, [patients, searchText]);

  const sortedPatients = useMemo(() => {
    const sorted = [...filteredPatients].sort((left, right) => {
      if (sortKey === "date") {
        const leftTime = left.created_at
          ? new Date(left.created_at).getTime()
          : 0;
        const rightTime = right.created_at
          ? new Date(right.created_at).getTime()
          : 0;

        return sortDirection === "asc"
          ? leftTime - rightTime
          : rightTime - leftTime;
      }

      const leftValue = getSortableValue(left, sortKey).toLowerCase();
      const rightValue = getSortableValue(right, sortKey).toLowerCase();
      const comparison = leftValue.localeCompare(rightValue, undefined, {
        numeric: true,
        sensitivity: "base",
      });

      return sortDirection === "asc" ? comparison : -comparison;
    });

    return sorted;
  }, [filteredPatients, sortDirection, sortKey]);

  const totalPages = Math.max(1, Math.ceil(sortedPatients.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const safeStartIndex = (safeCurrentPage - 1) * pageSize;
  const safeEndIndex = safeStartIndex + pageSize;
  const paginatedPatients = sortedPatients.slice(safeStartIndex, safeEndIndex);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchText, sortDirection, sortKey]);

  useEffect(() => {
    setSearchText(initialSearchText);
  }, [initialSearchText]);

  useEffect(() => {
    setCurrentPage((prev) => Math.min(prev, totalPages));
  }, [totalPages]);

  const clearSearch = () => {
    setSearchText("");
  };

  const toggleSort = (nextSortKey: SortKey) => {
    setCurrentPage(1);

    if (nextSortKey === sortKey) {
      setSortDirection((currentDirection) =>
        currentDirection === "asc" ? "desc" : "asc",
      );
      return;
    }

    setSortKey(nextSortKey);
    setSortDirection(nextSortKey === "date" ? "desc" : "asc");
  };

  const handleCreatedPatient = (patient: PatientRow) => {
    const nextPatient = toPatientView(patient);
    if (!nextPatient._id) {
      return;
    }

    setPatients((previous) => {
      const next = applyOptimisticPatientsUpdate(previous, {
        cacheKey,
        type: "upsert",
        patient,
      });
      setPatientsCacheEntry(cacheKey, next);
      return next;
    });
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl md:text-4xl">
          {title}
        </h1>
        <p className="mt-1 text-sm text-slate-600 sm:text-base">
          {description}
        </p>
      </div>

      {errorMessage && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {`Failed to load patients: ${errorMessage}`}
        </div>
      )}

      <div className="space-y-3">
        <div className="rounded-lg border border-slate-200 bg-white p-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
            <div className="w-full sm:w-96">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Search Patients
              </label>
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search by patient ID, name, contact, email, or date"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowCreateAccountModal(true)}
                className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Create Walk-in Account
              </button>
            </div>
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          {loading && patients.length === 0 ? (
            <PatientsTableSkeleton />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-180">
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      <button
                        type="button"
                        onClick={() => toggleSort("patient_id")}
                        className="flex items-center gap-2"
                      >
                        Patient ID
                        {getSortIndicator("patient_id", sortKey, sortDirection)}
                      </button>
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      <button
                        type="button"
                        onClick={() => toggleSort("patient_name")}
                        className="flex items-center gap-2"
                      >
                        Patient Name
                        {getSortIndicator(
                          "patient_name",
                          sortKey,
                          sortDirection,
                        )}
                      </button>
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      <button
                        type="button"
                        onClick={() => toggleSort("contact")}
                        className="flex items-center gap-2"
                      >
                        Contact Number
                        {getSortIndicator("contact", sortKey, sortDirection)}
                      </button>
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      <button
                        type="button"
                        onClick={() => toggleSort("email")}
                        className="flex items-center gap-2"
                      >
                        Email Address
                        {getSortIndicator("email", sortKey, sortDirection)}
                      </button>
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      <button
                        type="button"
                        onClick={() => toggleSort("date")}
                        className="flex items-center gap-2"
                      >
                        Registered Date
                        {getSortIndicator("date", sortKey, sortDirection)}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPatients.length === 0 ? (
                    <tr>
                      <td
                        className="px-4 py-8 text-center text-sm text-slate-600"
                        colSpan={5}
                      >
                        No patients match the current search.
                      </td>
                    </tr>
                  ) : (
                    paginatedPatients.map((patient) => {
                      const profileHref = patient._id
                        ? `${profileBasePath}/${patient._id}`
                        : "";

                      return (
                        <tr
                          key={
                            patient._id || `${patient._name}-${patient.email}`
                          }
                          className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50"
                        >
                          <td className="p-0 text-sm text-slate-700">
                            {patient._id ? (
                              <Link
                                href={profileHref}
                                className="block px-4 py-3 text-slate-700"
                              >
                                {patient._displayId || "-"}
                              </Link>
                            ) : (
                              <span className="block px-4 py-3 text-slate-700">
                                {patient._displayId || "-"}
                              </span>
                            )}
                          </td>
                          <td className="p-0 text-sm font-medium text-slate-900">
                            {patient._id ? (
                              <Link
                                href={profileHref}
                                className="block px-4 py-3 text-slate-900"
                              >
                                {patient._name}
                              </Link>
                            ) : (
                              <span className="block px-4 py-3 text-slate-900">
                                {patient._name}
                              </span>
                            )}
                          </td>
                          <td className="p-0 text-sm text-slate-700">
                            {patient._id ? (
                              <Link
                                href={profileHref}
                                className="block px-4 py-3 text-slate-700"
                              >
                                {patient._contact}
                              </Link>
                            ) : (
                              <span className="block px-4 py-3 text-slate-700">
                                {patient._contact}
                              </span>
                            )}
                          </td>
                          <td className="p-0 text-sm text-slate-700">
                            {patient._id ? (
                              <Link
                                href={profileHref}
                                className="block px-4 py-3 text-slate-700"
                              >
                                {patient.email || "-"}
                              </Link>
                            ) : (
                              <span className="block px-4 py-3 text-slate-700">
                                {patient.email || "-"}
                              </span>
                            )}
                          </td>
                          <td className="p-0 text-sm text-slate-700">
                            {patient._id ? (
                              <Link
                                href={profileHref}
                                className="block px-4 py-3 text-slate-700"
                              >
                                {formatDate(patient.created_at)}
                              </Link>
                            ) : (
                              <span className="block px-4 py-3 text-slate-700">
                                {formatDate(patient.created_at)}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {filteredPatients.length > 0 && (
          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3">
            <div className="text-xs text-slate-600">
              Showing {safeStartIndex + 1}-
              {Math.min(safeEndIndex, sortedPatients.length)} of{" "}
              {sortedPatients.length}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage(1)}
                disabled={safeCurrentPage === 1}
                className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                First
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                disabled={safeCurrentPage === 1}
                className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <div className="flex items-center gap-1">
                <span className="text-xs text-slate-600">
                  Page {safeCurrentPage} of {totalPages}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setCurrentPage((prev) => Math.min(totalPages, prev + 1))
                }
                disabled={safeCurrentPage === totalPages}
                className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage(totalPages)}
                disabled={safeCurrentPage === totalPages}
                className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Last
              </button>
            </div>
          </div>
        )}
      </div>

      <CreatePatientAccountModal
        isOpen={showCreateAccountModal}
        onClose={() => setShowCreateAccountModal(false)}
        onCreated={handleCreatedPatient}
      />
    </div>
  );
}
