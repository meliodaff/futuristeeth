"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type SearchOption = {
  id: string;
  primary: string;
  secondary?: string;
  imageUrl?: string | null;
};

type Props = {
  label: string;
  placeholder: string;
  value: string;
  options: SearchOption[];
  loading?: boolean;
  required?: boolean;
  disabled?: boolean;
  error?: string;
  onSelect: (id: string) => void;
};

const labelCls =
  "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600";

function Avatar({
  name,
  imageUrl,
}: {
  name: string;
  imageUrl?: string | null;
}) {
  const [imageErrored, setImageErrored] = useState(false);
  const normalizedImageUrl = typeof imageUrl === "string" ? imageUrl.trim() : "";

  if (normalizedImageUrl && !imageErrored) {
    return (
      <img
        src={normalizedImageUrl}
        alt={name}
        onError={() => setImageErrored(true)}
        className="h-5 w-5 flex-shrink-0 rounded-full object-cover"
      />
    );
  }

  const initials = name
    .split(" ")
    .map((word) => word[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const palette = [
    "bg-emerald-100 text-emerald-700",
    "bg-teal-100 text-teal-700",
    "bg-sky-100 text-sky-700",
    "bg-amber-100 text-amber-700",
    "bg-rose-100 text-rose-700",
  ];

  const color = palette[name.charCodeAt(0) % palette.length];

  return (
    <span
      className={`flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${color}`}
    >
      {initials}
    </span>
  );
}

export function SearchDropdown({
  label,
  placeholder,
  value,
  options,
  loading = false,
  required = false,
  disabled = false,
  error,
  onSelect,
}: Props) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const selected = options.find((option) => option.id === value);
  const filtered = query.trim()
    ? options.filter(
        (option) =>
          option.primary.toLowerCase().includes(query.toLowerCase()) ||
          (option.secondary ?? "").toLowerCase().includes(query.toLowerCase()),
      )
    : options;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setQuery("");
        setFocused(-1);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 10);
    } else {
      setFocused(-1);
    }
  }, [open]);

  useEffect(() => {
    if (focused >= 0 && listRef.current) {
      const element = listRef.current.children[focused] as HTMLElement;
      element?.scrollIntoView({ block: "nearest" });
    }
  }, [focused]);

  const handleSelect = useCallback(
    (id: string) => {
      onSelect(id);
      setOpen(false);
      setQuery("");
      setFocused(-1);
    },
    [onSelect],
  );

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (!open) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setFocused((current) => Math.min(current + 1, filtered.length - 1));
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setFocused((current) => Math.max(current - 1, -1));
      return;
    }

    if (event.key === "Enter" && focused >= 0) {
      event.preventDefault();
      handleSelect(filtered[focused].id);
      return;
    }

    if (event.key === "Escape") {
      setOpen(false);
      setQuery("");
    }
  };

  return (
    <div ref={containerRef} className="relative" onKeyDown={handleKeyDown}>
      <label className={labelCls}>
        {label}
        {required && (
          <span className="ml-0.5 normal-case tracking-normal text-red-400">
            *
          </span>
        )}
      </label>
      <p
        className={`mb-1.5 min-h-4 text-xs font-medium leading-4 text-red-500 ${
          error ? "opacity-100" : "opacity-0"
        }`}
      >
        {error || "This is required"}
      </p>

      <div
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => {
          if (!disabled) {
            setOpen((current) => !current);
            setQuery("");
          }
        }}
        className={[
          "flex w-full items-center gap-2 rounded-lg border bg-white px-3 py-2.5 text-sm transition",
          disabled
            ? "cursor-not-allowed bg-slate-50 opacity-50"
            : "cursor-pointer",
          error
            ? open
              ? "border-red-500 ring-1 ring-red-500"
              : "border-red-400 hover:border-red-500"
            : open
              ? "border-slate-500 ring-1 ring-slate-500"
              : "border-slate-300 hover:border-slate-400",
          value ? "text-slate-900" : "text-slate-400",
        ].join(" ")}
      >
        <svg
          className="h-4 w-4 flex-shrink-0 text-slate-400"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>

        <span className="flex-1 truncate">
          {selected ? (
            <span className="flex items-center gap-2">
              <Avatar
                name={selected.primary}
                imageUrl={selected.imageUrl}
              />
              <span className="truncate font-medium text-slate-900">
                {selected.primary}
              </span>
            </span>
          ) : (
            <span className="text-slate-400">{placeholder}</span>
          )}
        </span>

        {value && !disabled && (
          <button
            type="button"
            tabIndex={-1}
            onClick={(event) => {
              event.stopPropagation();
              onSelect("");
              setQuery("");
            }}
            className="flex-shrink-0 text-slate-400 transition hover:text-slate-600"
          >
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        )}

        <svg
          className={`h-4 w-4 flex-shrink-0 text-slate-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </div>

      {open && (
        <div className="absolute z-50 mt-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="border-b border-slate-200 p-2">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <svg
                className="h-3.5 w-3.5 flex-shrink-0 text-slate-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <input
                ref={inputRef}
                type="text"
                placeholder="Search..."
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setFocused(-1);
                }}
                onClick={(event) => event.stopPropagation()}
                className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setQuery("");
                    setFocused(-1);
                  }}
                  className="text-slate-400 transition hover:text-slate-600"
                >
                  <svg
                    className="h-3 w-3"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={3}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              )}
            </div>
          </div>

          {query && !loading && (
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-1.5">
              <p className="text-xs text-slate-500">
                {filtered.length === 0
                  ? "No results"
                  : `${filtered.length} result${filtered.length !== 1 ? "s" : ""}`}
              </p>
            </div>
          )}

          <ul ref={listRef} role="listbox" className="max-h-52 overflow-y-auto">
            {loading ? (
              [1, 2, 3].map((item) => (
                <li key={item} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="h-7 w-7 flex-shrink-0 animate-pulse rounded-full bg-slate-100" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 w-3/4 animate-pulse rounded bg-slate-100" />
                    <div className="h-2.5 w-1/2 animate-pulse rounded bg-slate-100" />
                  </div>
                </li>
              ))
            ) : filtered.length === 0 ? (
              <li className="px-4 py-6 text-center">
                <svg
                  className="mx-auto mb-2 h-8 w-8 text-slate-200"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.5}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
                <p className="text-sm text-slate-500">No results found</p>
                {query && (
                  <p className="mt-0.5 text-xs text-slate-400">
                    Try a different search term.
                  </p>
                )}
              </li>
            ) : (
              filtered.map((option, index) => (
                <li
                  key={option.id}
                  role="option"
                  aria-selected={option.id === value}
                  onClick={() => handleSelect(option.id)}
                  className={[
                    "flex cursor-pointer items-start gap-3 px-4 py-3 transition-colors",
                    index === focused ? "bg-teal-50" : "",
                    option.id === value ? "bg-teal-50" : "hover:bg-slate-50",
                  ].join(" ")}
                >
                  <Avatar name={option.primary} imageUrl={option.imageUrl} />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-sm ${
                        option.id === value
                          ? "font-semibold text-teal-700"
                          : "font-medium text-slate-800"
                      }`}
                    >
                      {option.primary}
                    </p>
                    {option.secondary && (
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {option.secondary}
                      </p>
                    )}
                  </div>
                  {option.id === value && (
                    <svg
                      className="h-4 w-4 flex-shrink-0 text-teal-500"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2.5}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 13l4 4L19 7"
                      />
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
