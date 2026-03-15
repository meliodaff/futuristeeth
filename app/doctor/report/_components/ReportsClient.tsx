'use client';

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase/client';
import {
  DateRange,
  AppointmentSummaryData,
  ProcedureData,
  DemographicsData,
  CancellationData,
  PatientFrequencyData,
  ReportStats,
} from './types';
import DateRangeFilter        from './DateRangeFilter';
import AppointmentsSummary    from './AppointmentsSummary';
import MostCommonProcedures   from './MostCommonProcedures';
import PatientDemographics    from './PatientDemographics';
import NoShowCancellationRate from './NoShowCancellationRate';
import PatientTreatmentFrequency from './PatientTreatmentFrequency';

// ── Date range helpers ─────────────────────────────────────────────────────────
function getDateRange(range: DateRange): { from: string; to: string } {
  const now   = new Date();
  const toStr = (d: Date) => d.toISOString().split('T')[0];
  const to    = toStr(now);

  if (range === 'week') {
    const from = new Date(now);
    from.setDate(now.getDate() - 7);
    return { from: toStr(from), to };
  }
  if (range === 'month') {
    const from = new Date(now.getFullYear(), now.getMonth(), 1);
    return { from: toStr(from), to };
  }
  if (range === 'quarter') {
    const from = new Date(now);
    from.setMonth(now.getMonth() - 3);
    return { from: toStr(from), to };
  }
  // year
  const from = new Date(now.getFullYear(), 0, 1);
  return { from: toStr(from), to };
}

function groupByLabel(appointments: any[], range: DateRange) {
  const counts: Record<string, number> = {};
  appointments.forEach(a => {
    const d = new Date(a.appointment_date + 'T00:00:00');
    let label = '';
    if (range === 'week' || range === 'month') {
      label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } else if (range === 'quarter') {
      const week = Math.ceil(d.getDate() / 7);
      label = `W${week} ${d.toLocaleDateString('en-US', { month: 'short' })}`;
    } else {
      label = d.toLocaleDateString('en-US', { month: 'short' });
    }
    counts[label] = (counts[label] ?? 0) + 1;
  });
  return Object.entries(counts).map(([label, count]) => ({ label, count, color: '#059669' }));
}

