"use client";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { APPOINTMENT_TYPES, DURATION_OPTIONS, formatLabel, NewAppointmentForm } from "@/app/receptionist/appointment/types";

type Props = { form: NewAppointmentForm; saving: boolean; saveError: string | null; saveSuccess: boolean; onClose: () => void; onSave: () => void; onChange: (field: keyof NewAppointmentForm, value: string | number) => void; };
type PatientOption = { patient_id: string; first_name: string; last_name: string; };
type DoctorOption = { doctor_id: string; first_name: string; last_name: string; schedule_start?: string | null; schedule_end?: string | null; available_days?: string[] | null; slot_duration?: number | null; };
type BookedAppointment = { appointment_time: string; duration_minutes: number | null; status: string; };

const inputCls = "w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 placeholder:text-gray-300 focus:border-gray-300 focus:outline-none hover:border-gray-300 transition";
const selectCls = "w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 focus:border-gray-300 focus:outline-none hover:border-gray-300 transition";
const labelCls = "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400";

const normalizeDay = (v: string) => v.trim().toLowerCase();
const dayAliases: Record<string, string[]> = { sunday:["sunday","sun","0"], monday:["monday","mon","1"], tuesday:["tuesday","tue","tues","2"], wednesday:["wednesday","wed","3"], thursday:["thursday","thu","thur","thurs","4"], friday:["friday","fri","5"], saturday:["saturday","sat","6"] };
const parseTime = (v?: string | null) => { if (!v) return NaN; const [h,m] = v.slice(0,5).split(":").map(Number); return (!isFinite(h)||!isFinite(m)) ? NaN : h*60+m; };
const toTime = (m: number) => `${String(Math.floor(m/60)).padStart(2,"0")}:${String(m%60).padStart(2,"0")}`;
const toLabel = (m: number) => new Date(`2000-01-01T${toTime(m)}:00`).toLocaleTimeString("en-PH",{hour:"numeric",minute:"2-digit",hour12:true});

