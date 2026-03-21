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
  "w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 " +
  "placeholder:text-gray-300 focus:border-gray-300 focus:outline-none hover:border-gray-300 transition";

const selectCls =
  "w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 " +
  "focus:border-gray-300 focus:outline-none hover:border-gray-300 transition";

const labelCls =
  "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400";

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="border-b border-gray-100 bg-white px-6 py-5">
          <h3 className="text-base font-bold tracking-wide text-gray-900">
            New Appointment
          </h3>
          <p className="mt-0.5 text-sm font-medium text-gray-600">
            Fill in the details below to schedule.
          </p>
        </div>

        <div className="space-y-4 px-6 py-5">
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
                        : "border-gray-200 bg-white text-gray-500 hover:border-gray-300 hover:text-gray-700"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 flex-shrink-0 rounded-full ${
                        active ? style.dot : "bg-gray-300"
                      }`}
                    />
                    {style.label}
                  </button>
                );
              })}
            </div>
          </div>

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
            <div className="rounded-lg border border-amber-100 bg-amber-50 px-3 py-2.5 text-xs text-amber-700">
              Could not load data - {fetchError}. Check your RLS policies in
              Supabase.
            </div>
          )}

          {saveError && (
            <div className="rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs text-red-600">
              {saveError}
            </div>
          )}

          {saveSuccess && (
            <div className="rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700">
              Appointment saved! Updating calendar...
            </div>
          )}
        </div>

        <div className="flex gap-3 px-6 pb-6">
          <button
            onClick={onClose}
            className="flex-1 rounded-xl bg-gray-400 py-2.5 text-sm font-semibold text-white transition-all hover:bg-gray-500 active:scale-[0.98]"
          >
            Cancel
          </button>
          <button
            onClick={onSave}
            disabled={saving || saveSuccess}
            className="flex-1 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white transition-all hover:bg-blue-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving..." : saveSuccess ? "Saved!" : "Save Appointment"}
          </button>
        </div>
      </div>
    </div>
  );
}
