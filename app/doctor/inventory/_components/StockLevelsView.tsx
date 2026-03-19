"use client";

import { useMemo, useState } from "react";
import type { InventoryItem, StockItem } from "./types";

export default function StockLevelsView({
  stock,
  items,
}: {
  stock: StockItem[];
  items: InventoryItem[];
}) {
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "low" | "ok">("all");

  const locations = useMemo(() => {
    return Array.from(
      new Set(
        stock.map((entry) => entry.location?.location_name).filter(Boolean),
      ),
    ) as string[];
  }, [stock]);

  const filteredStock = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return stock.filter((entry) => {
      const item = items.find((row) => row.item_id === entry.item_id);
      const isLow = entry.quantity_available <= (item?.reorder_level || 10);

      const matchesSearch =
        keyword.length === 0 ||
        (entry.item?.item_name || "").toLowerCase().includes(keyword) ||
        (entry.item?.display_id || "").toLowerCase().includes(keyword) ||
        (entry.location?.location_name || "").toLowerCase().includes(keyword);

      const matchesLocation =
        locationFilter === "all" ||
        entry.location?.location_name === locationFilter;

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "low" && isLow) ||
        (statusFilter === "ok" && !isLow);

      return matchesSearch && matchesLocation && matchesStatus;
    });
  }, [items, locationFilter, search, statusFilter, stock]);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search item or location"
          className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500"
        />

        <select
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500"
        >
          <option value="all">All Locations</option>
          {locations.map((location) => (
            <option key={location} value={location}>
              {location}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "all" | "low" | "ok")
          }
          className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500"
        >
          <option value="all">All Statuses</option>
          <option value="low">Low Stock</option>
          <option value="ok">In Stock</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-200">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Item
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Location
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                  On Hand
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Reserved
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Available
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredStock.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-sm text-slate-600"
                  >
                    No stock rows match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredStock.map((entry) => {
                  const item = items.find(
                    (row) => row.item_id === entry.item_id,
                  );
                  const isLow =
                    entry.quantity_available <= (item?.reorder_level || 10);

                  return (
                    <tr
                      key={entry.stock_id}
                      className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50"
                    >
                      <td className="px-4 py-3 text-sm font-medium text-slate-900">
                        {entry.item?.item_name || "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700">
                        {entry.location?.location_name || "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700">
                        {entry.quantity_on_hand}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700">
                        {entry.quantity_reserved}
                      </td>
                      <td className="px-4 py-3 text-sm font-medium">
                        <span
                          className={
                            isLow ? "text-amber-700" : "text-emerald-700"
                          }
                        >
                          {entry.quantity_available}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${
                            isLow
                              ? "border-amber-200 bg-amber-50 text-amber-700"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {isLow ? "Low Stock" : "In Stock"}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
