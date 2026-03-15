'use client';

import { useState, useRef, useEffect, useCallback } from 'react';

export type SearchOption = {
  id: string;
  primary: string;
  secondary?: string;
};

type Props = {
  label: string;
  placeholder: string;
  value: string;
  options: SearchOption[];
  loading?: boolean;
  required?: boolean;
  disabled?: boolean;
  onSelect: (id: string) => void;
};

const labelCls = 'block text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1.5';

// Colored avatar from initials
function Avatar({ name }: { name: string }) {
  const initials = name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const palette  = [
    'bg-emerald-100 text-emerald-700',
    'bg-blue-100 text-blue-700',
    'bg-violet-100 text-violet-700',
    'bg-amber-100 text-amber-700',
    'bg-rose-100 text-rose-700',
  ];
  const color = palette[name.charCodeAt(0) % palette.length];
  return (
    <span className={`w-7 h-7 ${color} rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0`}>
      {initials}
    </span>
  );
}

export function SearchDropdown({
  label, placeholder, value, options,
  loading = false, required = false, disabled = false,
  onSelect,
}: Props) {
  const [query,   setQuery]   = useState('');
  const [open,    setOpen]    = useState(false);
  const [focused, setFocused] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef     = useRef<HTMLInputElement>(null);
  const listRef      = useRef<HTMLUListElement>(null);

  const selected = options.find(o => o.id === value);

  const filtered = query.trim()
    ? options.filter(o =>
        o.primary.toLowerCase().includes(query.toLowerCase()) ||
        (o.secondary ?? '').toLowerCase().includes(query.toLowerCase()),
      )
    : options;

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false); setQuery(''); setFocused(-1);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Auto-focus search input when opened
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 10);
    else setFocused(-1);
  }, [open]);

  // Scroll focused item into view
  useEffect(() => {
    if (focused >= 0 && listRef.current) {
      const el = listRef.current.children[focused] as HTMLElement;
      el?.scrollIntoView({ block: 'nearest' });
    }
  }, [focused]);

  const handleSelect = useCallback((id: string) => {
    onSelect(id); setOpen(false); setQuery(''); setFocused(-1);
  }, [onSelect]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    if      (e.key === 'ArrowDown') { e.preventDefault(); setFocused(f => Math.min(f + 1, filtered.length - 1)); }
    else if (e.key === 'ArrowUp')   { e.preventDefault(); setFocused(f => Math.max(f - 1, -1)); }
    else if (e.key === 'Enter' && focused >= 0) { e.preventDefault(); handleSelect(filtered[focused].id); }
    else if (e.key === 'Escape')    { setOpen(false); setQuery(''); }
  };

  return (
    <div ref={containerRef} className="relative" onKeyDown={handleKeyDown}>
      <label className={labelCls}>
        {label}
        {required && <span className="text-red-400 normal-case tracking-normal ml-0.5">*</span>}
      </label>

      {/* ── Trigger button ── */}
      <div
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => { if (!disabled) { setOpen(p => !p); setQuery(''); } }}
        className={[
          'w-full flex items-center gap-2 px-3 py-2.5 text-sm bg-white border rounded-lg transition',
          disabled ? 'opacity-50 cursor-not-allowed bg-gray-50' : 'cursor-pointer',
          open ? 'border-gray-300' : 'border-gray-200 hover:border-gray-300',
          value ? 'text-gray-800' : 'text-gray-300',
        ].join(' ')}
      >
        <svg className="w-4 h-4 text-gray-300 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <span className="flex-1 truncate">
          {selected
            ? <span className="flex items-center gap-2"><Avatar name={selected.primary} /><span className="text-gray-800 font-medium truncate">{selected.primary}</span></span>
            : <span className="text-gray-300">{placeholder}</span>
          }
        </span>
        {value && !disabled && (
          <button type="button" tabIndex={-1}
            onClick={e => { e.stopPropagation(); onSelect(''); setQuery(''); }}
            className="text-gray-300 hover:text-gray-500 transition flex-shrink-0"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
        <svg className={`w-4 h-4 text-gray-300 flex-shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </div>

      {/* ── Dropdown panel ── */}
      {open && (
        <div className="absolute z-50 mt-1 w-full bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden">

          {/* Search input */}
          <div className="p-2 border-b border-gray-100">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg">
              <svg className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                ref={inputRef}
                type="text"
                placeholder="Search…"
                value={query}
                onChange={e => { setQuery(e.target.value); setFocused(-1); }}
                onClick={e => e.stopPropagation()}
                className="flex-1 text-sm bg-transparent focus:outline-none placeholder:text-gray-300 text-gray-800"
              />
              {query && (
                <button type="button"
                  onClick={e => { e.stopPropagation(); setQuery(''); setFocused(-1); }}
                  className="text-gray-300 hover:text-gray-500 transition"
                >
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          </div>

          {/* Result count */}
          {query && !loading && (
            <div className="px-4 py-1.5 bg-gray-50 border-b border-gray-100">
              <p className="text-xs text-gray-400">
                {filtered.length === 0 ? 'No results' : `${filtered.length} result${filtered.length !== 1 ? 's' : ''}`}
              </p>
            </div>
          )}

          {/* List */}
          <ul ref={listRef} role="listbox" className="max-h-52 overflow-y-auto">
            {loading ? (
              [1, 2, 3].map(i => (
                <li key={i} className="px-4 py-2.5 flex items-center gap-3">
                  <div className="w-7 h-7 rounded-full bg-gray-100 animate-pulse flex-shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 bg-gray-100 rounded animate-pulse w-3/4" />
                    <div className="h-2.5 bg-gray-100 rounded animate-pulse w-1/2" />
                  </div>
                </li>
              ))
            ) : filtered.length === 0 ? (
              <li className="px-4 py-6 text-center">
                <svg className="w-8 h-8 text-gray-200 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <p className="text-sm text-gray-400">No results found</p>
                {query && <p className="text-xs text-gray-300 mt-0.5">Try a different search term</p>}
              </li>
            ) : (
              filtered.map((o, idx) => (
                <li
                  key={o.id}
                  role="option"
                  aria-selected={o.id === value}
                  onClick={() => handleSelect(o.id)}
                  className={[
                    'px-4 py-2.5 flex items-center gap-3 cursor-pointer transition-colors',
                    idx === focused ? 'bg-emerald-50' : '',
                    o.id === value ? 'bg-emerald-50' : 'hover:bg-gray-50',
                  ].join(' ')}
                >
                  <Avatar name={o.primary} />
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm truncate ${o.id === value ? 'font-semibold text-emerald-700' : 'font-medium text-gray-800'}`}>
                      {o.primary}
                    </p>
                    {o.secondary && <p className="text-xs text-gray-400 mt-0.5 truncate">{o.secondary}</p>}
                  </div>
                  {o.id === value && (
                    <svg className="w-4 h-4 text-emerald-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}