// ── Component ──────────────────────────────────────────────────────────────────
export default function ReportsClient({ doctorId }: { doctorId: string }) {
  const [range,       setRange]       = useState<DateRange>('month');
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState<string | null>(null);

  const [summaryData,   setSummaryData]   = useState<AppointmentSummaryData[]>([]);
  const [stats,         setStats]         = useState<ReportStats>({ totalAppointments: 0, completed: 0, cancelled: 0, noShow: 0, newPatients: 0 });
  const [procedures,    setProcedures]    = useState<ProcedureData[]>([]);
  const [demographics,  setDemographics]  = useState<DemographicsData | null>(null);
  const [cancellations, setCancellations] = useState<CancellationData[]>([]);
  const [frequency,     setFrequency]     = useState<PatientFrequencyData[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const { from, to } = getDateRange(range);

      // ── 1. Appointments ────────────────────────────────────────────────────
      const { data: apts, error: aErr } = await supabase
        .from('appointments')
        .select('appointment_id, patient_id, appointment_date, appointment_time, type, status, reason')
        .eq('doctor_id', doctorId)
        .gte('appointment_date', from)
        .lte('appointment_date', to)
        .order('appointment_date', { ascending: true });

      if (aErr) throw new Error(aErr.message);
      const appointments = apts ?? [];

      // Summary bar data
      setSummaryData(groupByLabel(appointments, range));

      // Stats
      setStats({
        totalAppointments: appointments.length,
        completed:  appointments.filter(a => a.status === 'completed').length,
        cancelled:  appointments.filter(a => a.status === 'cancelled').length,
        noShow:     appointments.filter(a => a.status === 'no-show').length,
        newPatients: 0,
      });

      // ── 2. Procedures ──────────────────────────────────────────────────────
      const typeCounts: Record<string, number> = {};
      appointments.forEach(a => {
        if (a.type) typeCounts[a.type] = (typeCounts[a.type] ?? 0) + 1;
      });
      const total = appointments.length || 1;
      setProcedures(
        Object.entries(typeCounts)
          .sort(([, a], [, b]) => b - a)
          .slice(0, 8)
          .map(([type, count]) => ({ type, count, percentage: Math.round((count / total) * 100) }))
      );

      // ── 3. Demographics ────────────────────────────────────────────────────
      const patientIds = [...new Set(appointments.map(a => a.patient_id))];
      if (patientIds.length > 0) {
        const { data: patients } = await supabase
          .from('patients')
          .select('patient_id, date_of_birth, gender')
          .in('patient_id', patientIds);

        const ageGroups = [
          { label: '0–17',  min: 0,  max: 17  },
          { label: '18–34', min: 18, max: 34  },
          { label: '35–54', min: 35, max: 54  },
          { label: '55–74', min: 55, max: 74  },
          { label: '75+',   min: 75, max: 999 },
        ];
        const ageCounts = ageGroups.map(g => ({ label: g.label, count: 0 }));
        const genderCount = { male: 0, female: 0, other: 0 };

        (patients ?? []).forEach((p: any) => {
          // Age
          if (p.date_of_birth) {
            const age = Math.floor((Date.now() - new Date(p.date_of_birth).getTime()) / (365.25 * 24 * 3600 * 1000));
            const idx = ageGroups.findIndex(g => age >= g.min && age <= g.max);
            if (idx >= 0) ageCounts[idx].count++;
          }
          // Gender
          const g = (p.gender ?? '').toLowerCase();
          if (g === 'male' || g === 'm')        genderCount.male++;
          else if (g === 'female' || g === 'f') genderCount.female++;
          else if (p.gender)                    genderCount.other++;
        });

        setDemographics({ ageGroups: ageCounts, gender: genderCount });
      } else {
        setDemographics(null);
      }

      // ── 4. No-show & Cancellation trend ───────────────────────────────────
      const trendMap: Record<string, { noShow: number; cancelled: number }> = {};
      appointments.forEach(a => {
        const d = new Date(a.appointment_date + 'T00:00:00');
        const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        if (!trendMap[label]) trendMap[label] = { noShow: 0, cancelled: 0 };
        if (a.status === 'no-show')   trendMap[label].noShow++;
        if (a.status === 'cancelled') trendMap[label].cancelled++;
      });
      setCancellations(
        Object.entries(trendMap)
          .filter(([, v]) => v.noShow > 0 || v.cancelled > 0)
          .map(([label, v]) => ({ label, ...v }))
      );

      // ── 5. Patient frequency ───────────────────────────────────────────────
      const visitMap: Record<string, number> = {};
      appointments.forEach(a => { visitMap[a.patient_id] = (visitMap[a.patient_id] ?? 0) + 1; });
      const topIds = Object.entries(visitMap).sort(([, a], [, b]) => b - a).slice(0, 8).map(([id]) => id);

      if (topIds.length > 0) {
        const { data: freqPatients } = await supabase
          .from('patients')
          .select('patient_id, first_name, last_name')
          .in('patient_id', topIds);

        setFrequency(
          (freqPatients ?? []).map((p: any) => ({
            patient_id:   p.patient_id,
            patient_name: `${p.first_name} ${p.last_name}`,
            visit_count:  visitMap[p.patient_id] ?? 0,
          })).sort((a, b) => b.visit_count - a.visit_count)
        );
      } else {
        setFrequency([]);
      }

    } catch (err: any) {
      console.error('[Reports]', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [range, doctorId]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-5">

      {/* ── Page header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-emerald-900">Reports & Analytics</h1>
          <p className="text-sm text-emerald-600 mt-0.5">Insight into your clinical work</p>
        </div>
        <DateRangeFilter value={range} onChange={setRange} />
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* ── Row 1: Appointments Summary (full width) ── */}
      <AppointmentsSummary data={summaryData} stats={stats} loading={loading} />

      {/* ── Row 2: Procedures + Demographics ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <MostCommonProcedures  data={procedures}   loading={loading} />
        <PatientDemographics   data={demographics} loading={loading} />
      </div>

      {/* ── Row 3: No-show + Frequency ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <NoShowCancellationRate     data={cancellations} loading={loading} />
        <PatientTreatmentFrequency  data={frequency}     loading={loading} />
      </div>

    </div>
  );
}