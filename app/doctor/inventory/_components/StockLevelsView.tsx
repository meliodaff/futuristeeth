"use client";

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { FaSort, FaSortDown, FaSortUp } from "react-icons/fa";
import type { InventoryItem, StockItem } from "./types";

type RestockRequest = {
  request_id: string;
  stock_id: string;
  item_id: string;
  location_id: string;
  quantity_requested: number;
  lot_number: string | null;
  expiry_date: string | null;
  notes: string | null;
  status: "pending" | "approved" | "rejected";
  approval_notes: string | null;
  created_at: string;
  item?: { item_name: string; display_id: string } | null;
  location?: { location_name: string; display_id: string } | null;
};

export default function StockLevelsView({
  stock,
  items,
  canDirectRestock = true,
  canRequestRestock = false,
  canApproveRequests = false,
  onStockUpdated,
}: {
  stock: StockItem[];
  items: InventoryItem[];
  canDirectRestock?: boolean;
  canRequestRestock?: boolean;
  canApproveRequests?: boolean;
  onStockUpdated: (stockId: string, newQuantityOnHand: number) => void;
}) {
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState("Futuristeeth Clinic");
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
  const [restockSubmitAttempted, setRestockSubmitAttempted] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [requests, setRequests] = useState<RestockRequest[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [requestSearch, setRequestSearch] = useState("");
  const [requestStatusFilter, setRequestStatusFilter] = useState<
    "all" | "pending" | "approved" | "rejected"
  >("all");
  const [requestSortBy, setRequestSortBy] = useState<
    "created_at" | "item" | "location" | "quantity" | "status"
  >("created_at");
  const [requestSortDirection, setRequestSortDirection] = useState<
    "asc" | "desc"
  >("desc");
  const [requestPage, setRequestPage] = useState(1);
  const requestItemsPerPage = 2;
  const [pendingApprovalRequestId, setPendingApprovalRequestId] = useState<
    string | null
  >(null);
  const [rejectModalRequest, setRejectModalRequest] = useState<{
    request_id: string;
    label: string;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");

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

  useEffect(() => {
    if (locationFilter === "all") return;
    if (!locations.includes(locationFilter)) {
      setLocationFilter("all");
    }
  }, [locationFilter, locations]);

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

  useEffect(() => {
    if (!canApproveRequests && !canRequestRestock) {
      setRequests([]);
      return;
    }

    const loadRequests = async () => {
      setRequestsLoading(true);
      try {
        const response = await fetch("/api/inventory/stock/requests", {
          cache: "no-store",
        });
        const payload = await response.json();
        if (!response.ok || !payload.success) {
          toast.error(payload.error || "Failed to load restock requests.");
          return;
        }
        setRequests((payload.data as RestockRequest[]) || []);
      } catch {
        toast.error("Failed to load restock requests.");
      } finally {
        setRequestsLoading(false);
      }
    };

    void loadRequests();
  }, [canApproveRequests, canRequestRestock]);

  const filteredAndSortedRequests = useMemo(() => {
    const keyword = requestSearch.trim().toLowerCase();

    const filtered = requests.filter((request) => {
      const matchesStatus =
        requestStatusFilter === "all" || request.status === requestStatusFilter;

      const matchesSearch =
        keyword.length === 0 ||
        (request.item?.item_name || "").toLowerCase().includes(keyword) ||
        (request.item?.display_id || "").toLowerCase().includes(keyword) ||
        (request.location?.location_name || "")
          .toLowerCase()
          .includes(keyword) ||
        (request.location?.display_id || "").toLowerCase().includes(keyword) ||
        (request.notes || "").toLowerCase().includes(keyword) ||
        (request.lot_number || "").toLowerCase().includes(keyword);

      return matchesStatus && matchesSearch;
    });

    const sorted = [...filtered].sort((a, b) => {
      const aValue =
        requestSortBy === "created_at"
          ? new Date(a.created_at).getTime()
          : requestSortBy === "item"
            ? a.item?.item_name || ""
            : requestSortBy === "location"
              ? a.location?.location_name || ""
              : requestSortBy === "quantity"
                ? a.quantity_requested
                : a.status;

      const bValue =
        requestSortBy === "created_at"
          ? new Date(b.created_at).getTime()
          : requestSortBy === "item"
            ? b.item?.item_name || ""
            : requestSortBy === "location"
              ? b.location?.location_name || ""
              : requestSortBy === "quantity"
                ? b.quantity_requested
                : b.status;

      if (typeof aValue === "number" && typeof bValue === "number") {
        return aValue - bValue;
      }

      return String(aValue).localeCompare(String(bValue));
    });

    return requestSortDirection === "asc" ? sorted : sorted.reverse();
  }, [
    requestSearch,
    requestSortBy,
    requestSortDirection,
    requestStatusFilter,
    requests,
  ]);

  const requestTotalPages = Math.max(
    1,
    Math.ceil(filteredAndSortedRequests.length / requestItemsPerPage),
  );
  const safeRequestPage = Math.min(requestPage, requestTotalPages);
  const requestStartIndex = (safeRequestPage - 1) * requestItemsPerPage;
  const requestEndIndex = requestStartIndex + requestItemsPerPage;
  const paginatedRequests = filteredAndSortedRequests.slice(
    requestStartIndex,
    requestEndIndex,
  );

  useEffect(() => {
    setRequestPage(1);
  }, [requestSearch, requestStatusFilter, requestSortBy, requestSortDirection]);

  useEffect(() => {
    setRequestPage((prev) => Math.min(prev, requestTotalPages));
  }, [requestTotalPages]);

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
      {(canApproveRequests || canRequestRestock) && (
        <div className="rounded-lg border border-slate-200 bg-white p-3">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Restock Requests
            </h3>
            {requestsLoading && (
              <span className="text-xs text-slate-500">Loading...</span>
            )}
          </div>

          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-start">
            <input
              value={requestSearch}
              onChange={(e) => setRequestSearch(e.target.value)}
              placeholder="Search request"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 sm:w-72"
            />
            <select
              value={requestStatusFilter}
              onChange={(e) =>
                setRequestStatusFilter(
                  e.target.value as "all" | "pending" | "approved" | "rejected",
                )
              }
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 sm:w-48"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
            <select
              value={requestSortBy}
              onChange={(e) =>
                setRequestSortBy(
                  e.target.value as
                    | "created_at"
                    | "item"
                    | "location"
                    | "quantity"
                    | "status",
                )
              }
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 sm:w-56"
            >
              <option value="created_at">Sort by Requested Date</option>
              <option value="item">Sort by Item</option>
              <option value="location">Sort by Location</option>
              <option value="quantity">Sort by Quantity</option>
              <option value="status">Sort by Status</option>
            </select>
            <button
              type="button"
              onClick={() =>
                setRequestSortDirection((prev) =>
                  prev === "asc" ? "desc" : "asc",
                )
              }
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 sm:w-auto"
            >
              Direction: {requestSortDirection === "asc" ? "Asc" : "Desc"}
            </button>
          </div>

          {requestsLoading ? (
            <div className="overflow-hidden rounded-md border border-slate-200">
              <div className="overflow-x-auto">
                <table className="w-full min-w-180">
                  <thead className="border-b border-slate-200 bg-slate-50">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Requested
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Item
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Location
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Qty
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Status
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Details
                      </th>
                      <th className="px-3 py-2 text-right text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: 3 }).map((_, index) => (
                      <tr
                        key={`restock-skeleton-${index}`}
                        className="border-b border-slate-100 last:border-b-0"
                      >
                        <td className="px-3 py-2">
                          <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
                        </td>
                        <td className="px-3 py-2">
                          <div className="h-4 w-36 animate-pulse rounded bg-slate-200" />
                        </td>
                        <td className="px-3 py-2">
                          <div className="h-4 w-32 animate-pulse rounded bg-slate-200" />
                        </td>
                        <td className="px-3 py-2">
                          <div className="h-4 w-12 animate-pulse rounded bg-slate-200" />
                        </td>
                        <td className="px-3 py-2">
                          <div className="h-5 w-20 animate-pulse rounded-full bg-slate-200" />
                        </td>
                        <td className="px-3 py-2">
                          <div className="h-4 w-48 animate-pulse rounded bg-slate-200" />
                        </td>
                        <td className="px-3 py-2">
                          <div className="ml-auto h-7 w-24 animate-pulse rounded bg-slate-200" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : filteredAndSortedRequests.length === 0 ? (
            <p className="text-sm text-slate-600">No restock requests found.</p>
          ) : (
            <div className="overflow-hidden rounded-md border border-slate-200">
              <div className="overflow-x-auto">
                <table className="w-full min-w-180">
                  <thead className="border-b border-slate-200 bg-slate-50">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Requested
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Item
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Location
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Qty
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Status
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Details
                      </th>
                      <th className="px-3 py-2 text-right text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedRequests.map((request) => {
                      const isPending = request.status === "pending";
                      const statusClassName =
                        request.status === "approved"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : request.status === "rejected"
                            ? "border-rose-200 bg-rose-50 text-rose-700"
                            : "border-amber-200 bg-amber-50 text-amber-700";

                      return (
                        <tr
                          key={request.request_id}
                          className="border-b border-slate-100 last:border-b-0"
                        >
                          <td className="px-3 py-2 text-xs text-slate-700">
                            {new Date(request.created_at).toLocaleString()}
                          </td>
                          <td className="px-3 py-2 text-sm text-slate-900">
                            {request.item?.item_name || request.item_id}
                          </td>
                          <td className="px-3 py-2 text-sm text-slate-700">
                            {request.location?.location_name ||
                              request.location_id}
                          </td>
                          <td className="px-3 py-2 text-sm font-medium text-slate-900">
                            {request.quantity_requested}
                          </td>
                          <td className="px-3 py-2 text-sm">
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${statusClassName}`}
                            >
                              {request.status}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-xs text-slate-600">
                            {[
                              request.lot_number &&
                                `Lot: ${request.lot_number}`,
                              request.expiry_date &&
                                `Expiry: ${request.expiry_date}`,
                              request.notes,
                            ]
                              .filter(Boolean)
                              .join(" | ") || "-"}
                          </td>
                          <td className="px-3 py-2 text-right text-sm">
                            {canApproveRequests && isPending ? (
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  disabled={
                                    pendingApprovalRequestId ===
                                    request.request_id
                                  }
                                  onClick={async () => {
                                    setPendingApprovalRequestId(
                                      request.request_id,
                                    );
                                    try {
                                      const response = await fetch(
                                        "/api/inventory/stock/requests/approval",
                                        {
                                          method: "PATCH",
                                          headers: {
                                            "Content-Type": "application/json",
                                          },
                                          body: JSON.stringify({
                                            request_id: request.request_id,
                                            action: "approve",
                                          }),
                                        },
                                      );
                                      const payload = await response.json();
                                      if (!response.ok || !payload.success) {
                                        toast.error(
                                          payload.error ||
                                            "Failed to approve restock request.",
                                        );
                                        return;
                                      }
                                      setRequests((prev) =>
                                        prev.map((row) =>
                                          row.request_id === request.request_id
                                            ? (payload.data as RestockRequest)
                                            : row,
                                        ),
                                      );
                                      if (request.stock_id) {
                                        const row = stock.find(
                                          (s) =>
                                            s.stock_id === request.stock_id,
                                        );
                                        if (row) {
                                          onStockUpdated(
                                            row.stock_id,
                                            row.quantity_on_hand +
                                              request.quantity_requested,
                                          );
                                        }
                                      }
                                      toast.success(
                                        payload.message ||
                                          "Restock request approved successfully.",
                                      );
                                    } catch {
                                      toast.error("Failed to reach server.");
                                    } finally {
                                      setPendingApprovalRequestId(null);
                                    }
                                  }}
                                  className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    pendingApprovalRequestId ===
                                    request.request_id
                                  }
                                  onClick={() => {
                                    setRejectReason("");
                                    setRejectError("");
                                    setRejectModalRequest({
                                      request_id: request.request_id,
                                      label: request.item?.item_name || "Item",
                                    });
                                  }}
                                  className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-500">-</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-3 py-2">
                <div className="text-xs text-slate-600">
                  {filteredAndSortedRequests.length === 0
                    ? "Showing 0 of 0"
                    : `Showing ${requestStartIndex + 1}-${Math.min(requestEndIndex, filteredAndSortedRequests.length)} of ${filteredAndSortedRequests.length}`}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setRequestPage((prev) => Math.max(1, prev - 1))
                    }
                    disabled={safeRequestPage === 1}
                    className="rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <span className="text-xs text-slate-600">
                    Page {safeRequestPage} of {requestTotalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setRequestPage((prev) =>
                        Math.min(requestTotalPages, prev + 1),
                      )
                    }
                    disabled={safeRequestPage === requestTotalPages}
                    className="rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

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
                        {(canDirectRestock || canRequestRestock) && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStock(entry);
                              setRestockQuantity("1");
                              setRestockLotNumber("");
                              setRestockExpiryDate("");
                              setRestockNotes("");
                              setRestockSubmitAttempted(false);
                              setSubmitError("");
                            }}
                            className="rounded-md border border-blue-300 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                          >
                            {canDirectRestock ? "Restock" : "Request Restock"}
                          </button>
                        )}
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
                {canDirectRestock ? "Restock Item" : "Request Restock"}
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
                  required
                  value={restockExpiryDate}
                  onChange={(e) => setRestockExpiryDate(e.target.value)}
                  className={`w-full rounded-md px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 ${
                    restockSubmitAttempted && !restockExpiryDate
                      ? "border border-rose-400"
                      : "border border-slate-300"
                  }`}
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
                  setRestockSubmitAttempted(false);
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
                  setRestockSubmitAttempted(true);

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

                  if (!restockExpiryDate) {
                    setSubmitError("Expiry date is required.");
                    return;
                  }

                  if (restockExpiryDate && restockExpiryDate < todayLocalDate) {
                    setSubmitError("Expiry date cannot be in the past.");
                    return;
                  }

                  setIsSubmitting(true);
                  setSubmitError("");

                  try {
                    const endpoint = canDirectRestock
                      ? "/api/inventory/transactions"
                      : "/api/inventory/stock/requests";

                    const response = await fetch(endpoint, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify(
                        canDirectRestock
                          ? {
                              item_id: selectedStock.item_id,
                              location_id: selectedStock.location_id,
                              transaction_type: "purchase",
                              quantity_change: parsedQty,
                              lot_number: restockLotNumber.trim() || null,
                              expiry_date: restockExpiryDate || null,
                              notes:
                                restockNotes ||
                                "Manual restock from inventory screen",
                              reference_type: "stock_levels_direct_restock",
                            }
                          : {
                              stock_id: selectedStock.stock_id,
                              item_id: selectedStock.item_id,
                              location_id: selectedStock.location_id,
                              quantity_requested: parsedQty,
                              lot_number: restockLotNumber.trim() || null,
                              expiry_date: restockExpiryDate || null,
                              notes:
                                restockNotes ||
                                "Restock request from inventory screen",
                            },
                      ),
                    });

                    const payload = await response.json();
                    if (!response.ok || !payload.success) {
                      setSubmitError(
                        payload.error || "Failed to restock item.",
                      );
                      toast.error(payload.error || "Failed to restock item.");
                      setIsSubmitting(false);
                      return;
                    }

                    if (canDirectRestock) {
                      const newQuantityOnHand =
                        selectedStock.quantity_on_hand + parsedQty;
                      onStockUpdated(selectedStock.stock_id, newQuantityOnHand);
                    } else {
                      setRequests((prev) => [
                        payload.data as RestockRequest,
                        ...prev,
                      ]);
                    }
                    setSelectedStock(null);
                    setRestockSubmitAttempted(false);
                    toast.success(
                      payload.message ||
                        (canDirectRestock
                          ? "Stock restocked successfully."
                          : "Restock request submitted."),
                    );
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
                {isSubmitting
                  ? canDirectRestock
                    ? "Restocking..."
                    : "Submitting..."
                  : canDirectRestock
                    ? "Confirm Restock"
                    : "Submit Request"}
              </button>
            </div>
          </div>
        </div>
      )}

      {rejectModalRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
            <h3 className="text-base font-semibold text-slate-900">
              Reject Restock Request
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Provide a rejection reason for {rejectModalRequest.label}.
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
                  if (pendingApprovalRequestId) return;
                  setRejectModalRequest(null);
                  setRejectReason("");
                  setRejectError("");
                }}
                disabled={!!pendingApprovalRequestId}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!!pendingApprovalRequestId}
                onClick={async () => {
                  if (!rejectModalRequest) return;

                  const trimmedReason = rejectReason.trim();
                  if (!trimmedReason) {
                    setRejectError("Rejection reason is required.");
                    return;
                  }

                  setPendingApprovalRequestId(rejectModalRequest.request_id);
                  try {
                    const response = await fetch(
                      "/api/inventory/stock/requests/approval",
                      {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          request_id: rejectModalRequest.request_id,
                          action: "reject",
                          approval_notes: trimmedReason,
                        }),
                      },
                    );
                    const payload = await response.json();
                    if (!response.ok || !payload.success) {
                      toast.error(
                        payload.error || "Failed to reject restock request.",
                      );
                      return;
                    }
                    setRequests((prev) =>
                      prev.map((row) =>
                        row.request_id === rejectModalRequest.request_id
                          ? (payload.data as RestockRequest)
                          : row,
                      ),
                    );
                    setRejectModalRequest(null);
                    setRejectReason("");
                    setRejectError("");
                    toast.success(
                      payload.message || "Restock request rejected.",
                    );
                  } catch {
                    toast.error("Failed to reach server.");
                  } finally {
                    setPendingApprovalRequestId(null);
                  }
                }}
                className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pendingApprovalRequestId ? "Submitting..." : "Confirm Reject"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
