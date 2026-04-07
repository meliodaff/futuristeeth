"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FaSearch, FaUser } from "react-icons/fa";
import { searchPatientsAction } from "../actions/searchPatients";
import { PatientSearchResult } from "./types";

export default function PatientSearch() {
  const router = useRouter();
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<PatientSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (term.length < 2) {
      setResults([]);
      setOpen(false);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      setOpen(true);
      const res = await searchPatientsAction(term);
      setSearching(false);
      if (res.success) {
        setResults(res.data);
      } else {
        setResults([]);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [term]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    setTerm(val);
    if (val === "") {
      setResults([]);
      setOpen(false);
    }
  }

  function handleBlur() {
    setTimeout(() => setOpen(false), 150);
  }

  function handleSelect(result: PatientSearchResult) {
    router.push(`/receptionist/patients/${result.patient_id}`);
    setOpen(false);
    setTerm("");
    setResults([]);
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-teal-50 flex items-center justify-center shrink-0">
          <FaSearch className="text-[#045458] text-sm" />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-gray-900 leading-none">Quick Patient Search</h2>
          <p className="text-xs text-gray-400 mt-0.5">Find a patient by name or ID</p>
        </div>
      </div>

      {/* Search input */}
      <div className="p-5 flex-1">
        <div className="relative">
          <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-300 text-xs pointer-events-none" />
          <input
            type="text"
            value={term}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder="Search by name or patient ID..."
            className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm text-gray-800 placeholder-gray-400 outline-none focus:ring-2 focus:ring-[#045458]/20 focus:border-[#045458] transition-all bg-gray-50 focus:bg-white"
          />
        </div>

        {/* Dropdown */}
        {open && (
          <div className="mt-2 w-full bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden">
            {searching ? (
              <div className="flex items-center gap-2 px-4 py-3 text-sm text-gray-400">
                <span className="w-3 h-3 rounded-full border-2 border-gray-300 border-t-[#045458] animate-spin" />
                Searching...
              </div>
            ) : results.length === 0 ? (
              <div className="px-4 py-3 text-sm text-gray-400 text-center">
                No patients found for &ldquo;{term}&rdquo;
              </div>
            ) : (
              <ul>
                {results.map((result) => (
                  <li key={result.patient_id}>
                    <button
                      onMouseDown={() => handleSelect(result)}
                      className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-teal-50 transition-colors text-left group"
                    >
                      <div className="w-7 h-7 rounded-full bg-gray-100 group-hover:bg-teal-100 flex items-center justify-center shrink-0 transition-colors">
                        <FaUser className="text-gray-400 group-hover:text-[#045458] text-xs transition-colors" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-gray-800 truncate">
                          {result.first_name} {result.last_name}
                        </p>
                      </div>
                      <span className="text-xs font-mono text-gray-400 shrink-0">{result.display_id}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Hint text when idle */}
        {!open && term.length === 0 && (
          <p className="mt-3 text-xs text-gray-400 text-center">
            Type at least 2 characters to search
          </p>
        )}
      </div>
    </div>
  );
}
