"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type PatientRow = {
  patient_id?: string;
  id?: string;
  display_id?: string | null;
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
  patient_name?: string | null;
  email?: string | null;
  phone?: string | null;
  contact_number?: string | null;
  created_at?: string | null;
};

type PatientView = PatientRow & {
  _id: string;
  _displayId: string;
  _name: string;
  _contact: string;
};

type Theme = {
  pageClassName: string;
  titleClassName: string;
  descriptionClassName: string;
  containerClassName: string;
  tableClassName: string;
  headClassName: string;
  headCellClassName: string;
  rowClassName: string;
  cellClassName: string;
  nameCellClassName: string;
  linkClassName: string;
  nameLinkClassName: string;
  emptyClassName: string;
  errorClassName: string;
};

const PATIENTS_CACHE_TTL_MS = 60_000;
const patientsCache = new Map<
  string,
  { expiresAt: number; data: PatientView[] }
>();
const patientsRequestInFlight = new Map<string, Promise<PatientView[]>>();

function getPatientName(patient: PatientRow) {
  if (patient.patient_name) return patient.patient_name;

  const parts = [patient.first_name, patient.middle_name, patient.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();

  return parts || "Unknown Patient";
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

function PatientsTableSkeleton({ theme }: { theme: Theme }) {
  return (
    <div className={theme.containerClassName}>
      <div className="overflow-x-auto">
        <table className={theme.tableClassName}>
          <thead className={theme.headClassName}>
            <tr>
              {Array.from({ length: 5 }).map((_, index) => (
                <th key={index} className={theme.headCellClassName}>
                  <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 6 }).map((_, rowIndex) => (
              <tr key={rowIndex} className={theme.rowClassName}>
                {Array.from({ length: 5 }).map((_, cellIndex) => (
                  <td key={cellIndex} className="p-0">
                    <div className={`px-4 py-3 ${theme.cellClassName}`}>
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
    _name: getPatientName(patient),
    _contact: patient.contact_number || patient.phone || "-",
  }));
}

type PatientsPageClientProps = {
  cacheKey: string;
  profileBasePath: string;
  title: string;
  description: string;
  theme: Theme;
};

export default function PatientsPageClient({
  cacheKey,
  profileBasePath,
  title,
  description,
  theme,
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
    <div className={theme.pageClassName}>
      <div>
        <h1 className={theme.titleClassName}>{title}</h1>
        <p className={theme.descriptionClassName}>{description}</p>
      </div>

      {errorMessage && (
        <div
          className={theme.errorClassName}
        >{`Failed to load patients: ${errorMessage}`}</div>
      )}

      <div className={theme.containerClassName}>
        {loading && patients.length === 0 ? (
          <PatientsTableSkeleton theme={theme} />
        ) : (
          <div className="overflow-x-auto">
            <table className={theme.tableClassName}>
              <thead className={theme.headClassName}>
                <tr>
                  <th className={theme.headCellClassName}>Patient ID</th>
                  <th className={theme.headCellClassName}>Patient Name</th>
                  <th className={theme.headCellClassName}>Contact Number</th>
                  <th className={theme.headCellClassName}>Email Address</th>
                  <th className={theme.headCellClassName}>Registered Date</th>
                </tr>
              </thead>
              <tbody>
                {patients.length === 0 ? (
                  <tr>
                    <td colSpan={5} className={theme.emptyClassName}>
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
                        className={theme.rowClassName}
                      >
                        <td className={`p-0 text-sm ${theme.cellClassName}`}>
                          {patient._id ? (
                            <Link
                              href={profileHref}
                              className={theme.linkClassName}
                            >
                              {patient._displayId || "-"}
                            </Link>
                          ) : (
                            <span className={theme.linkClassName}>
                              {patient._displayId || "-"}
                            </span>
                          )}
                        </td>
                        <td
                          className={`p-0 text-sm ${theme.nameCellClassName}`}
                        >
                          {patient._id ? (
                            <Link
                              href={profileHref}
                              className={theme.nameLinkClassName}
                            >
                              {patient._name}
                            </Link>
                          ) : (
                            <span className={theme.nameLinkClassName}>
                              {patient._name}
                            </span>
                          )}
                        </td>
                        <td className={`p-0 text-sm ${theme.cellClassName}`}>
                          {patient._id ? (
                            <Link
                              href={profileHref}
                              className={theme.linkClassName}
                            >
                              {patient._contact}
                            </Link>
                          ) : (
                            <span className={theme.linkClassName}>
                              {patient._contact}
                            </span>
                          )}
                        </td>
                        <td className={`p-0 text-sm ${theme.cellClassName}`}>
                          {patient._id ? (
                            <Link
                              href={profileHref}
                              className={theme.linkClassName}
                            >
                              {patient.email || "-"}
                            </Link>
                          ) : (
                            <span className={theme.linkClassName}>
                              {patient.email || "-"}
                            </span>
                          )}
                        </td>
                        <td className={`p-0 text-sm ${theme.cellClassName}`}>
                          {patient._id ? (
                            <Link
                              href={profileHref}
                              className={theme.linkClassName}
                            >
                              {formatDate(patient.created_at)}
                            </Link>
                          ) : (
                            <span className={theme.linkClassName}>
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
