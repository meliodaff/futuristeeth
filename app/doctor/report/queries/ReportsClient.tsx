'use client';

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase/client';
import { DateRange, ReportTab } from '../_components/types';
import { DateRangeFilter, TabNav } from '../_components/Controls';

// Financial
import {
  DepositReconciliation,
  CollectionsReport,
  ARAgingReport,
  ProductionVsCollectionReport,
  ExpenseReport,
} from './FinancialReports';

// Scheduling
import {
  AppointmentStatusReport,
  NoShowReport,
  UnscheduledTreatmentReport,
  RecallReport,
} from './SchedulingReports';

// Patients
import {
  NewPatientReport,
  PatientDemographicsReport,
  RetentionReport,
} from './PatientReports';

// Administrative
import {
  ProcedureProductionReport,
  InventoryUsageReport,
  AuditLogReport,
} from './AdministrativeReports';

// ── Date helpers ──────────────────────────────────────────────────────────────
function getRange(range: DateRange) {
  const now = new Date();
  const fmt = (d: Date) => d.toISOString().split('T')[0];
  if (range === 'week')    { const f = new Date(now); f.setDate(now.getDate() - 7); return { from: fmt(f), to: fmt(now) }; }
  if (range === 'month')   { return { from: fmt(new Date(now.getFullYear(), now.getMonth(), 1)), to: fmt(now) }; }
  if (range === 'quarter') { const f = new Date(now); f.setMonth(now.getMonth() - 3); return { from: fmt(f), to: fmt(now) }; }
  return { from: fmt(new Date(now.getFullYear(), 0, 1)), to: fmt(now) };
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function ReportsClient({ doctorId }: { doctorId: string }) {
  const [tab,   setTab]   = useState<ReportTab>('financial');
  const [range, setRange] = useState<DateRange>('month');
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState<string | null>(null);

  // ── State for each section ─────────────────────────────────────────────────
  // Financial
  const [deposits,    setDeposits]    = useState<any[]>([]);
  const [collections, setCollections] = useState<any[]>([]);
  const [arAging,     setArAging]     = useState<any[]>([]);
  const [prodVsColl,  setProdVsColl]  = useState<any[]>([]);
  const [expenses,    setExpenses]    = useState<any[]>([]);
  // Scheduling
  const [aptStatus,    setAptStatus]    = useState({ scheduled: 0, completed: 0, cancelled: 0, noShow: 0, total: 0 });
  const [noShows,      setNoShows]      = useState<any[]>([]);
  const [unscheduled,  setUnscheduled]  = useState<any[]>([]);
  const [recalls,      setRecalls]      = useState<any[]>([]);
  // Patients
  const [newPatients,  setNewPatients]  = useState<any[]>([]);
  const [demographics, setDemographics] = useState<any>(null);
  const [retained,     setRetained]     = useState(0);
  const [churned,      setChurned]      = useState(0);
  // Admin
  const [procedures,   setProcedures]   = useState<any[]>([]);
  const [inventory,    setInventory]    = useState<any[]>([]);
  const [auditLog,     setAuditLog]     = useState<any[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { from, to } = getRange(range);

      // ── Appointments (core data for many sections) ─────────────────────────
      const { data: apts, error: aErr } = await supabase
        .from('appointments')
        .select('appointment_id, patient_id, appointment_date, appointment_time, type, status, reason')
        .eq('doctor_id', doctorId)
        .gte('appointment_date', from)
        .lte('appointment_date', to)
        .order('appointment_date', { ascending: true });

      if (aErr) throw new Error(aErr.message);
      const appointments = apts ?? [];
      const patientIds   = [...new Set(appointments.map((a: any) => a.patient_id))];

      // ── 1. Scheduling section ──────────────────────────────────────────────
      const statusSummary = {
        scheduled: appointments.filter((a: any) => a.status === 'scheduled').length,
        completed: appointments.filter((a: any) => a.status === 'completed').length,
        cancelled: appointments.filter((a: any) => a.status === 'cancelled').length,
        noShow:    appointments.filter((a: any) => a.status === 'no-show').length,
        total:     appointments.length,
      };
      setAptStatus(statusSummary);

      // No-shows per patient
      const noShowMap: Record<string, { count: number; last: string }> = {};
      appointments.filter((a: any) => a.status === 'no-show').forEach((a: any) => {
        if (!noShowMap[a.patient_id]) noShowMap[a.patient_id] = { count: 0, last: a.appointment_date };
        noShowMap[a.patient_id].count++;
        if (a.appointment_date > noShowMap[a.patient_id].last) noShowMap[a.patient_id].last = a.appointment_date;
      });

      // Procedure production (also used in admin)
      const typeCounts: Record<string, number> = {};
      appointments.forEach((a: any) => { if (a.type) typeCounts[a.type] = (typeCounts[a.type] ?? 0) + 1; });
      const total = appointments.length || 1;
      setProcedures(
        Object.entries(typeCounts).sort(([, a], [, b]) => (b as number) - (a as number)).slice(0, 10)
          .map(([type, count]) => ({ type, count, percentage: Math.round(((count as number) / total) * 100) }))
      );

      // Collections by date
      const colMap: Record<string, number> = {};
      appointments.filter((a: any) => a.status === 'completed').forEach((a: any) => {
        const d = new Date(a.appointment_date + 'T00:00:00');
        const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        colMap[label] = (colMap[label] ?? 0) + 500; // placeholder ₱500/appointment
      });
      setCollections(Object.entries(colMap).map(([label, amount]) => ({ label, amount })));

      // Production vs collection
      const pvcMap: Record<string, { production: number; collection: number; writeOff: number }> = {};
      appointments.forEach((a: any) => {
        const d = new Date(a.appointment_date + 'T00:00:00');
        const label = d.toLocaleDateString('en-US', { month: 'short' });
        if (!pvcMap[label]) pvcMap[label] = { production: 0, collection: 0, writeOff: 0 };
        pvcMap[label].production += 800;
        if (a.status === 'completed') pvcMap[label].collection += 650;
        if (a.status === 'cancelled') pvcMap[label].writeOff   += 150;
      });
      setProdVsColl(Object.entries(pvcMap).map(([label, v]) => ({ label, ...v })));

      // ── 2. Patients ────────────────────────────────────────────────────────
      if (patientIds.length > 0) {
        const { data: patients } = await supabase
          .from('patients')
          .select('patient_id, first_name, last_name, date_of_birth, gender, created_at')
          .in('patient_id', patientIds);

        const pList = patients ?? [];

        // Patient map for name lookups
        const pMap: Record<string, string> = {};
        pList.forEach((p: any) => { pMap[p.patient_id] = `${p.first_name} ${p.last_name}`; });

        // No-shows with names
        setNoShows(Object.entries(noShowMap).map(([id, v]) => ({
          patient_id:   id,
          patient_name: pMap[id] ?? 'Unknown',
          noShowCount:  v.count,
          lastMissed:   v.last,
        })));

        // New patients (created in range)
        const newPts = pList.filter((p: any) => p.created_at && p.created_at.slice(0, 10) >= from);
        const npMap: Record<string, number> = {};
        newPts.forEach((p: any) => {
          const mo = new Date(p.created_at).toLocaleDateString('en-US', { month: 'short' });
          npMap[mo] = (npMap[mo] ?? 0) + 1;
        });
        setNewPatients(Object.entries(npMap).map(([label, count]) => ({ label, count })));

        // Demographics
        const ageGroups = [
          { label: '0–17', min: 0, max: 17 }, { label: '18–34', min: 18, max: 34 },
          { label: '35–54', min: 35, max: 54 }, { label: '55–74', min: 55, max: 74 },
          { label: '75+', min: 75, max: 999 },
        ];
        const ageCounts = ageGroups.map(g => ({ label: g.label, count: 0 }));
        const gender    = { male: 0, female: 0, other: 0 };
        pList.forEach((p: any) => {
          if (p.date_of_birth) {
            const age = Math.floor((Date.now() - new Date(p.date_of_birth).getTime()) / (365.25 * 24 * 3600 * 1000));
            const idx = ageGroups.findIndex(g => age >= g.min && age <= g.max);
            if (idx >= 0) ageCounts[idx].count++;
          }
          const g = (p.gender ?? '').toLowerCase();
          if (g === 'male' || g === 'm') gender.male++;
          else if (g === 'female' || g === 'f') gender.female++;
          else if (p.gender) gender.other++;
        });
        setDemographics({ ageGroups: ageCounts, gender });

        // Retention: patients with >1 appointment = retained
        const visitCount: Record<string, number> = {};
        appointments.forEach((a: any) => { visitCount[a.patient_id] = (visitCount[a.patient_id] ?? 0) + 1; });
        setRetained(Object.values(visitCount).filter((v) => (v as number) > 1).length);
        setChurned(Object.values(visitCount).filter((v) => (v as number) === 1).length);

        // Recall: patients with last visit > 90 days ago
        const lastVisitMap: Record<string, string> = {};
        appointments.filter((a: any) => a.status === 'completed').forEach((a: any) => {
          if (!lastVisitMap[a.patient_id] || a.appointment_date > lastVisitMap[a.patient_id])
            lastVisitMap[a.patient_id] = a.appointment_date;
        });
        const today = new Date();
        const recallList = Object.entries(lastVisitMap)
          .map(([id, date]) => ({
            patient_id:   id,
            patient_name: pMap[id] ?? 'Unknown',
            lastVisit:    date,
            daysOverdue:  Math.floor((today.getTime() - new Date(date + 'T00:00:00').getTime()) / (1000 * 60 * 60 * 24)) - 90,
          }))
          .filter(r => r.daysOverdue > 0);
        setRecalls(recallList);

        // Unscheduled (placeholder — completed apts without followup)
        setUnscheduled(
          appointments
            .filter((a: any) => a.status === 'completed' && a.reason)
            .slice(0, 8)
            .map((a: any) => ({
              patient_id:      a.patient_id,
              patient_name:    pMap[a.patient_id] ?? 'Unknown',
              treatment:       a.reason ?? a.type,
              recommendedDate: a.appointment_date,
            }))
        );
      }

      // ── Placeholder data for financial/admin (replace with real tables) ────
      setDeposits([]);     // wire up to payments/bills table
      setArAging([]);      // wire up to bills table with overdue logic
      setExpenses([]);     // wire up to expenses table
      setInventory([]);    // wire up to inventory table
      setAuditLog([]);     // wire up to audit_logs table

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

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Reports & Analytics</h1>
          <p className="text-sm text-gray-500 mt-0.5">Clinical, financial & operational insights</p>
        </div>
        <DateRangeFilter value={range} onChange={setRange} />
      </div>

      {/* ── Tab navigation ── */}
      <TabNav value={tab} onChange={setTab} />

      {error && (
        <div className="bg-white border border-red-200 rounded-lg px-4 py-3 text-sm text-red-500">
          {error}
        </div>
      )}

      {/* ── Section: Financial ── */}
      {tab === 'financial' && (
        <div className="space-y-5">
          <DepositReconciliation      data={deposits}   loading={loading} />
          <CollectionsReport          data={collections} loading={loading} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <ARAgingReport            data={arAging}    loading={loading} />
            <ExpenseReport            data={expenses}   loading={loading} />
          </div>
          <ProductionVsCollectionReport data={prodVsColl} loading={loading} />
        </div>
      )}

      {/* ── Section: Scheduling ── */}
      {tab === 'scheduling' && (
        <div className="space-y-5">
          <AppointmentStatusReport    data={aptStatus}   loading={loading} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <NoShowReport             data={noShows}     loading={loading} />
            <RecallReport             data={recalls}     loading={loading} />
          </div>
          <UnscheduledTreatmentReport data={unscheduled} loading={loading} />
        </div>
      )}

      {/* ── Section: Patients ── */}
      {tab === 'patients' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <NewPatientReport         data={newPatients}  loading={loading} />
            <RetentionReport          retained={retained} churned={churned} loading={loading} />
          </div>
          <PatientDemographicsReport  data={demographics} loading={loading} />
        </div>
      )}

      {/* ── Section: Administrative ── */}
      {tab === 'administrative' && (
        <div className="space-y-5">
          <ProcedureProductionReport  data={procedures} loading={loading} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <InventoryUsageReport     data={inventory}  loading={loading} />
            <AuditLogReport           data={auditLog}   loading={loading} />
          </div>
        </div>
      )}

    </div>
  );
}