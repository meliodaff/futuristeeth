"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  formatLabel,
  getStatusStyle,
} from "@/app/receptionist/appointment/types";

const normalizeFbUrl = (v?: string) => {
  const t = String(v || "").trim();
  if (!t) return "";
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
};

function StatusBadge({ status }: { status: string }) {
  const s = getStatusStyle(
    String(status || "")
      .trim()
      .toLowerCase()
      .replace(/-/g, "_"),
  );
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${s.bg} ${s.text}`}
    >
      {s.label || formatLabel(status) || "Unknown"}
    </span>
  );
}

export default function AllAppointmentsTable({
  appointments,
  onAppointmentUpdated,
}: {
  appointments: any[];
  onAppointmentUpdated?: (id: string, status: string) => void;
}) {
  const router = useRouter();
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<{
    id: string;
    display_id: string;
    patient_name: string;
    conflict_count: number;
  } | null>(null);
  const [filters, setFilters] = useState({
    doctor: "",
    patient: "",
    type: "",
    dateFrom: "",
    dateTo: "",
  });
  const [sortConfig, setSortConfig] = useState<{
    key: string;
    direction: "asc" | "desc";
  }>({ key: "date", direction: "asc" });

  const transformed = (appointments || [])
    .filter((apt: any) => apt.status === "pending")
    .map((apt: any) => {
      const conflictCount = (appointments || []).filter((o: any) => {
        const oid = o.appointment_id || o.id,
          aid = apt.appointment_id || apt.id;
        if (!oid || !aid || oid === aid) return false;
        return (
          (String(o.doctor_id || "") === String(apt.doctor_id || "") ||
            String(o.doctor || "") === String(apt.doctor || "")) &&
          String(o.time || "") === String(apt.time || "") &&
          ["confirmed", "in_progress", "re_scheduled", "pending"].includes(
            String(o.status || "").toLowerCase(),
          )
        );
      }).length;
      const dateObj = new Date(apt.time);
      return {
        id: apt.appointment_id || apt.id,
        patient_id: apt.patient_id,
        display_id: apt.display_id || "—",
        date: dateObj.toLocaleDateString("en-US", {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }),
        time: dateObj.toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        }),
        doctor_name: apt.doctor || "Unassigned",
        patient_name: apt.patient || "Unknown Patient",
        facebook_link: normalizeFbUrl(apt.facebookLink),
        has_schedule_conflict: conflictCount > 0,
        conflict_count: conflictCount,
        appointment_type: apt.typeLabel || apt.type || "—",
        status: apt.status,
        appointment_type_key: String(apt.type || "")
          .trim()
          .toLowerCase(),
      };
    });

  const sorted = [...transformed]
    .filter((apt) => {
      if (
        filters.doctor &&
        !apt.doctor_name.toLowerCase().includes(filters.doctor.toLowerCase())
      )
        return false;
      if (
        filters.patient &&
        !apt.patient_name.toLowerCase().includes(filters.patient.toLowerCase())
      )
        return false;
      if (
        filters.type &&
        !apt.appointment_type.toLowerCase().includes(filters.type.toLowerCase())
      )
        return false;
      if (filters.dateFrom && new Date(apt.date) < new Date(filters.dateFrom))
        return false;
      if (filters.dateTo && new Date(apt.date) > new Date(filters.dateTo))
        return false;
      return true;
    })
    .sort((a, b) => {
      const av = a[sortConfig.key as keyof typeof a],
        bv = b[sortConfig.key as keyof typeof b];
      return av < bv
        ? sortConfig.direction === "asc"
          ? -1
          : 1
        : av > bv
          ? sortConfig.direction === "asc"
            ? 1
            : -1
          : 0;
    });

  const handleSort = (key: string) =>
    setSortConfig({
      key,
      direction:
        sortConfig.key === key && sortConfig.direction === "asc"
          ? "desc"
          : "asc",
    });
  const SortIcon = ({ col }: { col: string }) =>
    sortConfig.key !== col ? (
      <span className="text-gray-300">↕</span>
    ) : sortConfig.direction === "asc" ? (
      <span className="text-black">↑</span>
    ) : (
      <span className="text-black">↓</span>
    );

  const handleAccept = async (id: string) => {
    setAcceptingId(id);
    setAcceptError(null);
    try {
      const r = await fetch("/api/appointments/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointment_id: id, status: "confirmed" }),
      });
      if (!r.ok) {
        const d = await r.json();
        setAcceptError(d.error || "Failed");
        setAcceptingId(null);
        return;
      }
      onAppointmentUpdated?.(id, "confirmed");
      setConfirmTarget(null);
      setAcceptingId(null);
    } catch (e) {
      setAcceptError(e instanceof Error ? e.message : "Error");
      setAcceptingId(null);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
      {acceptError && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-3 text-sm text-red-700">
          {acceptError}
        </div>
      )}
      <div className="border-b border-slate-200 bg-slate-50 px-4 py-4">
        <div className="flex flex-col gap-4">
          <h3 className="text-sm font-semibold text-slate-900">Filters</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
            {[
              ["doctor", "Doctor name..."],
              ["patient", "Patient name..."],
              ["type", "Appointment type..."],
            ].map(([k, p]) => (
              <input
                key={k}
                type="text"
                placeholder={p}
                value={filters[k as keyof typeof filters]}
                onChange={(e) =>
                  setFilters({ ...filters, [k]: e.target.value })
                }
                className="px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            ))}
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(e) =>
                setFilters({ ...filters, dateFrom: e.target.value })
              }
              className="px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="date"
              value={filters.dateTo}
              onChange={(e) =>
                setFilters({ ...filters, dateTo: e.target.value })
              }
              className="px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          {Object.values(filters).some((v) => v) && (
            <button
              onClick={() =>
                setFilters({
                  doctor: "",
                  patient: "",
                  type: "",
                  dateFrom: "",
                  dateTo: "",
                })
              }
              className="text-xs font-medium text-blue-600 hover:text-blue-700 self-start"
            >
              Clear all filters
            </button>
          )}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              {[
                ["Apt ID", ""],
                ["date", "Date"],
                ["time", "Time"],
                ["patient_name", "Patient Name"],
              ].map(([k, l]) => (
                <th key={k} className="px-4 py-3 text-left whitespace-nowrap">
                  {l ? (
                    <button
                      onClick={() => handleSort(k)}
                      className="flex items-center gap-2 font-semibold text-black"
                    >
                      {l} <SortIcon col={k} />
                    </button>
                  ) : (
                    <span className="font-semibold text-black">Apt ID</span>
                  )}
                </th>
              ))}
              <th className="hidden md:table-cell px-4 py-3 text-left">
                <button
                  onClick={() => handleSort("doctor_name")}
                  className="flex items-center gap-2 font-semibold text-black"
                >
                  Doctor <SortIcon col="doctor_name" />
                </button>
              </th>
              <th className="hidden lg:table-cell px-4 py-3 text-left">
                <button
                  onClick={() => handleSort("appointment_type")}
                  className="flex items-center gap-2 font-semibold text-black"
                >
                  Type <SortIcon col="appointment_type" />
                </button>
              </th>
              <th className="px-4 py-3 text-left">
                <button
                  onClick={() => handleSort("status")}
                  className="flex items-center gap-2 font-semibold text-black"
                >
                  Status <SortIcon col="status" />
                </button>
              </th>
              <th className="px-4 py-3 text-center font-semibold text-black">
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((apt) => (
              <tr
                key={apt.id}
                className="border-b border-slate-100 hover:bg-slate-50 transition-colors"
              >
                <td className="px-4 py-3 font-semibold whitespace-nowrap">
                  <button
                    onClick={() =>
                      router.push(
                        `/receptionist/appointment?appointmentId=${apt.id}`,
                      )
                    }
                    className="text-blue-700 hover:text-blue-900 hover:underline font-semibold"
                  >
                    {apt.display_id}
                  </button>
                </td>
                <td className="px-4 py-3 text-black whitespace-nowrap">
                  {apt.date}
                </td>
                <td className="px-4 py-3 text-black font-medium whitespace-nowrap">
                  {apt.time}
                </td>
                <td className="px-4 py-3 text-black">
                  {apt.patient_id ? (
                    <a
                      href={`/receptionist/patients/${apt.patient_id}`}
                      className="text-blue-700 hover:text-blue-800 underline"
                    >
                      {apt.patient_name}
                    </a>
                  ) : (
                    apt.patient_name
                  )}
                </td>
                <td className="hidden md:table-cell px-4 py-3 text-black whitespace-nowrap">
                  {apt.doctor_name}
                </td>
                <td className="hidden lg:table-cell px-4 py-3 text-black whitespace-nowrap">
                  {apt.appointment_type_key === "walk_in" ? (
                    <span className="inline-flex items-center rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-semibold text-teal-700">
                      WALK-IN
                    </span>
                  ) : (
                    apt.appointment_type
                  )}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    {apt.has_schedule_conflict ? null : (
                      <StatusBadge status={apt.status} />
                    )}
                    {apt.has_schedule_conflict && (
                      <span className="inline-flex items-center rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                        Conflict
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-center whitespace-nowrap">
                  <div className="inline-flex items-center gap-2">
                    <button
                      onClick={() =>
                        router.push(
                          `/receptionist/appointment?appointmentId=${apt.id}`,
                        )
                      }
                      className="px-3 py-1.5 bg-slate-600 text-white text-xs font-medium rounded-md hover:bg-slate-700 transition-colors"
                    >
                      Edit
                    </button>
                    {apt.has_schedule_conflict && apt.facebook_link && (
                      <a
                        href={apt.facebook_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-md hover:bg-blue-700 transition-colors"
                      >
                        Facebook
                      </a>
                    )}
                    {apt.status === "pending" && (
                      <button
                        onClick={() =>
                          setConfirmTarget({
                            id: apt.id,
                            display_id: apt.display_id,
                            patient_name: apt.patient_name,
                            conflict_count: apt.conflict_count,
                          })
                        }
                        disabled={acceptingId === apt.id}
                        className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-medium rounded-md hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
                      >
                        {acceptingId === apt.id ? "Accepting..." : "Accept"}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sorted.length === 0 && (
        <div className="px-4 py-8 text-center text-slate-600">
          No pending appointments awaiting confirmation
        </div>
      )}
      {confirmTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl">
            <div className="border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                Confirm Appointment Acceptance
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Accept {confirmTarget.display_id} for{" "}
                {confirmTarget.patient_name}?
              </p>
            </div>
            <div className="px-5 py-4">
              {confirmTarget.conflict_count > 0 ? (
                <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  This slot has {confirmTarget.conflict_count} conflicting
                  appointment{confirmTarget.conflict_count > 1 ? "s" : ""}. On
                  accept, this will be confirmed and pending conflicts in the
                  same slot will be cancelled.
                </div>
              ) : (
                <p className="text-xs text-slate-600">
                  This will set the appointment status to Confirmed.
                </p>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
              <button
                onClick={() => setConfirmTarget(null)}
                disabled={Boolean(acceptingId)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                onClick={() => handleAccept(confirmTarget.id)}
                disabled={acceptingId === confirmTarget.id}
                className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {acceptingId === confirmTarget.id
                  ? "Accepting..."
                  : "Confirm Accept"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
