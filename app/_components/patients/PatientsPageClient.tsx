"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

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

const PATIENTS_CACHE_TTL_MS = 60_000;
const patientsCache = new Map<
  string,
  { expiresAt: number; data: PatientView[] }
>();
const patientsRequestInFlight = new Map<string, Promise<PatientView[]>>();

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

function PatientsTableSkeleton() {
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-180">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {Array.from({ length: 5 }).map((_, index) => (
                <th
                  key={index}
                  className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide"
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
  const response = await fetch("/api/patients", {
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

type PatientsPageClientProps = {
  cacheKey: string;
  profileBasePath: string;
  title: string;
  description: string;
};

export default function PatientsPageClient({
  cacheKey,
  profileBasePath,
  title,
  description,
}: PatientsPageClientProps) {
  const cachedPatients = patientsCache.get(cacheKey);

  const [patients, setPatients] = useState<PatientView[]>(
    cachedPatients?.data ?? [],
  );
  const [loading, setLoading] = useState(!cachedPatients);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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

        patientsCache.set(cacheKey, {
          expiresAt: Date.now() + PATIENTS_CACHE_TTL_MS,
          data: freshPatients,
        });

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

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900">
          {title}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-1">
          {description}
        </p>
      </div>

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
          {`Failed to load patients: ${errorMessage}`}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        {loading && patients.length === 0 ? (
          <PatientsTableSkeleton />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-180">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
                    Patient ID
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
                    Patient Name
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
                    Contact Number
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
                    Email Address
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
                    Registered Date
                  </th>
                </tr>
              </thead>
              <tbody>
                {patients.length === 0 ? (
                  <tr>
                    <td
                      className="px-4 py-8 text-center text-sm text-slate-600"
                      colSpan={5}
                    >
                      No patients found.
                    </td>
                  </tr>
                ) : (
                  patients.map((patient) => {
                    const profileHref = patient._id
                      ? `${profileBasePath}/${patient._id}`
                      : "";

                    return (
                      <tr
                        key={patient._id || `${patient._name}-${patient.email}`}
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
                        <td className="p-0 text-sm text-slate-900 font-medium">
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
    </div>
  );
}
