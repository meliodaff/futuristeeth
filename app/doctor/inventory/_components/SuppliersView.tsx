"use client";

import { useMemo, useState } from "react";
import type { Supplier } from "./types";

export default function SuppliersView({
  suppliers,
}: {
  suppliers: Supplier[];
}) {
  const [search, setSearch] = useState("");
  const [cityFilter, setCityFilter] = useState("all");

  const cities = useMemo(() => {
    return Array.from(
      new Set(suppliers.map((supplier) => supplier.city).filter(Boolean)),
    ) as string[];
  }, [suppliers]);

  const filteredSuppliers = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return suppliers.filter((supplier) => {
      const matchesSearch =
        keyword.length === 0 ||
        supplier.supplier_name.toLowerCase().includes(keyword) ||
        (supplier.display_id || "").toLowerCase().includes(keyword) ||
        (supplier.contact_person || "").toLowerCase().includes(keyword) ||
        (supplier.email || "").toLowerCase().includes(keyword);

      const matchesCity = cityFilter === "all" || supplier.city === cityFilter;

      return matchesSearch && matchesCity;
    });
  }, [cityFilter, search, suppliers]);

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-start">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search supplier, contact, email, or ID"
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 sm:w-80"
        />

        <select
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 sm:w-48"
        >
          <option value="all">All Cities</option>
          {cities.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filteredSuppliers.length === 0 ? (
          <div className="col-span-full rounded-lg border border-slate-200 bg-white p-8 text-center text-slate-600">
            No suppliers match the selected filters.
          </div>
        ) : (
          filteredSuppliers.map((supplier) => (
            <div
              key={supplier.supplier_id}
              className="rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-blue-300"
            >
              <div className="mb-3 flex items-start justify-between gap-3">
                <h3 className="font-semibold text-slate-900">
                  {supplier.supplier_name}
                </h3>
                <span className="rounded bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">
                  {supplier.display_id}
                </span>
              </div>

              <div className="space-y-2 text-sm text-slate-600">
                {supplier.contact_person && (
                  <p>
                    <span className="font-medium text-slate-700">Contact:</span>{" "}
                    {supplier.contact_person}
                  </p>
                )}
                {supplier.email && (
                  <p>
                    <span className="font-medium text-slate-700">Email:</span>{" "}
                    {supplier.email}
                  </p>
                )}
                {supplier.phone && (
                  <p>
                    <span className="font-medium text-slate-700">Phone:</span>{" "}
                    {supplier.phone}
                  </p>
                )}
                {supplier.city && (
                  <p>
                    <span className="font-medium text-slate-700">City:</span>{" "}
                    {supplier.city}
                  </p>
                )}
                {supplier.payment_terms && (
                  <p>
                    <span className="font-medium text-slate-700">
                      Payment Terms:
                    </span>{" "}
                    {supplier.payment_terms}
                  </p>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
