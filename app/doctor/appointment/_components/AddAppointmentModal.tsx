'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../../../lib/supabase/client';
import {
  NewAppointmentForm,
  APPOINTMENT_TYPES,
  DURATION_OPTIONS,
  getStatusStyle,
} from '../types';

type Props = {
  form: NewAppointmentForm;
  saving: boolean;
  saveError: string | null;
  saveSuccess: boolean;
  onClose: () => void;
  onSave: () => void;
  onChange: (field: keyof NewAppointmentForm, value: string | number) => void;
};

type PatientOption  = { patient_id: string;  first_name: string; last_name: string };
type DoctorOption   = { doctor_id: string; first_name: string; last_name: string };

const inputCls =
  'w-full px-3 py-2.5 text-sm text-gray-800 bg-white border border-gray-200 rounded-lg ' +
  'placeholder:text-gray-300 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent transition';

const selectCls =
  'w-full px-3 py-2.5 text-sm text-gray-800 bg-white border border-gray-200 rounded-lg ' +
  'focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent transition';

const labelCls = 'block text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1.5';

// ── Searchable dropdown ────────────────────────────────────────────────────────
function SearchDropdown({
  label,
  placeholder,
  value,
  options,
  loading,
  required,
  onSelect,
}: {
  label: string;
  placeholder: string;
  value: string;
  options: { id: string; primary: string; secondary?: string }[];
  loading: boolean;
  required?: boolean;
  onSelect: (id: string) => void;
}) {
  const [query, setQuery]       = useState('');
  const [open,  setOpen]        = useState(false);

  const selected = options.find(o => o.id === value);
  const filtered = options.filter(o =>
    o.primary.toLowerCase().includes(query.toLowerCase()) ||
    (o.secondary ?? '').toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="relative">
      <label className={labelCls}>
        {label}{required && <span className="text-red-400 normal-case tracking-normal ml-0.5">*</span>}
      </label>
      <div
        className={`w-full flex items-center gap-2 px-3 py-2.5 text-sm border rounded-lg cursor-pointer transition
          ${open ? 'border-emerald-400 ring-2 ring-emerald-400' : 'border-gray-200 hover:border-gray-300'}
          ${value ? 'text-gray-800' : 'text-gray-300'} bg-white`}
        onClick={() => setOpen(p => !p)}
      >
        <svg className="w-4 h-4 text-gray-300 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <span className="flex-1 truncate">
          {selected ? selected.primary : placeholder}
        </span>
        {value && (
          <button
            type="button"
            onClick={e => { e.stopPropagation(); onSelect(''); setQuery(''); }}
            className="text-gray-300 hover:text-gray-500 transition"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
        <svg className={`w-4 h-4 text-gray-300 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </div>

      {open && (
        <div className="absolute z-50 mt-1 w-full bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden">
          <div className="p-2 border-b border-gray-100">
            <input
              autoFocus
              type="text"
              placeholder="Search…"
              value={query}
              onChange={e => setQuery(e.target.value)}
              onClick={e => e.stopPropagation()}
              className="w-full px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-400 placeholder:text-gray-300"
            />
          </div>
          <ul className="max-h-44 overflow-y-auto">
            {loading ? (
              <li className="px-4 py-3 text-sm text-gray-400 text-center">Loading…</li>
            ) : filtered.length === 0 ? (
              <li className="px-4 py-3 text-sm text-gray-400 text-center">No results found</li>
            ) : filtered.map(o => (
              <li
                key={o.id}
                onClick={() => { onSelect(o.id); setQuery(''); setOpen(false); }}
                className={`px-4 py-2.5 cursor-pointer hover:bg-emerald-50 transition-colors ${
                  o.id === value ? 'bg-emerald-50' : ''
                }`}
              >
                <p className="text-sm font-medium text-gray-800">{o.primary}</p>
                {o.secondary && <p className="text-xs text-gray-400 mt-0.5">{o.secondary}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// ── Main modal ─────────────────────────────────────────────────────────────────
export default function AddAppointmentModal({
  form, saving, saveError, saveSuccess,
  onClose, onSave, onChange,
}: Props) {
  const [patients,        setPatients]        = useState<PatientOption[]>([]);
  const [doctors,         setDoctors]         = useState<DoctorOption[]>([]);
  const [loadingPatients, setLoadingPatients] = useState(true);
  const [loadingDoctors,  setLoadingDoctors]  = useState(true);
  const [fetchError,      setFetchError]      = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from('patients')
      .select('patient_id, first_name, last_name')
      .order('first_name')
      .then(({ data, error }) => {
        if (error) setFetchError(`Patients: ${error.message}`);
        else setPatients(data ?? []);
        setLoadingPatients(false);
      });

    // Fetch doctors — no .order() in case that causes issues, select minimal columns
    supabase
      .from('doctors')
      .select('*')
      .then(({ data, error }) => {
        console.log('[doctors] data:', data, 'error:', error);
        if (error) {
          setFetchError(`Doctors: ${error.message} (code: ${error.code})`);
        } else {
          // Map whatever columns exist to our type
          const mapped = (data ?? []).map((d: Record<string, string>) => ({
            doctor_id:  d.doctor_id,
            first_name: d.first_name ?? '',
            last_name:  d.last_name  ?? '',
          }));
          setDoctors(mapped);
        }
        setLoadingDoctors(false);
      });
  }, []);

  const patientOptions = patients.map(p => ({
    id: p.patient_id,
    primary: `${p.first_name} ${p.last_name}`,
    secondary: p.patient_id.slice(0, 8) + '…',
  }));

  const doctorOptions = doctors.map(d => ({
    id: d.doctor_id,
    primary: `Dr. ${d.first_name} ${d.last_name}`,
    secondary: d.doctor_id.slice(0, 8) + '…',
  }));

  return (
    <div
      className="fixed inset-0 bg-black/40 backdrop-blur-[3px] flex items-end sm:items-center justify-center z-50 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl w-full sm:max-w-lg md:max-w-xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >

        {/* ── Header ── */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h3 className="text-base font-bold text-gray-900">New Appointment</h3>
            <p className="text-xs text-gray-400 mt-0.5">Fill in the details below to schedule</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* ── Form body ── */}
        <div className="px-6 py-5 space-y-4 overflow-y-auto max-h-[62vh] sm:max-h-[66vh]">

          {/* Patient + Doctor searchable dropdowns */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SearchDropdown
              label="Patient"
              placeholder="Search patient…"
              value={form.patient_id}
              options={patientOptions}
              loading={loadingPatients}
              required
              onSelect={id => onChange('patient_id', id)}
            />
            <SearchDropdown
              label="Doctor"
              placeholder="Search doctor…"
              value={form.doctor_id}
              options={doctorOptions}
              loading={loadingDoctors}
              required
              onSelect={id => onChange('doctor_id', id)}
            />
          </div>

          <div className="border-t border-gray-100" />

          {/* Date + Time */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>
                Date <span className="text-red-400 normal-case tracking-normal">*</span>
              </label>
              <input
                type="date"
                value={form.appointment_date}
                onChange={e => onChange('appointment_date', e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>
                Time <span className="text-red-400 normal-case tracking-normal">*</span>
              </label>
              <input
                type="time"
                value={form.appointment_time}
                onChange={e => onChange('appointment_time', e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          {/* Type + Duration */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Type</label>
              <select
                value={form.type}
                onChange={e => onChange('type', e.target.value)}
                className={selectCls}
              >
                {APPOINTMENT_TYPES.map(t => (
                  <option key={t} value={t} className="capitalize">{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Duration</label>
              <select
                value={form.duration_minutes}
                onChange={e => onChange('duration_minutes', Number(e.target.value))}
                className={selectCls}
              >
                {DURATION_OPTIONS.map(d => (
                  <option key={d} value={d}>{d} min</option>
                ))}
              </select>
            </div>
          </div>

          <div className="border-t border-gray-100" />

          {/* Status */}
          <div>
            <label className={labelCls}>Status</label>
            <div className="flex gap-2 flex-wrap">
              {(['Confirmed', 'Pending', 'Cancelled'] as const).map(s => {
                const style  = getStatusStyle(s);
                const active = (form.status as string).toLowerCase() === s.toLowerCase();
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onChange('status', s)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold border transition-all ${
                      active
                        ? `${style.bg} ${style.text} border-transparent ring-2 ${style.ring}`
                        : 'bg-white text-gray-400 border-gray-200 hover:border-gray-300 hover:text-gray-600'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${active ? style.dot : 'bg-gray-300'}`} />
                    {style.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-gray-100" />

          {/* Reason */}
          <div>
            <label className={labelCls}>Reason / Chief Complaint</label>
            <input
              type="text"
              placeholder="e.g. Annual checkup, follow-up on labs…"
              value={form.reason}
              onChange={e => onChange('reason', e.target.value)}
              className={inputCls}
            />
          </div>

          {/* Receptionist Notes */}
          <div>
            <label className={labelCls}>Receptionist Notes</label>
            <textarea
              rows={3}
              placeholder="Internal notes for staff…"
              value={form.receptionist_notes}
              onChange={e => onChange('receptionist_notes', e.target.value)}
              className={`${inputCls} resize-none`}
            />
          </div>

          {/* Fetch error banner */}
          {fetchError && (
            <div className="flex items-center gap-2 bg-amber-50 border border-amber-100 text-amber-700 text-xs rounded-lg px-3 py-2.5">
              <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              </svg>
              Could not load data — {fetchError}. Check your RLS policies in Supabase.
            </div>
          )}

          {/* Error banner */}
          {saveError && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-100 text-red-600 text-xs rounded-lg px-3 py-2.5">
              <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              </svg>
              {saveError}
            </div>
          )}

          {/* Success banner */}
          {saveSuccess && (
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-100 text-emerald-700 text-xs rounded-lg px-3 py-2.5">
              <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
              Appointment saved! Updating calendar…
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        <div className="px-6 py-4 bg-white border-t border-gray-100 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-5 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 hover:text-gray-700 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onSave}
            disabled={saving || saveSuccess}
            className="flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 rounded-lg transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {saving ? (
              <>
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                Saving…
              </>
            ) : saveSuccess ? (
              <>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                Saved!
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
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