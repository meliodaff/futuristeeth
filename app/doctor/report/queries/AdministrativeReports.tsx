'use client';

import { useEffect, useState } from 'react';
import { Card, CardHeader, EmptyState, Shimmer, BarRow } from '../_components/ui';
import { ProcedureProduction, InventoryItem, InventoryExpiryRiskItem, AuditLogEntry } from '../_components/types';

function formatProcedureType(type: string) {
  return type.replace(/[_-]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function toTitleCase(value: string) {
  return String(value || '')
    .replace(/[_-]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

function formatAuditAction(action: string) {
  return toTitleCase(action || 'unknown_action');
}

function getActionBadgeClass(action: string) {
  const normalized = String(action || '').toLowerCase();

  if (normalized.includes('delete') || normalized.includes('remove')) {
    return 'bg-red-50 text-red-700 border-red-100';
  }
  if (normalized.includes('create') || normalized.includes('insert') || normalized.includes('add')) {
    return 'bg-green-50 text-green-700 border-green-100';
  }
  if (normalized.includes('update') || normalized.includes('edit') || normalized.includes('approve') || normalized.includes('confirm')) {
    return 'bg-blue-50 text-blue-700 border-blue-100';
  }

  return 'bg-gray-50 text-gray-700 border-gray-100';
}

function formatAuditDetail(detail: string) {
  const raw = String(detail || '').trim();
  if (!raw) return 'Unknown Entity';

  const normalizedRaw = raw.toLowerCase();
  if (normalizedRaw === 'unknown_table' || normalizedRaw === 'activity') {
    return 'Activity';
  }

  // Preserve descriptive summaries as-is.
  if (!raw.includes('#') && raw.includes(' ') && !raw.includes('_') && !raw.includes('-')) {
    return raw;
  }

  const [tableName, recordIdRaw] = raw.split(/\s+/, 2);
  const entity = toTitleCase(tableName || 'activity');

  if (!recordIdRaw) return entity;

  const cleanId = recordIdRaw.replace(/^#/, '');
  const shortId = cleanId.length > 12 ? `${cleanId.slice(0, 8)}...` : cleanId;
  return `${entity} #${shortId}`;
}

function formatAuditTimestamp(timestamp: string) {
  if (!timestamp) return 'Unknown Time';

  const parsed = new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) return timestamp;

  const date = parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const time = parsed.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });

  return `${date} • ${time}`;
}

// ── 4a. Procedure / Treatment Production ─────────────────────────────────────
export function ProcedureProductionReport({ data, loading }: { data: ProcedureProduction[]; loading: boolean }) {
  const max = Math.max(...data.map(d => d.count), 1);

  return (
    <Card>
      <CardHeader
        icon={<svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" /></svg>}
        title="Procedure / Treatment Production"
        subtitle="Most performed procedures for inventory planning"
      />
      <div className="p-5 space-y-3">
        {loading ? (
          <div className="space-y-3">{[1,2,3,4,5].map(i => <Shimmer key={i} className="h-6 w-full" />)}</div>
        ) : data.length === 0 ? <EmptyState message="No procedure data" /> : (
          data.map((d, i) => (
            <div key={i} className="flex items-center gap-3 group">
              <span className="text-xs text-gray-400 w-4 text-right flex-shrink-0">{i + 1}</span>
              <span className="text-xs text-gray-600 w-28 flex-shrink-0 truncate">{formatProcedureType(d.type)}</span>
              <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-gray-400 rounded-full transition-all duration-500" style={{ width: `${(d.count / max) * 100}%` }} />
              </div>
              <span className="text-xs font-semibold text-gray-700 w-6 text-right">{d.count}</span>
              <span className="text-xs text-gray-400 w-8 text-right">{d.percentage}%</span>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}

// ── 4b. Inventory Usage Report ────────────────────────────────────────────────
export function InventoryUsageReport({ data, loading }: { data: InventoryItem[]; loading: boolean }) {
  const ITEMS_PER_PAGE = 10;
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [data]);

  const totalPages = Math.max(1, Math.ceil(data.length / ITEMS_PER_PAGE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const pageData = data.slice(startIndex, endIndex);

  return (
    <Card>
      <CardHeader
        icon={<svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>}
        title="Inventory Usage Report"
        subtitle="Material usage to prevent over/under-ordering"
      />
      <div className="p-5">
        {loading ? (
          <div className="space-y-3">{[1,2,3,4].map(i => <Shimmer key={i} className="h-12 w-full" />)}</div>
        ) : data.length === 0 ? <EmptyState message="No inventory data" /> : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    {['Item','Used','Remaining','Status'].map(h => (
                      <th key={h} className={`text-xs font-semibold text-gray-400 pb-2 pr-4 ${h === 'Item' ? 'text-left' : 'text-right'}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {pageData.map((item, i) => {
                    const total = item.used + item.remaining;
                    const pct   = total === 0 ? 0 : (item.remaining / total) * 100;
                    const status = pct < 15 ? { label: 'Low',    cls: 'bg-red-50 text-red-600' }
                                 : pct < 35 ? { label: 'Medium', cls: 'bg-amber-50 text-amber-700' }
                                 :            { label: 'OK',     cls: 'bg-green-50 text-green-700' };
                    return (
                      <tr key={i} className="hover:bg-gray-50">
                        <td className="py-2.5 pr-4 text-gray-700 font-medium">{item.name}</td>
                        <td className="py-2.5 pr-4 text-right text-gray-500">{item.used} {item.unit}</td>
                        <td className="py-2.5 pr-4 text-right text-gray-700">{item.remaining} {item.unit}</td>
                        <td className="py-2.5 text-right">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${status.cls}`}>{status.label}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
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
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={safeCurrentPage === 1}
                  className="px-2 py-1 text-xs border border-gray-200 rounded-md text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >Previous</button>
                <span className="px-2 py-1 text-xs text-gray-500">
                  Page {safeCurrentPage} of {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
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

// ── 4c. Inventory Expiry Risk ───────────────────────────────────────────────
export function InventoryExpiryRiskReport({ data, loading }: { data: InventoryExpiryRiskItem[]; loading: boolean }) {
  const ITEMS_PER_PAGE = 10;
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [data]);

  const totalPages = Math.max(1, Math.ceil(data.length / ITEMS_PER_PAGE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const pageData = data.slice(startIndex, endIndex);

  const riskBadgeClass: Record<InventoryExpiryRiskItem['riskLevel'], string> = {
    expired: 'bg-red-50 text-red-700',
    critical: 'bg-rose-50 text-rose-700',
    warning: 'bg-amber-50 text-amber-700',
    upcoming: 'bg-blue-50 text-blue-700',
  };

  const riskLabel: Record<InventoryExpiryRiskItem['riskLevel'], string> = {
    expired: 'Expired',
    critical: '< 30d',
    warning: '< 60d',
    upcoming: 'Upcoming',
  };

  return (
    <Card>
      <CardHeader
        icon={<svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01M10.29 3.86l-8.2 14.2A1 1 0 003 19h18a1 1 0 00.87-1.5l-8.2-14.2a1 1 0 00-1.74 0z" /></svg>}
        title="Inventory Expiry Risk"
        subtitle="Batches nearing or past expiry"
      />
      <div className="p-5">
        {loading ? (
          <div className="space-y-3">{[1,2,3,4].map(i => <Shimmer key={i} className="h-12 w-full" />)}</div>
        ) : data.length === 0 ? <EmptyState message="No at-risk inventory batches" /> : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    {['Item','Lot','Expiry','Remaining','Risk'].map(h => (
                      <th key={h} className={`text-xs font-semibold text-gray-400 pb-2 pr-4 ${h === 'Item' || h === 'Lot' || h === 'Expiry' ? 'text-left' : 'text-right'}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {pageData.map((row, i) => (
                    <tr key={`${row.itemName}-${row.lotNumber}-${i}`} className="hover:bg-gray-50">
                      <td className="py-2.5 pr-4 text-gray-700 font-medium">{row.itemName}</td>
                      <td className="py-2.5 pr-4 text-gray-500">{row.lotNumber || '—'}</td>
                      <td className="py-2.5 pr-4 text-gray-700">{row.expiryDate}</td>
                      <td className="py-2.5 pr-4 text-right text-gray-700">{row.quantityRemaining} {row.unit}</td>
                      <td className="py-2.5 text-right">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${riskBadgeClass[row.riskLevel]}`}>{riskLabel[row.riskLevel]}</span>
                      </td>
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

// ── 4d. Audit Log ─────────────────────────────────────────────────────────────
export function AuditLogReport({ data, loading }: { data: AuditLogEntry[]; loading: boolean }) {
  return (
    <Card>
      <CardHeader
        icon={<svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>}
        title="User Productivity / Audit Log"
        subtitle="Staff actions & system changes"
      />
      <div className="p-5">
        {loading ? (
          <div className="space-y-3">{[1,2,3,4,5].map(i => <Shimmer key={i} className="h-12 w-full" />)}</div>
        ) : data.length === 0 ? <EmptyState message="No audit logs for this period" /> : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {data.map((entry, i) => (
              <div key={i} className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors border border-gray-100">
                <div className="w-7 h-7 bg-gray-100 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-xs font-bold text-gray-500">{entry.user.charAt(0).toUpperCase()}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-gray-700">{entry.user}</span>
                    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getActionBadgeClass(entry.action)}`}>
                      {formatAuditAction(entry.action)}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 truncate mt-0.5">{formatAuditDetail(entry.detail)}</p>
                </div>
                <span className="text-xs text-gray-400 flex-shrink-0 whitespace-nowrap">{formatAuditTimestamp(entry.timestamp)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}