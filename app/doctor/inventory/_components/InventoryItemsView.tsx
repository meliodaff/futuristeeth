"use client";

import { useEffect, useMemo, useState } from "react";
import { FaSort, FaSortDown, FaSortUp } from "react-icons/fa";
import type { InventoryItem, StockItem } from "./types";

export default function InventoryItemsView({
  items,
  stock,
  canApproveItems = false,
  onApprovalAction,
}: {
  items: InventoryItem[];
  stock: StockItem[];
  canApproveItems?: boolean;
  onApprovalAction?: (
    itemId: string,
    action: "approve" | "reject",
    approvalNotes?: string,
  ) => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "ok">("all");
  const [approvalFilter, setApprovalFilter] = useState<
    "all" | "pending" | "approved" | "rejected"
  >("all");
  const [sortBy, setSortBy] = useState<
    | "display_id"
    | "item_name"
    | "category"
    | "sku"
    | "unit_cost"
    | "available"
    | "approval_status"
    | null
  >(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [pendingActionItemId, setPendingActionItemId] = useState<string | null>(
    null,
  );
  const [rejectModalItem, setRejectModalItem] = useState<{
    item_id: string;
    item_name: string;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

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

      const matchesApproval =
        approvalFilter === "all" ||
        (item.approval_status || "approved") === approvalFilter;

      return (
        matchesSearch && matchesCategory && matchesStock && matchesApproval
      );
    });
  }, [
    approvalFilter,
    availableByItemId,
    categoryFilter,
    items,
    search,
    stockFilter,
  ]);

  const sortedItems = useMemo(() => {
    if (!sortBy) return filteredItems;

    const sorted = [...filteredItems].sort((a, b) => {
      const aAvailable = availableByItemId.get(a.item_id) || 0;
      const bAvailable = availableByItemId.get(b.item_id) || 0;

      const aValue =
        sortBy === "display_id"
          ? a.display_id || ""
          : sortBy === "item_name"
            ? a.item_name || ""
            : sortBy === "category"
              ? a.category?.category_name || ""
              : sortBy === "sku"
                ? a.sku || ""
                : sortBy === "unit_cost"
                  ? (a.unit_cost ?? Number.NEGATIVE_INFINITY)
                  : sortBy === "approval_status"
                    ? a.approval_status || "approved"
                    : aAvailable;

      const bValue =
        sortBy === "display_id"
          ? b.display_id || ""
          : sortBy === "item_name"
            ? b.item_name || ""
            : sortBy === "category"
              ? b.category?.category_name || ""
              : sortBy === "sku"
                ? b.sku || ""
                : sortBy === "unit_cost"
                  ? (b.unit_cost ?? Number.NEGATIVE_INFINITY)
                  : sortBy === "approval_status"
                    ? b.approval_status || "approved"
                    : bAvailable;

      if (typeof aValue === "number" && typeof bValue === "number") {
        return aValue - bValue;
      }

      return String(aValue).localeCompare(String(bValue));
    });

    return sortDirection === "asc" ? sorted : sorted.reverse();
  }, [availableByItemId, filteredItems, sortBy, sortDirection]);

  const totalPages = Math.max(1, Math.ceil(sortedItems.length / itemsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const safeStartIndex = (safeCurrentPage - 1) * itemsPerPage;
  const safeEndIndex = safeStartIndex + itemsPerPage;
  const paginatedItems = sortedItems.slice(safeStartIndex, safeEndIndex);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    search,
    categoryFilter,
    stockFilter,
    approvalFilter,
    sortBy,
    sortDirection,
  ]);

  useEffect(() => {
    setCurrentPage((prev) => Math.min(prev, totalPages));
  }, [totalPages]);

  const toggleSort = (
    key:
      | "display_id"
      | "item_name"
      | "category"
      | "sku"
      | "unit_cost"
      | "available"
      | "approval_status",
  ) => {
    if (sortBy === key) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
      return;
    }

    setSortBy(key);
    setSortDirection("asc");
  };

  const renderSortIcon = (
    key:
      | "display_id"
      | "item_name"
      | "category"
      | "sku"
      | "unit_cost"
      | "available"
      | "approval_status",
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
          placeholder="Search item, display ID, or SKU"
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 sm:w-80"
        />

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 sm:w-48"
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
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 sm:w-48"
        >
          <option value="all">All Stock Status</option>
          <option value="low">Low Stock</option>
          <option value="ok">In Stock</option>
        </select>

        <select
          value={approvalFilter}
          onChange={(e) =>
            setApprovalFilter(
              e.target.value as "all" | "pending" | "approved" | "rejected",
            )
          }
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 sm:w-52"
        >
          <option value="all">All Approval Status</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-180">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <button
                    type="button"
                    onClick={() => toggleSort("display_id")}
                    className={`inline-flex items-center gap-1 ${sortBy === "display_id" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    Item ID {renderSortIcon("display_id")}
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <button
                    type="button"
                    onClick={() => toggleSort("item_name")}
                    className={`inline-flex items-center gap-1 ${sortBy === "item_name" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    Item Name {renderSortIcon("item_name")}
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <button
                    type="button"
                    onClick={() => toggleSort("category")}
                    className={`inline-flex items-center gap-1 ${sortBy === "category" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    Category {renderSortIcon("category")}
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <button
                    type="button"
                    onClick={() => toggleSort("sku")}
                    className={`inline-flex items-center gap-1 ${sortBy === "sku" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    SKU {renderSortIcon("sku")}
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <button
                    type="button"
                    onClick={() => toggleSort("unit_cost")}
                    className={`inline-flex items-center gap-1 ${sortBy === "unit_cost" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    Unit Cost {renderSortIcon("unit_cost")}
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
                    onClick={() => toggleSort("approval_status")}
                    className={`inline-flex items-center gap-1 ${sortBy === "approval_status" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    Approval {renderSortIcon("approval_status")}
                  </button>
                </th>
                {canApproveItems && (
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {sortedItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={canApproveItems ? 8 : 7}
                    className="px-4 py-8 text-center text-sm text-slate-600"
                  >
                    No inventory items match the selected filters.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item) => {
                  const available = availableByItemId.get(item.item_id) || 0;
                  const isLow = available <= (item.reorder_level || 10);
                  const approvalStatus = item.approval_status || "approved";
                  const isActionLoading = pendingActionItemId === item.item_id;

                  const statusClassName =
                    approvalStatus === "approved"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : approvalStatus === "rejected"
                        ? "bg-rose-50 text-rose-700 border-rose-200"
                        : "bg-amber-50 text-amber-700 border-amber-200";

                  return (
                    <tr
                      key={item.item_id}
                      className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50"
                    >
                      <td className="px-4 py-3 text-center text-sm font-medium text-slate-900">
                        {item.display_id}
                      </td>
                      <td className="px-4 py-3 text-center text-sm text-slate-700">
                        {item.item_name}
                      </td>
                      <td className="px-4 py-3 text-center text-sm text-slate-700">
                        {item.category?.category_name || "-"}
                      </td>
                      <td className="px-4 py-3 text-center text-sm text-slate-700">
                        {item.sku || "-"}
                      </td>
                      <td className="px-4 py-3 text-center text-sm text-slate-700">
                        {item.unit_cost != null
                          ? `${item.unit_cost.toFixed(2)}`
                          : "-"}
                      </td>
                      <td className="px-4 py-3 text-center text-sm font-medium">
                        <span
                          className={isLow ? "text-amber-700" : "text-blue-700"}
                        >
                          {available}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center text-sm">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold uppercase ${statusClassName}`}
                        >
                          {approvalStatus.replace("_", " ")}
                        </span>
                      </td>
                      {canApproveItems && (
                        <td className="px-4 py-3 text-center text-sm">
                          {approvalStatus === "pending" ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isActionLoading || !onApprovalAction}
                                onClick={async () => {
                                  if (!onApprovalAction) return;
                                  setPendingActionItemId(item.item_id);
                                  try {
                                    await onApprovalAction(
                                      item.item_id,
                                      "approve",
                                    );
                                  } finally {
                                    setPendingActionItemId(null);
                                  }
                                }}
                                className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={isActionLoading || !onApprovalAction}
                                onClick={async () => {
                                  if (!onApprovalAction) return;
                                  setRejectReason("");
                                  setRejectError("");
                                  setRejectModalItem({
                                    item_id: item.item_id,
                                    item_name: item.item_name,
                                  });
                                }}
                                className="rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">-</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between border border-slate-200 bg-slate-50 px-4 py-3 rounded-lg">
        <div className="text-xs text-slate-600">
          {sortedItems.length === 0
            ? "Showing 0 of 0"
            : `Showing ${safeStartIndex + 1}-${Math.min(safeEndIndex, sortedItems.length)} of ${sortedItems.length}`}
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

      {rejectModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
            <h3 className="text-base font-semibold text-slate-900">
              Reject Inventory Item
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Provide a rejection reason for {rejectModalItem.item_name}.
            </p>

            <div className="mt-3">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Rejection Reason
              </label>
              <textarea
                rows={4}
                value={rejectReason}
                onChange={(e) => {
                  setRejectReason(e.target.value);
                  if (rejectError) setRejectError("");
                }}
                placeholder="State why this item is rejected"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-rose-500"
              />
              {rejectError && (
                <p className="mt-2 text-xs font-medium text-rose-700">
                  {rejectError}
                </p>
              )}
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  if (pendingActionItemId) return;
                  setRejectModalItem(null);
                  setRejectReason("");
                  setRejectError("");
                }}
                disabled={!!pendingActionItemId}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!onApprovalAction || !rejectModalItem) return;

                  const trimmedReason = rejectReason.trim();
                  if (!trimmedReason) {
                    setRejectError("Rejection reason is required.");
                    return;
                  }

                  setPendingActionItemId(rejectModalItem.item_id);
                  try {
                    await onApprovalAction(
                      rejectModalItem.item_id,
                      "reject",
                      trimmedReason,
                    );
                    setRejectModalItem(null);
                    setRejectReason("");
                    setRejectError("");
                  } finally {
                    setPendingActionItemId(null);
                  }
                }}
                disabled={!!pendingActionItemId}
                className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pendingActionItemId ? "Submitting..." : "Confirm Reject"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
