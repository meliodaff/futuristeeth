'use client';

import React, { useState } from 'react';
import { DateRange, ReportTab } from './types';

// ── Date range filter ─────────────────────────────────────────────────────────
const DATE_OPTIONS: { label: string; value: string }[] = [
  { label: 'Week',    value: 'week'    },
  { label: 'Month',   value: 'month'   },
  { label: 'Quarter', value: 'quarter' },
  { label: 'Year',    value: 'year'    },
];

const isCustomRange = (v: DateRange): v is { from: string; to: string } =>
  typeof v === 'object' && v !== null;

export function DateRangeFilter({ value, onChange }: { value: DateRange; onChange: (r: DateRange) => void }) {
  const isCustomActive = isCustomRange(value);
  const [from, setFrom] = useState(isCustomActive ? value.from : '');
  const [to, setTo]     = useState(isCustomActive ? value.to   : '');
  const [showCustom, setShowCustom] = useState(isCustomActive);

  const handlePreset = (preset: DateRange) => {
    setShowCustom(false);
    onChange(preset);
  };

  const handleCustomClick = () => {
    setShowCustom(true);
  };

  const handleFromChange = (newFrom: string) => {
    setFrom(newFrom);
    if (newFrom && to && newFrom <= to) {
      onChange({ from: newFrom, to });
    }
  };

  const handleToChange = (newTo: string) => {
    setTo(newTo);
    if (from && newTo && from <= newTo) {
      onChange({ from, to: newTo });
    }
  };

  const dateError = from && to && from > to ? 'End date must be after start date' : '';

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
        {DATE_OPTIONS.map(o => (
          <button
            key={o.value}
            onClick={() => handlePreset(o.value as DateRange)}
            className={`cursor-pointer px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
              !isCustomActive && value === o.value
                ? 'bg-white text-gray-800 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {o.label}
          </button>
        ))}
        <button
          onClick={handleCustomClick}
          className={`cursor-pointer px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
            showCustom
              ? 'bg-white text-gray-800 shadow-sm'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Custom
        </button>
      </div>

      {showCustom && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1 text-xs text-gray-600">
            From
            <input
              type="date"
              value={from}
              onChange={e => handleFromChange(e.target.value)}
              className="ml-1 px-2 py-1 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-gray-400"
            />
          </label>
          <label className="flex items-center gap-1 text-xs text-gray-600">
            To
            <input
              type="date"
              value={to}
              onChange={e => handleToChange(e.target.value)}
              className="ml-1 px-2 py-1 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-gray-400"
            />
          </label>
          {dateError && (
            <span className="text-xs text-red-500">{dateError}</span>
          )}
        </div>
      )}
    </div>
  );
}

// ── Tab navigation ────────────────────────────────────────────────────────────
const TABS: { label: string; value: ReportTab; icon: React.ReactNode }[] = [
  {
    label: 'Financial',
    value: 'financial',
    icon: <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
  },
  {
    label: 'Scheduling',
    value: 'scheduling',
    icon: <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>,
  },
  {
    label: 'Patients',
    value: 'patients',
    icon: <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>,
  },
  {
    label: 'Admin',
    value: 'administrative',
    icon: <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>,
  },
];

export function TabNav({ value, onChange }: { value: ReportTab; onChange: (t: ReportTab) => void }) {
  return (
    <div className="flex gap-1 overflow-x-auto pb-1">
      {TABS.map(t => (
        <button
          key={t.value}
          onClick={() => onChange(t.value)}
          className={`cursor-pointer flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-all ${
            value === t.value
              ? 'bg-gray-800 text-white shadow-sm'
              : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
          }`}
        >
          {t.icon}
          {t.label}
        </button>
      ))}
    </div>
  );
}
