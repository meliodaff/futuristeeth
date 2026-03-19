"use client";

import { useMemo, useState } from "react";
import type { InventoryItem, StockItem } from "./types";

export default function InventoryItemsView({
  items,
  stock,
}: {
  items: InventoryItem[];
  stock: StockItem[];
}) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "ok">("all");

  const categories = useMemo(() => {
    return Array.from(
      new Set(
        items.map((item) => item.category?.category_name).filter(Boolean),
      ),
    ) as string[];
  }, [items]);

  const availableByItemId = useMemo(() => {
    const map = new Map<string, number>();

    for (const entry of stock) {
      map.set(
        entry.item_id,
        (map.get(entry.item_id) || 0) + (entry.quantity_available || 0),
      );
    }

    return map;
  }, [stock]);

  const filteredItems = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return items.filter((item) => {
      const available = availableByItemId.get(item.item_id) || 0;
      const reorderLevel = item.reorder_level || 10;
      const isLow = available <= reorderLevel;

      const matchesSearch =
        keyword.length === 0 ||
        item.item_name.toLowerCase().includes(keyword) ||
        (item.display_id || "").toLowerCase().includes(keyword) ||
        (item.sku || "").toLowerCase().includes(keyword);

      const matchesCategory =
        categoryFilter === "all" ||
        item.category?.category_name === categoryFilter;

      const matchesStock =
        stockFilter === "all" ||
        (stockFilter === "low" && isLow) ||
        (stockFilter === "ok" && !isLow);

      return matchesSearch && matchesCategory && matchesStock;
    });
  }, [availableByItemId, categoryFilter, items, search, stockFilter]);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search item, display ID, or SKU"
          className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500"
        />

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500"
        >
          <option value="all">All Categories</option>
          {categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>

        <select
          value={stockFilter}
          onChange={(e) =>
            setStockFilter(e.target.value as "all" | "low" | "ok")
          }
          className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500"
        >
          <option value="all">All Stock Status</option>
          <option value="low">Low Stock</option>
          <option value="ok">In Stock</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-180">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Display ID
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Item Name
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Category
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                  SKU
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Unit Cost
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Available
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-sm text-slate-600"
                  >
                    No inventory items match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const available = availableByItemId.get(item.item_id) || 0;
                  const isLow = available <= (item.reorder_level || 10);

                  return (
                    <tr
                      key={item.item_id}
                      className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50"
                    >
                      <td className="px-4 py-3 text-sm font-medium text-slate-900">
                        {item.display_id}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700">
                        {item.item_name}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700">
                        {item.category?.category_name || "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700">
                        {item.sku || "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700">
                        {item.unit_cost != null
                          ? `PHP ${item.unit_cost.toFixed(2)}`
                          : "-"}
                      </td>
                      <td className="px-4 py-3 text-sm font-medium">
                        <span
                          className={
                            isLow ? "text-amber-700" : "text-emerald-700"
                          }
                        >
                          {available}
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
