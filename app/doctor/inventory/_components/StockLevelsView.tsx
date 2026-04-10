"use client";

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { FaSort, FaSortDown, FaSortUp } from "react-icons/fa";
import type { InventoryItem, StockItem } from "./types";

export default function StockLevelsView({
  stock,
  items,
  onStockUpdated,
}: {
  stock: StockItem[];
  items: InventoryItem[];
  onStockUpdated: (stockId: string, newQuantityOnHand: number) => void;
}) {
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "low" | "ok">("all");
  const [selectedStock, setSelectedStock] = useState<StockItem | null>(null);
  const [sortBy, setSortBy] = useState<
    "item" | "location" | "on_hand" | "reserved" | "available" | "status" | null
  >(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [restockQuantity, setRestockQuantity] = useState("1");
  const [restockLotNumber, setRestockLotNumber] = useState("");
  const [restockExpiryDate, setRestockExpiryDate] = useState("");
  const [restockNotes, setRestockNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const todayLocalDate = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }, []);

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

  const sortedStock = useMemo(() => {
    if (!sortBy) return filteredStock;

    const sorted = [...filteredStock].sort((a, b) => {
      const aItem = items.find((row) => row.item_id === a.item_id);
      const bItem = items.find((row) => row.item_id === b.item_id);
      const aIsLow = a.quantity_available <= (aItem?.reorder_level || 10);
      const bIsLow = b.quantity_available <= (bItem?.reorder_level || 10);

      const aValue =
        sortBy === "item"
          ? a.item?.item_name || ""
          : sortBy === "location"
            ? a.location?.location_name || ""
            : sortBy === "on_hand"
              ? a.quantity_on_hand
              : sortBy === "reserved"
                ? a.quantity_reserved
                : sortBy === "available"
                  ? a.quantity_available
                  : aIsLow
                    ? 0
                    : 1;

      const bValue =
        sortBy === "item"
          ? b.item?.item_name || ""
          : sortBy === "location"
            ? b.location?.location_name || ""
            : sortBy === "on_hand"
              ? b.quantity_on_hand
              : sortBy === "reserved"
                ? b.quantity_reserved
                : sortBy === "available"
                  ? b.quantity_available
                  : bIsLow
                    ? 0
                    : 1;

      if (typeof aValue === "number" && typeof bValue === "number") {
        return aValue - bValue;
      }

      return String(aValue).localeCompare(String(bValue));
    });

    return sortDirection === "asc" ? sorted : sorted.reverse();
  }, [filteredStock, items, sortBy, sortDirection]);

  const totalPages = Math.max(1, Math.ceil(sortedStock.length / itemsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const safeStartIndex = (safeCurrentPage - 1) * itemsPerPage;
  const safeEndIndex = safeStartIndex + itemsPerPage;
  const paginatedStock = sortedStock.slice(safeStartIndex, safeEndIndex);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, locationFilter, statusFilter, sortBy, sortDirection]);

  useEffect(() => {
    setCurrentPage((prev) => Math.min(prev, totalPages));
  }, [totalPages]);

  const toggleSort = (
    key: "item" | "location" | "on_hand" | "reserved" | "available" | "status",
  ) => {
    if (sortBy === key) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
      return;
    }

    setSortBy(key);
    setSortDirection("asc");
  };

  const renderSortIcon = (
    key: "item" | "location" | "on_hand" | "reserved" | "available" | "status",
  ) => {
    if (sortBy !== key) {
      return <FaSort className="h-3 w-3 text-slate-400" />;
    }

    return sortDirection === "asc" ? (
      <FaSortUp className="h-3 w-3 text-blue-700" />
    ) : (
      <FaSortDown className="h-3 w-3 text-blue-700" />
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-start">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search item or location"
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 sm:w-80"
        />

        <select
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 sm:w-48"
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
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 sm:w-48"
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
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <button
                    type="button"
                    onClick={() => toggleSort("item")}
                    className={`inline-flex items-center gap-1 ${sortBy === "item" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    Item {renderSortIcon("item")}
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <button
                    type="button"
                    onClick={() => toggleSort("location")}
                    className={`inline-flex items-center gap-1 ${sortBy === "location" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    Location {renderSortIcon("location")}
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <button
                    type="button"
                    onClick={() => toggleSort("on_hand")}
                    className={`inline-flex items-center gap-1 ${sortBy === "on_hand" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    On Hand {renderSortIcon("on_hand")}
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <button
                    type="button"
                    onClick={() => toggleSort("reserved")}
                    className={`inline-flex items-center gap-1 ${sortBy === "reserved" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    Reserved {renderSortIcon("reserved")}
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <button
                    type="button"
                    onClick={() => toggleSort("available")}
                    className={`inline-flex items-center gap-1 ${sortBy === "available" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    Available {renderSortIcon("available")}
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <button
                    type="button"
                    onClick={() => toggleSort("status")}
                    className={`inline-flex items-center gap-1 ${sortBy === "status" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    Status {renderSortIcon("status")}
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedStock.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-sm text-slate-600"
                  >
                    No stock rows match the selected filters.
                  </td>
                </tr>
              ) : (
                paginatedStock.map((entry) => {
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
                      <td className="px-4 py-3 text-center text-sm font-medium text-slate-900">
                        {entry.item?.item_name || "-"}
                      </td>
                      <td className="px-4 py-3 text-center text-sm text-slate-700">
                        {entry.location?.location_name || "-"}
                      </td>
                      <td className="px-4 py-3 text-center text-sm text-slate-700">
                        {entry.quantity_on_hand}
                      </td>
                      <td className="px-4 py-3 text-center text-sm text-slate-700">
                        {entry.quantity_reserved}
                      </td>
                      <td className="px-4 py-3 text-center text-sm font-medium">
                        <span
                          className={isLow ? "text-amber-700" : "text-blue-700"}
                        >
                          {entry.quantity_available}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center text-sm">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${
                            isLow
                              ? "border-amber-200 bg-amber-50 text-amber-700"
                              : "border-blue-200 bg-blue-50 text-blue-700"
                          }`}
                        >
                          {isLow ? "Low Stock" : "In Stock"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center text-sm">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStock(entry);
                            setRestockQuantity("1");
                            setRestockLotNumber("");
                            setRestockExpiryDate("");
                            setRestockNotes("");
                            setSubmitError("");
                          }}
                          className="rounded-md border border-blue-300 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                        >
                          Restock
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
        <div className="text-xs text-slate-600">
          {sortedStock.length === 0
            ? "Showing 0 of 0"
            : `Showing ${safeStartIndex + 1}-${Math.min(safeEndIndex, sortedStock.length)} of ${sortedStock.length}`}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setCurrentPage(1)}
            disabled={safeCurrentPage === 1}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            First
          </button>
          <button
            type="button"
            onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
            disabled={safeCurrentPage === 1}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Previous
          </button>
          <div className="flex items-center gap-1">
            <span className="text-xs text-slate-600">
              Page {safeCurrentPage} of {totalPages}
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              setCurrentPage((prev) => Math.min(totalPages, prev + 1))
            }
            disabled={safeCurrentPage === totalPages}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Next
          </button>
          <button
            type="button"
            onClick={() => setCurrentPage(totalPages)}
            disabled={safeCurrentPage === totalPages}
            className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Last
          </button>
        </div>
      </div>

      {selectedStock && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
            <div className="mb-3">
              <h3 className="text-lg font-semibold text-slate-900">
                Restock Item
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                {selectedStock.item?.item_name || "Unknown item"} -{" "}
                {selectedStock.location?.location_name || "Unknown location"}
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Add Quantity
                </label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={restockQuantity}
                  onChange={(e) => setRestockQuantity(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Lot Number
                </label>
                <input
                  type="text"
                  value={restockLotNumber}
                  onChange={(e) => setRestockLotNumber(e.target.value)}
                  placeholder="Optional (ex: LOT-2403-A)"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Expiry Date
                </label>
                <input
                  type="date"
                  min={todayLocalDate}
                  value={restockExpiryDate}
                  onChange={(e) => setRestockExpiryDate(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Notes
                </label>
                <textarea
                  value={restockNotes}
                  onChange={(e) => setRestockNotes(e.target.value)}
                  placeholder="Optional note (invoice ref, supplier, etc.)"
                  rows={3}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              {submitError && (
                <p className="text-sm font-medium text-red-700">
                  {submitError}
                </p>
              )}
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  if (isSubmitting) return;
                  setSelectedStock(null);
                }}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={async () => {
                  const parsedQty = Number(restockQuantity);
                  if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
                    setSubmitError(
                      "Please enter a valid restock quantity greater than 0.",
                    );
                    return;
                  }

                  if (!selectedStock.item_id || !selectedStock.location_id) {
                    setSubmitError(
                      "Cannot restock this row due to missing item/location.",
                    );
                    return;
                  }

                  if (restockExpiryDate && restockExpiryDate < todayLocalDate) {
                    setSubmitError("Expiry date cannot be in the past.");
                    return;
                  }

                  setIsSubmitting(true);
                  setSubmitError("");

                  try {
                    const response = await fetch(
                      "/api/inventory/transactions",
                      {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          item_id: selectedStock.item_id,
                          location_id: selectedStock.location_id,
                          transaction_type: "purchase",
                          quantity_change: parsedQty,
                          lot_number: restockLotNumber.trim() || null,
                          expiry_date: restockExpiryDate || null,
                          notes:
                            restockNotes ||
                            "Manual restock from inventory screen",
                          reference_type: "manual_adjustment",
                        }),
                      },
                    );

                    const payload = await response.json();
                    if (!response.ok || !payload.success) {
                      setSubmitError(
                        payload.error || "Failed to restock item.",
                      );
                      toast.error(payload.error || "Failed to restock item.");
                      setIsSubmitting(false);
                      return;
                    }

                    const newQuantityOnHand =
                      selectedStock.quantity_on_hand + parsedQty;
                    onStockUpdated(selectedStock.stock_id, newQuantityOnHand);
                    setSelectedStock(null);
                    toast.success("Stock restocked successfully.");
                  } catch {
                    setSubmitError(
                      "Failed to reach the server. Please try again.",
                    );
                    toast.error(
                      "Failed to reach the server. Please try again.",
                    );
                  } finally {
                    setIsSubmitting(false);
                  }
                }}
                className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? "Restocking..." : "Confirm Restock"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
