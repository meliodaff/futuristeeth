'use client';

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase/client';
import { DateRange, ReportTab } from '../_components/types';
import { DateRangeFilter, TabNav } from '../_components/Controls';

// ── CSV helpers ───────────────────────────────────────────────────────────────
function escapeCSVField(value: unknown): string {
  const str = value == null ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

function toCSV(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.map(escapeCSVField).join(','),
    ...rows.map(row => headers.map(h => escapeCSVField(row[h])).join(',')),
  ];
  return lines.join('\r\n');
}

function downloadCSV(csv: string, filename: string) {
  const a = document.createElement('a');
  a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
  a.download = filename;
  a.click();
}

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
  if (typeof range === 'object') return range;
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

      // ── Appointments + Financial + Inventory in parallel ──────────────────
      const [aptsResult, financialRes, inventoryRes] = await Promise.all([
        supabase
          .from('appointments')
          .select('appointment_id, patient_id, appointment_date, appointment_time, type, status, reason')
          .eq('doctor_id', doctorId)
          .gte('appointment_date', from)
          .lte('appointment_date', to)
          .order('appointment_date', { ascending: true }),
        fetch(`/api/reports/financial?from=${from}&to=${to}`),
        fetch(`/api/reports/inventory?from=${from}&to=${to}`),
      ]);

      if (aptsResult.error) throw new Error(aptsResult.error.message);
      const appointments = aptsResult.data ?? [];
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

      // ── Financial & Inventory results ─────────────────────────────────────
      if (!financialRes.ok) {
        const { error: msg } = await financialRes.json().catch(() => ({ error: 'Failed to fetch financial data' }));
        setError(msg ?? 'Failed to fetch financial data');
      } else {
        const { deposits, collections, arAging, prodVsColl } = await financialRes.json();
        setDeposits(deposits);
        setCollections(collections);
        setArAging(arAging);
        setProdVsColl(prodVsColl);
      }

      if (!inventoryRes.ok) {
        const { error: msg } = await inventoryRes.json().catch(() => ({ error: 'Failed to fetch inventory data' }));
        setError(msg ?? 'Failed to fetch inventory data');
      } else {
        const { inventory } = await inventoryRes.json();
        setInventory(inventory);
      }

      setExpenses([]);     // wire up to expenses table
      setAuditLog([]);     // wire up to audit_logs table

    } catch (err: any) {
      console.error('[Reports]', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [range, doctorId]);

  useEffect(() => { load(); }, [load]);

  const { from: exportFrom, to: exportTo } = getRange(range);

  // ── Determine if active tab has exportable data ───────────────────────────
  const hasData = (() => {
    if (tab === 'financial')      return deposits.length > 0;
    if (tab === 'scheduling')     return aptStatus.total > 0 || noShows.length > 0;
    if (tab === 'patients')       return newPatients.length > 0 || demographics != null;
    if (tab === 'administrative') return procedures.length > 0;
    return false;
  })();

  // ── Build CSV rows for active tab ─────────────────────────────────────────
  function buildCSVRows(): Record<string, unknown>[] {
    if (tab === 'financial') {
      return deposits.map(d => ({
        date: d.date,
        expected: d.expected,
        collected: d.collected,
        discrepancy: d.discrepancy,
      }));
    }
    if (tab === 'scheduling') {
      const summaryRow = {
        type: 'summary',
        scheduled: aptStatus.scheduled,
        completed: aptStatus.completed,
        cancelled: aptStatus.cancelled,
        noShow: aptStatus.noShow,
        total: aptStatus.total,
      };
      const noShowRows = noShows.map(n => ({
        type: 'no-show',
        patient_name: n.patient_name,
        noShowCount: n.noShowCount,
        lastMissed: n.lastMissed,
        scheduled: '',
        completed: '',
        cancelled: '',
        total: '',
      }));
      return [summaryRow, ...noShowRows];
    }
    if (tab === 'patients') {
      const npRows = newPatients.map(p => ({ section: 'new-patients', label: p.label, count: p.count }));
      const demoRows = demographics
        ? [
            ...demographics.ageGroups.map((g: { label: string; count: number }) => ({
              section: 'demographics-age',
              label: g.label,
              count: g.count,
            })),
            { section: 'demographics-gender', label: 'male',   count: demographics.gender.male },
            { section: 'demographics-gender', label: 'female', count: demographics.gender.female },
            { section: 'demographics-gender', label: 'other',  count: demographics.gender.other },
          ]
        : [];
      return [...npRows, ...demoRows];
    }
    if (tab === 'administrative') {
      return procedures.map(p => ({ type: p.type, count: p.count, percentage: p.percentage }));
    }
    return [];
  }

  function handleExportCSV() {
    const rows = buildCSVRows();
    if (rows.length === 0) return;
    const csv = toCSV(rows);
    downloadCSV(csv, `${tab}-report-${exportFrom}-${exportTo}.csv`);
  }

  function handleExportPDF() {
    document.body.classList.add('print-mode');
    window.print();
    document.body.classList.remove('print-mode');
  }

  return (
    <div className="space-y-5">

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Reports & Analytics</h1>
          <p className="text-sm text-gray-500 mt-0.5">Clinical, financial & operational insights</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <DateRangeFilter value={range} onChange={setRange} />
          <button
            onClick={handleExportCSV}
            disabled={!hasData || loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Export CSV
          </button>
          <button
            onClick={handleExportPDF}
            disabled={!hasData || loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            Export PDF
          </button>
        </div>
      </div>

      {/* ── Tab navigation ── */}
      <div className="print:hidden">
        <TabNav value={tab} onChange={setTab} />
      </div>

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