'use client';

import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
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

import {
  buildFuturisTeethPrintHeaderHtml,
  getFuturisTeethLogoUrl,
} from '@/lib/printing/companyHeader';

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
  InventoryExpiryRiskReport,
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

function normalizeAppointmentStatus(status: unknown): string {
  const value = String(status ?? '').toLowerCase().trim();
  return value.replace(/[-\s]+/g, '_');
}

type ExpenseGroupBy = 'supplier' | 'category' | 'month';

const EXPENSE_GROUP_LABELS: Record<ExpenseGroupBy, string> = {
  supplier: 'Supplier',
  category: 'Category',
  month: 'Month',
};

// ── Component ─────────────────────────────────────────────────────────────────
export default function ReportsClient() {
  const [tab,   setTab]   = useState<ReportTab>('financial');
  const [range, setRange] = useState<DateRange>('month');
  const expenseGroupBy: ExpenseGroupBy = 'supplier';
  const reportLocale = 'en-PH';
  const reportCurrency = 'PHP';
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
  const [expiryRisk,   setExpiryRisk]   = useState<any[]>([]);
  const [auditLog,     setAuditLog]     = useState<any[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { from, to } = getRange(range);

      // ── Appointments + Financial + Inventory in parallel ──────────────────
      const [aptsResult, financialRes, inventoryRes, administrativeRes] = await Promise.all([
        supabase
          .from('appointments')
          .select('appointment_id, patient_id, appointment_date, appointment_time, type, status, reason')
          .gte('appointment_date', from)
          .lte('appointment_date', to)
          .order('appointment_date', { ascending: true }),
        fetch(`/api/reports/financial?from=${from}&to=${to}`),
        fetch(`/api/reports/inventory?from=${from}&to=${to}`),
        fetch(`/api/reports/administrative?from=${from}&to=${to}&expenseGroupBy=${expenseGroupBy}`),
      ]);

      if (aptsResult.error) throw new Error(aptsResult.error.message);
      const appointments = aptsResult.data ?? [];
      const patientIds   = [...new Set(appointments.map((a: any) => a.patient_id))];

      // ── 1. Scheduling section ──────────────────────────────────────────────
      const statusCounts = appointments.reduce<Record<string, number>>((acc, appointment: any) => {
        const status = normalizeAppointmentStatus(appointment.status);
        acc[status] = (acc[status] ?? 0) + 1;
        return acc;
      }, {});

      const statusSummary = {
        scheduled:
          (statusCounts.scheduled ?? 0) +
          (statusCounts.pending ?? 0) +
          (statusCounts.confirmed ?? 0) +
          (statusCounts.in_progress ?? 0) +
          (statusCounts.re_scheduled ?? 0),
        completed: statusCounts.completed ?? 0,
        cancelled: (statusCounts.cancelled ?? 0) + (statusCounts.canceled ?? 0),
        noShow:    statusCounts.no_show ?? 0,
        total:     appointments.length,
      };
      setAptStatus(statusSummary);

      // No-shows per patient
      const noShowMap: Record<string, { count: number; last: string }> = {};
      appointments.filter((a: any) => normalizeAppointmentStatus(a.status) === 'no_show').forEach((a: any) => {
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
          .select('patient_id, first_name, last_name, display_id, date_of_birth, gender, created_at')
          .in('patient_id', patientIds);

        const pList = patients ?? [];

        // Patient map for name and display_id lookups
        const pMap: Record<string, string> = {};
        const pDisplayIdMap: Record<string, string> = {};
        pList.forEach((p: any) => { 
          pMap[p.patient_id] = `${p.first_name} ${p.last_name}`;
          pDisplayIdMap[p.patient_id] = p.display_id ?? 'PAT-???';
        });

        // No-shows with names and display_id
        setNoShows(Object.entries(noShowMap).map(([id, v]) => ({
          patient_id:   id,
          patient_display_id: pDisplayIdMap[id],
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
            patient_display_id: pDisplayIdMap[id],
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
              patient_display_id: pDisplayIdMap[a.patient_id],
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

      if (!administrativeRes.ok) {
        const { error: msg } = await administrativeRes.json().catch(() => ({ error: 'Failed to fetch administrative data' }));
        setError(msg ?? 'Failed to fetch administrative data');
      } else {
        const { expenses, auditLog, expiryRisk } = await administrativeRes.json();
        setExpenses(expenses ?? []);
        setAuditLog(auditLog ?? []);
        setExpiryRisk(expiryRisk ?? []);
      }

    } catch (err: any) {
      console.error('[Reports]', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [range, expenseGroupBy]);

  useEffect(() => { load(); }, [load]);

  const { from: exportFrom, to: exportTo } = getRange(range);

  // ── Determine if active tab has exportable data ───────────────────────────
  const hasData = (() => {
    if (tab === 'financial')      return deposits.length > 0 || collections.length > 0 || arAging.length > 0 || prodVsColl.length > 0;
    if (tab === 'scheduling')     return aptStatus.total > 0 || noShows.length > 0;
    if (tab === 'patients')       return newPatients.length > 0 || demographics != null;
    if (tab === 'administrative') return procedures.length > 0 || inventory.length > 0 || expiryRisk.length > 0 || auditLog.length > 0;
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
    if (rows.length === 0) {
      toast.error('No data to export.');
      return;
    }
    const csv = toCSV(rows);
    downloadCSV(csv, `${tab}-report-${exportFrom}-${exportTo}.csv`);
    toast.success('CSV exported successfully.');
  }

  function formatProcedureType(type: string) {
    return type.replace(/[_-]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }

  function formatNumberTo2Decimals(value: unknown): string {
    if (value === null || value === undefined) return '0.00';
    const num = parseFloat(String(value));
    return isNaN(num) ? String(value) : num.toFixed(2);
  }

  function buildPDFHtml(): string {
    const { from, to } = getRange(range);
    const generatedAt = new Date().toLocaleString('en-US', {
      year: 'numeric', month: 'short', day: '2-digit',
      hour: 'numeric', minute: '2-digit',
    });
    const logoUrl = getFuturisTeethLogoUrl(window.location.origin);
    const companyHeader = buildFuturisTeethPrintHeaderHtml(logoUrl, 'Reports & Analytics');

    const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const tableStyle = 'width:100%;border-collapse:collapse;font-size:12px;margin-bottom:16px;';
    const thStyle    = 'text-align:left;background:#f9fafb;border-bottom:1px solid #d1d5db;padding:8px;font-size:11px;color:#6b7280;text-transform:uppercase;';
    const tdStyle    = 'padding:8px;border-bottom:1px solid #f3f4f6;';
    const tdRStyle   = 'padding:8px;border-bottom:1px solid #f3f4f6;text-align:right;';

    let body = '';

    if (tab === 'financial') {
      body += `<h2 style="font-size:16px;margin:0 0 8px;">Deposit Reconciliation</h2>
        <table style="${tableStyle}"><thead><tr>
          <th style="${thStyle}">Date</th><th style="${thStyle}">Expected</th>
          <th style="${thStyle}">Collected</th><th style="${thStyle}">Discrepancy</th>
        </tr></thead><tbody>
        ${deposits.length === 0 ? `<tr><td colspan="4" style="${tdStyle}color:#9ca3af;">No data</td></tr>` :
          deposits.map((d: any) => `<tr>
            <td style="${tdStyle}">${esc(d.date)}</td>
            <td style="${tdRStyle}">${esc(formatNumberTo2Decimals(d.expected))}</td>
            <td style="${tdRStyle}">${esc(formatNumberTo2Decimals(d.collected))}</td>
            <td style="${tdRStyle}">${esc(formatNumberTo2Decimals(d.discrepancy))}</td>
          </tr>`).join('')}
        </tbody></table>`;

      body += `<h2 style="font-size:16px;margin:0 0 8px;">Collections</h2>
        <table style="${tableStyle}"><thead><tr>
          <th style="${thStyle}">Label</th><th style="${thStyle}">Amount</th>
        </tr></thead><tbody>
        ${collections.length === 0 ? `<tr><td colspan="2" style="${tdStyle}color:#9ca3af;">No data</td></tr>` :
          collections.map((c: any) => `<tr>
            <td style="${tdStyle}">${esc(c.label ?? c.month ?? c.date)}</td>
            <td style="${tdRStyle}">${esc(formatNumberTo2Decimals(c.amount ?? c.collected))}</td>
          </tr>`).join('')}
        </tbody></table>`;

      body += `<h2 style="font-size:16px;margin:0 0 8px;">AR Aging</h2>
        <table style="${tableStyle}"><thead><tr>
          <th style="${thStyle}">Patient</th><th style="${thStyle}">Balance</th><th style="${thStyle}">Age Bucket</th>
        </tr></thead><tbody>
        ${arAging.length === 0 ? `<tr><td colspan="3" style="${tdStyle}color:#9ca3af;">No outstanding balances</td></tr>` :
          arAging.map((a: any) => `<tr>
            <td style="${tdStyle}">${esc(a.patient_name)}</td>
            <td style="${tdRStyle}">${esc(formatNumberTo2Decimals(a.balance))}</td>
            <td style="${tdStyle}">${esc(a.bucket)}</td>
          </tr>`).join('')}
        </tbody></table>`;

      body += `<h2 style="font-size:16px;margin:0 0 8px;">Production vs Collection</h2>
        <table style="${tableStyle}"><thead><tr>
          <th style="${thStyle}">Month</th><th style="${thStyle}">Production</th>
          <th style="${thStyle}">Collection</th><th style="${thStyle}">Write-Off</th>
        </tr></thead><tbody>
        ${prodVsColl.length === 0 ? `<tr><td colspan="4" style="${tdStyle}color:#9ca3af;">No data</td></tr>` :
          prodVsColl.map((p: any) => `<tr>
            <td style="${tdStyle}">${esc(p.label)}</td>
            <td style="${tdRStyle}">${esc(formatNumberTo2Decimals(p.production))}</td>
            <td style="${tdRStyle}">${esc(formatNumberTo2Decimals(p.collection))}</td>
            <td style="${tdRStyle}">${esc(formatNumberTo2Decimals(p.writeOff))}</td>
          </tr>`).join('')}
        </tbody></table>`;

      body += `<h2 style="font-size:16px;margin:0 0 8px;">Expenses by ${esc(EXPENSE_GROUP_LABELS[expenseGroupBy])}</h2>
        <table style="${tableStyle}"><thead><tr>
          <th style="${thStyle}">${esc(EXPENSE_GROUP_LABELS[expenseGroupBy])}</th><th style="${thStyle}">Amount</th><th style="${thStyle}">Date</th>
        </tr></thead><tbody>
        ${expenses.length === 0 ? `<tr><td colspan="3" style="${tdStyle}color:#9ca3af;">No expense data for this period</td></tr>` :
          expenses.map((e: any) => `<tr>
            <td style="${tdStyle}">${esc(e.category ?? e.label)}</td>
            <td style="${tdRStyle}">${esc(formatNumberTo2Decimals(e.amount))}</td>
            <td style="${tdStyle}">${esc(e.date ?? '')}</td>
          </tr>`).join('')}
        </tbody></table>`;
    }

    if (tab === 'scheduling') {
      body += `<h2 style="font-size:16px;margin:0 0 8px;">Appointment Status Summary</h2>
        <table style="${tableStyle}"><thead><tr>
          <th style="${thStyle}">Scheduled</th><th style="${thStyle}">Completed</th>
          <th style="${thStyle}">Cancelled</th><th style="${thStyle}">No-Show</th><th style="${thStyle}">Total</th>
        </tr></thead><tbody><tr>
          <td style="${tdStyle}">${esc(aptStatus.scheduled)}</td>
          <td style="${tdStyle}">${esc(aptStatus.completed)}</td>
          <td style="${tdStyle}">${esc(aptStatus.cancelled)}</td>
          <td style="${tdStyle}">${esc(aptStatus.noShow)}</td>
          <td style="${tdStyle}font-weight:600;">${esc(aptStatus.total)}</td>
        </tr></tbody></table>`;

      body += `<h2 style="font-size:16px;margin:0 0 8px;">No-Show Patients</h2>
        <table style="${tableStyle}"><thead><tr>
          <th style="${thStyle}">Patient</th><th style="${thStyle}">No-Show Count</th><th style="${thStyle}">Last Missed</th>
        </tr></thead><tbody>
        ${noShows.length === 0 ? `<tr><td colspan="3" style="${tdStyle}color:#9ca3af;">No data</td></tr>` :
          noShows.map((n: any) => `<tr>
            <td style="${tdStyle}">${esc(n.patient_name)}</td>
            <td style="${tdRStyle}">${esc(n.noShowCount)}</td>
            <td style="${tdStyle}">${esc(n.lastMissed)}</td>
          </tr>`).join('')}
        </tbody></table>`;
    }

    if (tab === 'patients') {
      body += `<h2 style="font-size:16px;margin:0 0 8px;">New Patients</h2>
        <table style="${tableStyle}"><thead><tr>
          <th style="${thStyle}">Month</th><th style="${thStyle}">Count</th>
        </tr></thead><tbody>
        ${newPatients.length === 0 ? `<tr><td colspan="2" style="${tdStyle}color:#9ca3af;">No data</td></tr>` :
          newPatients.map((p: any) => `<tr>
            <td style="${tdStyle}">${esc(p.label)}</td>
            <td style="${tdRStyle}">${esc(p.count)}</td>
          </tr>`).join('')}
        </tbody></table>`;

      if (demographics) {
        body += `<h2 style="font-size:16px;margin:0 0 8px;">Demographics — Age Groups</h2>
          <table style="${tableStyle}"><thead><tr>
            <th style="${thStyle}">Age Group</th><th style="${thStyle}">Count</th>
          </tr></thead><tbody>
          ${demographics.ageGroups.map((g: any) => `<tr>
            <td style="${tdStyle}">${esc(g.label)}</td>
            <td style="${tdRStyle}">${esc(g.count)}</td>
          </tr>`).join('')}
          </tbody></table>`;

        body += `<h2 style="font-size:16px;margin:0 0 8px;">Demographics — Gender</h2>
          <table style="${tableStyle}"><thead><tr>
            <th style="${thStyle}">Gender</th><th style="${thStyle}">Count</th>
          </tr></thead><tbody>
            <tr><td style="${tdStyle}">Male</td><td style="${tdRStyle}">${esc(demographics.gender.male)}</td></tr>
            <tr><td style="${tdStyle}">Female</td><td style="${tdRStyle}">${esc(demographics.gender.female)}</td></tr>
            <tr><td style="${tdStyle}">Other</td><td style="${tdRStyle}">${esc(demographics.gender.other)}</td></tr>
          </tbody></table>`;
      }

      body += `<h2 style="font-size:16px;margin:0 0 8px;">Retention</h2>
        <table style="${tableStyle}"><thead><tr>
          <th style="${thStyle}">Type</th><th style="${thStyle}">Count</th>
        </tr></thead><tbody>
          <tr><td style="${tdStyle}">Retained (2+ visits)</td><td style="${tdRStyle}">${esc(retained)}</td></tr>
          <tr><td style="${tdStyle}">Churned (1 visit)</td><td style="${tdRStyle}">${esc(churned)}</td></tr>
        </tbody></table>`;
    }

    if (tab === 'administrative') {
      body += `<h2 style="font-size:16px;margin:0 0 8px;">Procedure / Treatment Production</h2>
        <table style="${tableStyle}"><thead><tr>
          <th style="${thStyle}">#</th><th style="${thStyle}">Procedure</th>
          <th style="${thStyle}">Count</th><th style="${thStyle}">Share</th>
        </tr></thead><tbody>
        ${procedures.length === 0 ? `<tr><td colspan="4" style="${tdStyle}color:#9ca3af;">No data</td></tr>` :
          procedures.map((p: any, i: number) => `<tr>
            <td style="${tdStyle}color:#9ca3af;">${i + 1}</td>
            <td style="${tdStyle}">${esc(formatProcedureType(p.type))}</td>
            <td style="${tdRStyle}">${esc(p.count)}</td>
            <td style="${tdRStyle}">${esc(p.percentage)}%</td>
          </tr>`).join('')}
        </tbody></table>`;

      body += `<h2 style="font-size:16px;margin:0 0 8px;">Inventory Usage</h2>
        <table style="${tableStyle}"><thead><tr>
          <th style="${thStyle}">Item</th><th style="${thStyle}">Used</th>
          <th style="${thStyle}">Remaining</th><th style="${thStyle}">Status</th>
        </tr></thead><tbody>
        ${inventory.length === 0 ? `<tr><td colspan="4" style="${tdStyle}color:#9ca3af;">No data</td></tr>` :
          inventory.map((item: any) => {
            const total = item.used + item.remaining;
            const pct   = total === 0 ? 0 : (item.remaining / total) * 100;
            const status = pct < 15 ? 'Low' : pct < 35 ? 'Medium' : 'OK';
            return `<tr>
              <td style="${tdStyle}">${esc(item.name)}</td>
              <td style="${tdRStyle}">${esc(item.used)} ${esc(item.unit)}</td>
              <td style="${tdRStyle}">${esc(item.remaining)} ${esc(item.unit)}</td>
              <td style="${tdStyle}">${esc(status)}</td>
            </tr>`;
          }).join('')}
        </tbody></table>`;

      body += `<h2 style="font-size:16px;margin:0 0 8px;">Inventory Expiry Risk</h2>
        <table style="${tableStyle}"><thead><tr>
          <th style="${thStyle}">Item</th><th style="${thStyle}">Lot</th>
          <th style="${thStyle}">Expiry</th><th style="${thStyle}">Remaining</th><th style="${thStyle}">Risk</th>
        </tr></thead><tbody>
        ${expiryRisk.length === 0 ? `<tr><td colspan="5" style="${tdStyle}color:#9ca3af;">No at-risk inventory batches</td></tr>` :
          expiryRisk.map((row: any) => `<tr>
            <td style="${tdStyle}">${esc(row.itemName)}</td>
            <td style="${tdStyle}">${esc(row.lotNumber || '—')}</td>
            <td style="${tdStyle}">${esc(row.expiryDate)}</td>
            <td style="${tdRStyle}">${esc(row.quantityRemaining)} ${esc(row.unit)}</td>
            <td style="${tdStyle}">${esc(row.riskLevel)}</td>
          </tr>`).join('')}
        </tbody></table>`;

      body += `<h2 style="font-size:16px;margin:0 0 8px;">Audit Log</h2>
        <table style="${tableStyle}"><thead><tr>
          <th style="${thStyle}">User</th><th style="${thStyle}">Action</th>
          <th style="${thStyle}">Detail</th><th style="${thStyle}">Timestamp</th>
        </tr></thead><tbody>
        ${auditLog.length === 0 ? `<tr><td colspan="4" style="${tdStyle}color:#9ca3af;">No audit logs for this period</td></tr>` :
          auditLog.map((entry: any) => `<tr>
            <td style="${tdStyle}font-weight:600;">${esc(entry.user)}</td>
            <td style="${tdStyle}">${esc(entry.action)}</td>
            <td style="${tdStyle}color:#6b7280;">${esc(entry.detail)}</td>
            <td style="${tdStyle}color:#6b7280;white-space:nowrap;">${esc(entry.timestamp)}</td>
          </tr>`).join('')}
        </tbody></table>`;
    }

    const tabLabel = tab.charAt(0).toUpperCase() + tab.slice(1);

    return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${esc(tabLabel)} Report — ${esc(from)} to ${esc(to)}</title>
    <style>
      body { font-family: Arial, sans-serif; color: #111827; margin: 24px; }
      h2 { color: #111827; }
      .muted { color: #6b7280; font-size: 12px; margin-bottom: 16px; }
      @media print { body { margin: 12mm; } }
    </style>
  </head>
  <body>
    ${companyHeader}
    <p class="muted">${esc(tabLabel)} Report &bull; ${esc(from)} to ${esc(to)} &bull; Generated on ${esc(generatedAt)}</p>
    ${body}
  </body>
</html>`;
  }

  function handleExportPDF() {
    const printWindow = window.open('', '_blank', 'width=1100,height=820');
    if (!printWindow) {
      toast.error('Please allow pop-ups to export the report.');
      return;
    }
    const html = buildPDFHtml();
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    window.setTimeout(() => { printWindow.print(); }, 180);
    toast.success('Report ready for printing.');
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
            className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Export CSV
          </button>
          <button
            onClick={handleExportPDF}
            disabled={!hasData || loading}
            className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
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
            <ExpenseReport
              data={expenses}
              loading={loading}
              locale={reportLocale}
              currency={reportCurrency}
              groupLabel={EXPENSE_GROUP_LABELS[expenseGroupBy]}
            />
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
            <InventoryExpiryRiskReport data={expiryRisk} loading={loading} />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <AuditLogReport           data={auditLog}   loading={loading} />
          </div>
        </div>
      )}

    </div>
  );
}