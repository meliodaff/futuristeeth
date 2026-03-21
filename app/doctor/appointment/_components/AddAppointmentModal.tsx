"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../../../lib/supabase/client";
import {
  APPOINTMENT_TYPES,
  DURATION_OPTIONS,
  formatLabel,
  getStatusStyle,
  NewAppointmentForm,
} from "../types";
import { SearchDropdown } from "./SearchDropdown";

type Props = {
  form: NewAppointmentForm;
  saving: boolean;
  saveError: string | null;
  saveSuccess: boolean;
  onClose: () => void;
  onSave: () => void;
  onChange: (field: keyof NewAppointmentForm, value: string | number) => void;
};

type PatientOption = {
  patient_id: string;
  first_name: string;
  last_name: string;
};

type DoctorOption = {
  doctor_id: string;
  first_name: string;
  last_name: string;
};

const inputCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 " +
  "placeholder:text-slate-400 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500";

const selectCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 " +
  "focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500";

const labelCls =
  "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600";

export default function AddAppointmentModal({
  form,
  saving,
  saveError,
  saveSuccess,
  onClose,
  onSave,
  onChange,
}: Props) {
  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [loadingPatients, setLoadingPatients] = useState(true);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from("patients")
      .select("patient_id, first_name, last_name")
      .order("first_name")
      .then(({ data, error }) => {
        if (error) setFetchError(`Patients: ${error.message}`);
        else setPatients(data ?? []);
        setLoadingPatients(false);
      });

    supabase
      .from("doctors")
      .select("*")
      .then(({ data, error }) => {
        if (error) {
          setFetchError(`Doctors: ${error.message} (code: ${error.code})`);
        } else {
          setDoctors(
            (data ?? []).map((doctor: Record<string, string>) => ({
              doctor_id: doctor.doctor_id,
              first_name: doctor.first_name ?? "",
              last_name: doctor.last_name ?? "",
            })),
          );
        }
        setLoadingDoctors(false);
      });
  }, []);

  const patientOptions = patients.map((patient) => ({
    id: patient.patient_id,
    primary: `${patient.first_name} ${patient.last_name}`,
    secondary: `${patient.patient_id.slice(0, 8)}...`,
  }));

  const doctorOptions = doctors.map((doctor) => ({
    id: doctor.doctor_id,
    primary: `Dr. ${doctor.first_name} ${doctor.last_name}`,
    secondary: `${doctor.doctor_id.slice(0, 8)}...`,
  }));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-w-lg sm:rounded-2xl md:max-w-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-slate-200 bg-gradient-to-r from-slate-900 via-slate-800 to-teal-700 px-6 py-5">
          <div>
            <h3 className="text-lg font-bold tracking-wide text-white">
              New Appointment
            </h3>
            <p className="mt-1 text-sm font-medium text-slate-100">
              Fill in the details below to schedule.
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            <svg
              className="h-4 w-4"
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
        </div>

        <div className="max-h-[62vh] space-y-5 overflow-y-auto px-6 py-6 sm:max-h-[66vh]">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SearchDropdown
              label="Patient"
              placeholder="Search patient..."
              value={form.patient_id}
              options={patientOptions}
              loading={loadingPatients}
              required
              onSelect={(id) => onChange("patient_id", id)}
            />
            <SearchDropdown
              label="Doctor"
              placeholder="Search doctor..."
              value={form.doctor_id}
              options={doctorOptions}
              loading={loadingDoctors}
              required
              onSelect={(id) => onChange("doctor_id", id)}
            />
          </div>

          <div className="border-t border-slate-200" />

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>
                Date{" "}
                <span className="normal-case tracking-normal text-red-400">
                  *
                </span>
              </label>
              <input
                type="date"
                value={form.appointment_date}
                onChange={(event) =>
                  onChange("appointment_date", event.target.value)
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>
                Time{" "}
                <span className="normal-case tracking-normal text-red-400">
                  *
                </span>
              </label>
              <input
                type="time"
                value={form.appointment_time}
                onChange={(event) =>
                  onChange("appointment_time", event.target.value)
                }
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Type</label>
              <select
                value={form.type}
                onChange={(event) => onChange("type", event.target.value)}
                className={selectCls}
              >
                {APPOINTMENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {formatLabel(type)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Duration</label>
              <select
                value={form.duration_minutes}
                onChange={(event) =>
                  onChange("duration_minutes", Number(event.target.value))
                }
                className={selectCls}
              >
                {DURATION_OPTIONS.map((duration) => (
                  <option key={duration} value={duration}>
                    {duration} min
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="border-t border-slate-200" />

          <div>
            <label className={labelCls}>Status</label>
            <div className="flex flex-wrap gap-2">
              {(["Confirmed", "Cancelled"] as const).map((status) => {
                const style = getStatusStyle(status);
                const active =
                  (form.status as string).toLowerCase() === status.toLowerCase();

                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => onChange("status", status)}
                    className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold transition-all ${
                      active
                        ? `${style.bg} ${style.text} border-transparent ring-2 ${style.ring}`
                        : "border-slate-300 bg-white text-slate-500 hover:border-slate-400 hover:text-slate-700"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 flex-shrink-0 rounded-full ${
                        active ? style.dot : "bg-slate-300"
                      }`}
                    />
                    {style.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-slate-200" />

          <div>
            <label className={labelCls}>Reason / Chief Complaint</label>
            <input
              type="text"
              placeholder="e.g. Annual checkup, follow-up on labs..."
              value={form.reason}
              onChange={(event) => onChange("reason", event.target.value)}
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>Receptionist Notes</label>
            <textarea
              rows={3}
              placeholder="Internal notes for staff..."
              value={form.receptionist_notes}
              onChange={(event) =>
                onChange("receptionist_notes", event.target.value)
              }
              className={`${inputCls} resize-none`}
            />
          </div>

          {fetchError && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-700">
              <svg
                className="h-4 w-4 flex-shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
                />
              </svg>
              Could not load data - {fetchError}. Check your RLS policies in
              Supabase.
            </div>
          )}

          {saveError && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-600">
              <svg
                className="h-4 w-4 flex-shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
                />
              </svg>
              {saveError}
            </div>
          )}

          {saveSuccess && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700">
              <svg
                className="h-4 w-4 flex-shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M5 13l4 4L19 7"
                />
              </svg>
              Appointment saved! Updating calendar...
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            onClick={onSave}
            disabled={saving || saveSuccess}
            className="flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? (
              <>
                <svg
                  className="h-4 w-4 animate-spin"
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
                Saving...
              </>
            ) : saveSuccess ? (
              <>
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2.5}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M5 13l4 4L19 7"
                  />
                </svg>
                Saved!
              </>
            ) : (
              <>
                <svg
                  className="h-4 w-4"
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
                Save Appointment
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