export default function AddAppointmentModal({ form, saving, saveError, saveSuccess, onClose, onSave, onChange }: Props) {
  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [loadingPatients, setLoadingPatients] = useState(true);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [loadingAvailability, setLoadingAvailability] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [bookedAppointments, setBookedAppointments] = useState<BookedAppointment[]>([]);
  const [patientSearch, setPatientSearch] = useState("");

  useEffect(() => {
    supabase.from("patients").select("patient_id, first_name, last_name").order("first_name").then(({ data, error }) => {
      if (error) setFetchError(`Patients: ${error.message}`);
      else setPatients(data ?? []);
      setLoadingPatients(false);
    });
    supabase.from("doctors").select("doctor_id, first_name, last_name, schedule_start, schedule_end, available_days, slot_duration").order("first_name").then(({ data, error }) => {
      if (error) setFetchError(`Doctors: ${error.message}`);
      else setDoctors((data ?? []).map((d: any) => ({ doctor_id: d.doctor_id, first_name: d.first_name??"", last_name: d.last_name??"", schedule_start: d.schedule_start??null, schedule_end: d.schedule_end??null, available_days: Array.isArray(d.available_days)?d.available_days:null, slot_duration: Number(d.slot_duration||0)||null })));
      setLoadingDoctors(false);
    });
  }, []);

  useEffect(() => {
    if (!form.doctor_id || !form.appointment_date) { setBookedAppointments([]); return; }
    setLoadingAvailability(true);
    supabase.from("appointments").select("appointment_time, duration_minutes, status").eq("doctor_id", form.doctor_id).eq("appointment_date", form.appointment_date).then(({ data, error }) => {
      if (!error) setBookedAppointments((data||[]).filter((a:any) => !["cancelled","completed","no_show"].includes(String(a.status||"").toLowerCase())) as BookedAppointment[]);
      setLoadingAvailability(false);
    });
  }, [form.doctor_id, form.appointment_date]);

  const selectedDoctor = doctors.find(d => d.doctor_id === form.doctor_id);
  const appointmentDayName = form.appointment_date ? normalizeDay(new Date(`${form.appointment_date}T00:00:00`).toLocaleDateString("en-US",{weekday:"long"})) : "";
  const doctorAvailable = !appointmentDayName || !selectedDoctor?.available_days?.length || selectedDoctor.available_days.some(day => dayAliases[appointmentDayName]?.includes(normalizeDay(String(day))));

  const availableTimeOptions = useMemo(() => {
    if (!selectedDoctor || !form.appointment_date || !doctorAvailable) return [];
    const start = parseTime(selectedDoctor.schedule_start), end = parseTime(selectedDoctor.schedule_end);
    const dur = Number(form.duration_minutes), step = selectedDoctor.slot_duration || 15;
    if (!isFinite(start) || !isFinite(end) || !isFinite(dur) || end <= start) return [];
    const options = [];
    for (let cur = start; cur <= end - dur; cur += step) {
      const overlaps = bookedAppointments.filter(a => a.status === "confirmed").some(a => { const bs = parseTime(a.appointment_time), be = bs + Number(a.duration_minutes||0); return cur < be && cur + dur > bs; });
      options.push({ value: toTime(cur), label: toLabel(cur), disabled: overlaps });
    }
    return options;
  }, [bookedAppointments, doctorAvailable, form.appointment_date, form.duration_minutes, selectedDoctor]);

  const filteredPatients = patients.filter(p => `${p.first_name} ${p.last_name}`.toLowerCase().includes(patientSearch.toLowerCase()));
  const selectedPatient = patients.find(p => p.patient_id === form.patient_id);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[2px]" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>
        <div className="border-b border-gray-100 bg-white px-6 py-5 flex-shrink-0">
          <h3 className="text-base font-bold tracking-wide text-gray-900">New Appointment</h3>
          <p className="mt-0.5 text-sm font-medium text-gray-600">Fill in the details below to schedule.</p>
        </div>
        <div className="flex-1 overflow-y-auto">
          <div className="space-y-4 px-6 py-5">
            {/* Patient */}
            <div>
              <label className={labelCls}>Patient *</label>
              <input type="text" placeholder="Search patient..." value={patientSearch} onChange={e => setPatientSearch(e.target.value)} className={inputCls} />
              {patientSearch && (
                <div className="mt-1 max-h-40 overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-sm">
                  {loadingPatients ? <p className="px-3 py-2 text-sm text-gray-500">Loading...</p>
                  : filteredPatients.length === 0 ? <p className="px-3 py-2 text-sm text-gray-500">No patients found</p>
                  : filteredPatients.map(p => (
                    <button key={p.patient_id} type="button" onClick={() => { onChange("patient_id", p.patient_id); setPatientSearch(`${p.first_name} ${p.last_name}`); }} className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 transition-colors">
                      {p.first_name} {p.last_name}
                    </button>
                  ))}
                </div>
              )}
              {selectedPatient && !patientSearch.includes(selectedPatient.first_name) && (
                <p className="mt-1 text-xs text-emerald-600">Selected: {selectedPatient.first_name} {selectedPatient.last_name}</p>
              )}
            </div>
            {/* Doctor */}
            <div>
              <label className={labelCls}>Doctor *</label>
              <select value={form.doctor_id} onChange={e => onChange("doctor_id", e.target.value)} className={selectCls}>
                <option value="">-- Select Doctor --</option>
                {loadingDoctors ? <option disabled>Loading...</option> : doctors.map(d => <option key={d.doctor_id} value={d.doctor_id}>{d.first_name} {d.last_name}</option>)}
              </select>
            </div>
            {/* Date + Duration */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Date *</label>
                <input type="date" value={form.appointment_date} onChange={e => onChange("appointment_date", e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Duration</label>
                <div className="flex flex-wrap gap-2">
                  {DURATION_OPTIONS.map(d => {
                    const active = Number(form.duration_minutes) === d;
                    return <button key={d} type="button" onClick={() => onChange("duration_minutes", d)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${active ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"}`}>{d} min</button>;
                  })}
                </div>
              </div>
            </div>
            {/* Time slots */}
            <div>
              <label className={labelCls}>Time *</label>
              <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4">
                {!form.appointment_date ? <p className="text-sm text-gray-500">Select a date first.</p>
                : !doctorAvailable ? <p className="text-sm text-amber-700">Doctor not available on this day.</p>
                : loadingAvailability ? <p className="text-sm text-gray-500">Loading available times...</p>
                : availableTimeOptions.length === 0 ? <p className="text-sm text-gray-500">No available time slots.</p>
                : (
                  <div className="space-y-3">
                    <div>
                      <p className="mb-2 text-xs font-semibold text-gray-600">Available:</p>
                      <div className="flex flex-wrap gap-2">
                        {availableTimeOptions.filter(o => !o.disabled).map(opt => {
                          const active = form.appointment_time === opt.value;
                          return <button key={opt.value} type="button" onClick={() => onChange("appointment_time", opt.value)} className={`rounded-lg border-2 px-3 py-2 text-xs font-semibold transition-all ${active ? "border-blue-500 bg-blue-50 text-blue-700" : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:border-emerald-400"}`}>{opt.label}</button>;
                        })}
                      </div>
                    </div>
                    {availableTimeOptions.filter(o => o.disabled).length > 0 && (
                      <div>
                        <p className="mb-2 text-xs font-semibold text-gray-600">Unavailable (Booked):</p>
                        <div className="flex flex-wrap gap-2">
                          {availableTimeOptions.filter(o => o.disabled).map(opt => <button key={opt.value} type="button" disabled className="cursor-not-allowed rounded-lg border-2 border-gray-200 bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-400">{opt.label}</button>)}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
            {/* Type */}
            <div>
              <label className={labelCls}>Type</label>
              <select value={form.type} onChange={e => onChange("type", e.target.value)} className={selectCls}>
                {APPOINTMENT_TYPES.map(t => <option key={t} value={t}>{formatLabel(t)}</option>)}
              </select>
            </div>
            {/* Reason */}
            <div>
              <label className={labelCls}>Reason / Chief Complaint</label>
              <input type="text" placeholder="e.g. Annual checkup..." value={form.reason} onChange={e => onChange("reason", e.target.value)} className={inputCls} />
            </div>
            {/* Notes */}
            <div>
              <label className={labelCls}>Receptionist Notes</label>
              <textarea rows={3} placeholder="Internal notes for staff..." value={form.receptionist_notes} onChange={e => onChange("receptionist_notes", e.target.value)} className={`${inputCls} resize-none`} />
            </div>
            {fetchError && <div className="rounded-lg border border-amber-100 bg-amber-50 px-3 py-2.5 text-xs text-amber-700">{fetchError}</div>}
            {saveError && <div className="rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs text-red-600">{saveError}</div>}
            {saveSuccess && <div className="rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700">Appointment saved! Updating calendar...</div>}
          </div>
        </div>
        <div className="border-t border-gray-100 flex gap-3 px-6 py-6 flex-shrink-0 bg-white">
          <button onClick={onClose} className="flex-1 rounded-xl bg-gray-400 py-2.5 text-sm font-semibold text-white hover:bg-gray-500 active:scale-[0.98] transition-all">Cancel</button>
          <button onClick={onSave} disabled={saving||saveSuccess} className="flex-1 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 transition-all">{saving?"Saving...":saveSuccess?"Saved!":"Save Appointment"}</button>
        </div>
      </div>
    </div>
  );
}