'use client';

import { useEffect, useState } from 'react';
import { Card, CardHeader, StatCard, EmptyState, Shimmer, BarRow, fmt, Badge } from '../_components/ui';
import {
  DepositRecord, CollectionRecord, ARAgingRecord,
  ProductionVsCollection, ExpenseRecord,
} from '../_components/types';

// ── 1a. Daily Deposit / Reconciliation ───────────────────────────────────────
export function DepositReconciliation({ data, loading }: { data: DepositRecord[]; loading: boolean }) {
  const ITEMS_PER_PAGE = 10;
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(data.length / ITEMS_PER_PAGE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const pageData = data.slice(startIndex, endIndex);

  useEffect(() => {
    setCurrentPage(1);
  }, [data]);

  return (
    <Card>
      <CardHeader
        icon={<svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" /></svg>}
        title="Daily Transactions"
        subtitle="Recorded vs. actual transaction amounts"
      />
      <div className="p-5">
        {loading ? (
          <div className="space-y-2">{[1,2,3,4].map(i => <Shimmer key={i} className="h-10 w-full" />)}</div>
        ) : data.length === 0 ? <EmptyState message="No transaction records for this period" /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left text-xs font-semibold text-gray-400 pb-2">Date</th>
                  <th className="text-right text-xs font-semibold text-gray-400 pb-2">Recorded</th>
                  <th className="text-right text-xs font-semibold text-gray-400 pb-2">Actual</th>
                  <th className="text-right text-xs font-semibold text-gray-400 pb-2">Variance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {pageData.map((r, i) => (
                  <tr key={i} className="hover:bg-gray-50 transition-colors">
                    <td className="py-2.5 text-gray-700">{r.date}</td>
                    <td className="py-2.5 text-right text-gray-700">{fmt(r.expected)}</td>
                    <td className="py-2.5 text-right text-gray-700">{fmt(r.collected)}</td>
                    <td className={`py-2.5 text-right font-semibold ${r.discrepancy < 0 ? 'text-red-500' : r.discrepancy > 0 ? 'text-green-600' : 'text-gray-500'}`}>
                      {r.discrepancy === 0 ? '—' : fmt(Math.abs(r.discrepancy))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3 mt-3">
              <span className="text-xs text-gray-500">
                Showing {data.length === 0 ? 0 : startIndex + 1}–{Math.min(endIndex, data.length)} of {data.length}
              </span>
              <div className="flex gap-1.5">
                <button
                  onClick={() => setCurrentPage(1)}
                  disabled={safeCurrentPage === 1}
                  className="px-2 py-1 text-xs border border-gray-200 rounded-md text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >First</button>
                <button
                  onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                  disabled={safeCurrentPage === 1}
                  className="px-2 py-1 text-xs border border-gray-200 rounded-md text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >Previous</button>
                <span className="px-2 py-1 text-xs text-gray-500">
                  Page {safeCurrentPage} of {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                  disabled={safeCurrentPage === totalPages}
                  className="px-2 py-1 text-xs border border-gray-200 rounded-md text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >Next</button>
                <button
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={safeCurrentPage === totalPages}
                  className="px-2 py-1 text-xs border border-gray-200 rounded-md text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >Last</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

// ── 1b. Collections Report ────────────────────────────────────────────────────
export function CollectionsReport({ data, loading }: { data: CollectionRecord[]; loading: boolean }) {
  const total = data.reduce((s, d) => s + d.amount, 0);
  const max   = Math.max(...data.map(d => d.amount), 1);

  return (
    <Card>
      <CardHeader
        icon={<svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
        title="Collections Report"
        subtitle="Payments received by period"
      />
      <div className="p-5 space-y-4">
        {loading ? (
          <div className="space-y-3">{[1,2,3,4,5].map(i => <Shimmer key={i} className="h-6 w-full" />)}</div>
        ) : data.length === 0 ? <EmptyState message="No collection data for this period" /> : (
          <>
            <div className="bg-gray-50 rounded-xl p-4 flex justify-between items-center">
              <p className="text-sm text-gray-500 font-medium">Total Collected</p>
              <p className="text-xl font-bold text-gray-800">{fmt(total)}</p>
            </div>
            <div className="space-y-2.5">
              {data.map((d, i) => <BarRow key={i} label={d.label} value={d.amount} max={max} color="bg-gray-400" />)}
            </div>
          </>
        )}
      </div>
    </Card>
  );
}

// ── 1c. A/R Aging ─────────────────────────────────────────────────────────────
const BUCKET_COLORS: Record<string, string> = {
  '0-30':  'bg-green-50 text-green-700 border-green-100',
  '31-60': 'bg-amber-50 text-amber-700 border-amber-100',
  '61-90': 'bg-orange-50 text-orange-700 border-orange-100',
  '90+':   'bg-red-50 text-red-600 border-red-100',
};

export function ARAgingReport({ data, loading }: { data: ARAgingRecord[]; loading: boolean }) {
  const ITEMS_PER_PAGE = 10;
  const [currentPage, setCurrentPage] = useState(1);

  const bucketTotals = data.reduce<Record<string, number>>((acc, r) => {
    acc[r.bucket] = (acc[r.bucket] ?? 0) + r.balance; return acc;
  }, {});

  const totalPages = Math.max(1, Math.ceil(data.length / ITEMS_PER_PAGE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const pageData = data.slice(startIndex, endIndex);

  useEffect(() => {
    setCurrentPage(1);
  }, [data]);

  return (
    <Card>
      <CardHeader
        icon={<svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
        title="Accounts Receivable Aging"
        subtitle="Outstanding balances by age"
      />
      <div className="p-5">
        {loading ? (
          <div className="space-y-2">{[1,2,3,4].map(i => <Shimmer key={i} className="h-10 w-full" />)}</div>
        ) : data.length === 0 ? <EmptyState message="No outstanding balances" /> : (
          <>
            {/* Bucket summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
              {(['0-30','31-60','61-90','90+'] as const).map(b => (
                <div key={b} className={`rounded-lg p-3 border text-center ${BUCKET_COLORS[b]}`}>
                  <p className="text-xs font-semibold">{b} days</p>
                  <p className="text-base font-bold mt-0.5">{fmt(bucketTotals[b] ?? 0)}</p>
                </div>
              ))}
            </div>
            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left text-xs font-semibold text-gray-400 pb-2">Patient ID</th>
                    <th className="text-left text-xs font-semibold text-gray-400 pb-2">Patient</th>
                    <th className="text-center text-xs font-semibold text-gray-400 pb-2">Age</th>
                    <th className="text-right text-xs font-semibold text-gray-400 pb-2">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {pageData.map((r, i) => (
                    <tr key={i} className="hover:bg-gray-50 transition-colors">
                      <td className="py-2.5 text-gray-500 font-mono text-xs">{r.patient_display_id}</td>
                      <td className="py-2.5 text-gray-700">{r.patient_name}</td>
                      <td className="py-2.5 text-center">
                        <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${BUCKET_COLORS[r.bucket]}`}>{r.bucket}d</span>
                      </td>
                      <td className="py-2.5 text-right font-semibold text-gray-800">{fmt(r.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3 mt-3">
              <span className="text-xs text-gray-500">
                Showing {data.length === 0 ? 0 : startIndex + 1}–{Math.min(endIndex, data.length)} of {data.length}
              </span>
              <div className="flex gap-1.5">
                <button
                  onClick={() => setCurrentPage(1)}
                  disabled={safeCurrentPage === 1}
                  className="px-2 py-1 text-xs border border-gray-200 rounded-md text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >First</button>
                <button
                  onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                  disabled={safeCurrentPage === 1}
                  className="px-2 py-1 text-xs border border-gray-200 rounded-md text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >Previous</button>
                <span className="px-2 py-1 text-xs text-gray-500">
                  Page {safeCurrentPage} of {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                  disabled={safeCurrentPage === totalPages}
                  className="px-2 py-1 text-xs border border-gray-200 rounded-md text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >Next</button>
                <button
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={safeCurrentPage === totalPages}
                  className="px-2 py-1 text-xs border border-gray-200 rounded-md text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >Last</button>
              </div>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}

// ── 1d. Production vs Collection ──────────────────────────────────────────────
export function ProductionVsCollectionReport({ data, loading }: { data: ProductionVsCollection[]; loading: boolean }) {
  const totals = data.reduce((acc, d) => ({
    production: acc.production + d.production,
    collection: acc.collection + d.collection,
    writeOff:   acc.writeOff + d.writeOff,
  }), { production: 0, collection: 0, writeOff: 0 });

  return (
    <Card>
      <CardHeader
        icon={<svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10" /></svg>}
        title="Production vs. Collection"
        subtitle="Billed vs. collected, including write-offs"
      />
      <div className="p-5">
        {loading ? (
          <div className="space-y-3"><div className="grid grid-cols-3 gap-3">{[1,2,3].map(i => <Shimmer key={i} className="h-16" />)}</div><Shimmer className="h-40 mt-4" /></div>
        ) : data.length === 0 ? <EmptyState message="No production data for this period" /> : (
          <>
            <div className="grid grid-cols-3 gap-3 mb-5">
              <StatCard label="Production" value={fmt(totals.production)} />
              <StatCard label="Collected"  value={fmt(totals.collection)} />
              <StatCard label="Write-offs" value={fmt(totals.writeOff)}   />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    {['Period','Production','Collected','Write-off'].map(h => (
                      <th key={h} className={`text-xs font-semibold text-gray-400 pb-2 ${h === 'Period' ? 'text-left' : 'text-right'}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {data.map((d, i) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className="py-2.5 text-gray-700">{d.label}</td>
                      <td className="py-2.5 text-right text-gray-700">{fmt(d.production)}</td>
                      <td className="py-2.5 text-right text-green-600 font-medium">{fmt(d.collection)}</td>
                      <td className="py-2.5 text-right text-red-500">{fmt(d.writeOff)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}

// ── 1e. Expense Report ────────────────────────────────────────────────────────
export function ExpenseReport({
  data,
  loading,
  locale = 'en-PH',
  currency = 'PHP',
  groupLabel = 'Category',
}: {
  data: ExpenseRecord[];
  loading: boolean;
  locale?: string;
  currency?: string;
  groupLabel?: string;
}) {
  const total = data.reduce((s, d) => s + d.amount, 0);
  const max   = Math.max(...data.map(d => d.amount), 1);

  const formatCurrency = (value: number) => {
    try {
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(value);
    } catch {
      return fmt(value);
    }
  };

  return (
    <Card>
      <CardHeader
        icon={<svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" /></svg>}
        title="Expense Report"
        subtitle="Overhead, suppliers & staff salary"
      />
      <div className="p-5 space-y-4">
        {loading ? (
          <div className="space-y-3">{[1,2,3,4].map(i => <Shimmer key={i} className="h-6 w-full" />)}</div>
        ) : data.length === 0 ? <EmptyState message="No expense data for this period" /> : (
          <>
            <div className="bg-gray-50 rounded-xl p-4 flex justify-between items-center">
              <p className="text-sm text-gray-500 font-medium">Total Expenses</p>
              <p className="text-xl font-bold text-gray-800">{formatCurrency(total)}</p>
            </div>
            <div className="space-y-2.5">
              {data.sort((a,b) => b.amount - a.amount).map((d, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="text-xs text-gray-500 w-32 flex-shrink-0 truncate" title={`${groupLabel}: ${d.category}`}>{d.category}</span>
                  <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-gray-400 rounded-full transition-all duration-500" style={{ width: `${(d.amount / max) * 100}%` }} />
                  </div>
                  <span className="text-xs font-semibold text-gray-700 w-24 text-right">{formatCurrency(d.amount)}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </Card>
  );
}