"use client";

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { FaSort, FaSortDown, FaSortUp } from "react-icons/fa";
import type {
  InventoryItem,
  InventoryLocation,
  PurchaseOrder,
  ReceiveTransaction,
  Supplier,
} from "./types";

const purchaseOrderStatusStyles: Record<string, string> = {
  pending: "border-amber-200 bg-amber-50 text-amber-700",
  ordered: "border-blue-200 bg-blue-50 text-blue-700",
  partially_received: "border-orange-200 bg-orange-50 text-orange-700",
  received: "border-green-200 bg-green-50 text-green-700",
  cancelled: "border-rose-200 bg-rose-50 text-rose-700",
};

const editablePurchaseOrderStatuses = [
  "pending",
  "ordered",
  "partially_received",
  "cancelled",
];

const statusLegendItems = [
  { key: "pending", label: "Pending" },
  { key: "ordered", label: "Ordered" },
  { key: "partially_received", label: "Partially Received" },
  { key: "received", label: "Received" },
  { key: "cancelled", label: "Cancelled" },
];

export default function PurchaseOrdersView({
  orders,
  suppliers,
  items,
  locations,
  canManageOrders = true,
  canApproveOrders = false,
  onApprovalAction,
  onOrderReceived,
  onOrderUpdated,
}: {
  orders: PurchaseOrder[];
  suppliers: Supplier[];
  items: InventoryItem[];
  locations: InventoryLocation[];
  canManageOrders?: boolean;
  canApproveOrders?: boolean;
  onApprovalAction?: (
    orderId: string,
    action: "approve" | "reject",
    approvalNotes?: string,
  ) => Promise<void>;
  onOrderReceived: (
    orderId: string,
    status: string,
    transactions: ReceiveTransaction[],
  ) => void;
  onOrderUpdated: (updatedOrder: PurchaseOrder) => void;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState<
    | "order_id"
    | "supplier"
    | "order_date"
    | "expected_delivery"
    | "status"
    | "total_amount"
    | null
  >(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrder | null>(
    null,
  );
  const [selectedLocationId, setSelectedLocationId] = useState("");
  const [isReceiving, setIsReceiving] = useState(false);
  const [receiveError, setReceiveError] = useState("");
  const [editOrder, setEditOrder] = useState<PurchaseOrder | null>(null);
  const [isUpdatingOrder, setIsUpdatingOrder] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [updatingOrderAction, setUpdatingOrderAction] = useState<
    "mark_ordered" | "mark_pending" | "cancel" | null
  >(null);
  const [editError, setEditError] = useState("");
  const [editSubmitAttempted, setEditSubmitAttempted] = useState(false);
  const [editItemsChanged, setEditItemsChanged] = useState(false);
  const [editForm, setEditForm] = useState<{
    supplier_id: string;
    status: string;
    expected_delivery_date: string;
    notes: string;
    items: Array<{
      item_id: string;
      quantity_ordered: string;
      unit_price: string;
    }>;
  }>({
    supplier_id: "",
    status: "pending",
    expected_delivery_date: "",
    notes: "",
    items: [{ item_id: "", quantity_ordered: "1", unit_price: "" }],
  });
  const [receivedItems, setReceivedItems] = useState<
    Record<
      string,
      { quantity: string; lot_number: string; expiry_date: string }
    >
  >({});
  const [receiveAttempted, setReceiveAttempted] = useState(false);
  const [pendingApprovalOrderId, setPendingApprovalOrderId] = useState<
    string | null
  >(null);
  const [rejectModalOrder, setRejectModalOrder] = useState<{
    order_id: string;
    display_id: string;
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

  const statuses = useMemo(() => {
    return Array.from(
      new Set(orders.map((order) => order.status).filter(Boolean)),
    );
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return orders.filter((order) => {
      const matchesSearch =
        keyword.length === 0 ||
        (order.display_id || "").toLowerCase().includes(keyword) ||
        (order.supplier?.supplier_name || "").toLowerCase().includes(keyword);

      const matchesStatus =
        statusFilter === "all" || order.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [orders, search, statusFilter]);

  const sortedOrders = useMemo(() => {
    if (!sortBy) return filteredOrders;

    const sorted = [...filteredOrders].sort((a, b) => {
      const aValue =
        sortBy === "order_id"
          ? a.display_id || ""
          : sortBy === "supplier"
            ? a.supplier?.supplier_name || ""
            : sortBy === "order_date"
              ? new Date(a.order_date).getTime()
              : sortBy === "expected_delivery"
                ? a.expected_delivery_date
                  ? new Date(a.expected_delivery_date).getTime()
                  : Number.NEGATIVE_INFINITY
                : sortBy === "status"
                  ? a.status || ""
                  : (a.total_amount ?? Number.NEGATIVE_INFINITY);

      const bValue =
        sortBy === "order_id"
          ? b.display_id || ""
          : sortBy === "supplier"
            ? b.supplier?.supplier_name || ""
            : sortBy === "order_date"
              ? new Date(b.order_date).getTime()
              : sortBy === "expected_delivery"
                ? b.expected_delivery_date
                  ? new Date(b.expected_delivery_date).getTime()
                  : Number.NEGATIVE_INFINITY
                : sortBy === "status"
                  ? b.status || ""
                  : (b.total_amount ?? Number.NEGATIVE_INFINITY);

      if (typeof aValue === "number" && typeof bValue === "number") {
        return aValue - bValue;
      }

      return String(aValue).localeCompare(String(bValue));
    });

    return sortDirection === "asc" ? sorted : sorted.reverse();
  }, [filteredOrders, sortBy, sortDirection]);

  const totalPages = Math.max(1, Math.ceil(sortedOrders.length / itemsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const safeStartIndex = (safeCurrentPage - 1) * itemsPerPage;
  const safeEndIndex = safeStartIndex + itemsPerPage;
  const paginatedOrders = sortedOrders.slice(safeStartIndex, safeEndIndex);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, sortBy, sortDirection]);

  useEffect(() => {
    setCurrentPage((prev) => Math.min(prev, totalPages));
  }, [totalPages]);

  const toggleSort = (
    key:
      | "order_id"
      | "supplier"
      | "order_date"
      | "expected_delivery"
      | "status"
      | "total_amount",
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
      | "order_id"
      | "supplier"
      | "order_date"
      | "expected_delivery"
      | "status"
      | "total_amount",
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

  const initializeReceiveForm = (order: PurchaseOrder) => {
    const map: Record<
      string,
      { quantity: string; lot_number: string; expiry_date: string }
    > = {};

    for (const item of order.items || []) {
      if (!item.item_id) continue;
      map[item.item_id] = {
        quantity: String(
          Math.max(
            (item.quantity_ordered || 0) - (item.quantity_received || 0),
            0,
          ),
        ),
        lot_number: "",
        expiry_date: "",
      };
    }

    setSelectedOrder(order);
    setSelectedLocationId(locations[0]?.location_id || "");
    setReceivedItems(map);
    setReceiveAttempted(false);
    setReceiveError("");
  };

  const initializeEditForm = (order: PurchaseOrder) => {
    const formattedDate = order.expected_delivery_date
      ? order.expected_delivery_date.slice(0, 10)
      : "";

    const initialItems = (order.items || [])
      .filter((line) => Boolean(line.item_id))
      .map((line) => ({
        item_id: line.item_id,
        quantity_ordered: String(line.quantity_ordered || 1),
        unit_price:
          line.unit_price != null && Number.isFinite(line.unit_price)
            ? String(line.unit_price)
            : "",
      }));

    setEditOrder(order);
    setEditForm({
      supplier_id: order.supplier?.supplier_id || order.supplier_id || "",
      status: editablePurchaseOrderStatuses.includes(order.status)
        ? order.status
        : "pending",
      expected_delivery_date: formattedDate,
      notes: order.notes || "",
      items:
        initialItems.length > 0
          ? initialItems
          : [{ item_id: "", quantity_ordered: "1", unit_price: "" }],
    });
    setEditItemsChanged(false);
    setEditSubmitAttempted(false);
    setEditError("");
  };

  const submitOrderUpdate = async (params: {
    order: PurchaseOrder;
    status: string;
    action?: "mark_ordered" | "mark_pending" | "cancel";
    supplierId?: string;
    expectedDeliveryDate?: string;
    notes?: string;
    items?: Array<{
      item_id: string;
      quantity_ordered: number;
      unit_price: number;
    }>;
    toastMessage: string;
  }) => {
    const {
      order,
      status,
      action,
      supplierId,
      expectedDeliveryDate,
      notes,
      items,
      toastMessage,
    } = params;

    const resolvedSupplierId =
      supplierId || order.supplier?.supplier_id || order.supplier_id || "";
    const resolvedExpectedDeliveryDate =
      expectedDeliveryDate || order.expected_delivery_date?.slice(0, 10) || "";

    if (!resolvedSupplierId) {
      toast.error("This purchase order is missing a supplier.");
      return false;
    }

    if (!resolvedExpectedDeliveryDate) {
      toast.error("This purchase order is missing an expected delivery date.");
      return false;
    }

    if (!editablePurchaseOrderStatuses.includes(status)) {
      toast.error("That purchase order status cannot be set here.");
      return false;
    }

    setUpdatingOrderId(order.order_id);
    setUpdatingOrderAction(action || null);

    try {
      const response = await fetch("/api/inventory/orders", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: order.order_id,
          supplier_id: resolvedSupplierId,
          status,
          expected_delivery_date: resolvedExpectedDeliveryDate,
          notes: notes ?? order.notes ?? null,
          ...(items ? { items } : {}),
        }),
      });

      const payload = await response.json();
      if (!response.ok || !payload.success) {
        toast.error(payload.error || "Failed to update purchase order.");
        return false;
      }

      onOrderUpdated(payload.data as PurchaseOrder);
      toast.success(toastMessage);
      return true;
    } catch {
      toast.error("Failed to reach server. Please try again.");
      return false;
    } finally {
      setUpdatingOrderId(null);
      setUpdatingOrderAction(null);
    }
  };

  const editLinesLocked = useMemo(() => {
    return (editOrder?.items || []).some(
      (line) => Number(line.quantity_received || 0) > 0,
    );
  }, [editOrder]);

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-start">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search PO ID or supplier"
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 sm:w-80"
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 sm:w-48"
        >
          <option value="all">All Statuses</option>
          {statuses.map((status) => (
            <option key={status} value={status}>
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-260">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <button
                    type="button"
                    onClick={() => toggleSort("order_id")}
                    className={`inline-flex items-center gap-1 ${sortBy === "order_id" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    Order ID {renderSortIcon("order_id")}
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <button
                    type="button"
                    onClick={() => toggleSort("supplier")}
                    className={`inline-flex items-center gap-1 ${sortBy === "supplier" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    Supplier {renderSortIcon("supplier")}
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <button
                    type="button"
                    onClick={() => toggleSort("order_date")}
                    className={`inline-flex items-center gap-1 ${sortBy === "order_date" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    Order Date {renderSortIcon("order_date")}
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <button
                    type="button"
                    onClick={() => toggleSort("expected_delivery")}
                    className={`inline-flex items-center gap-1 ${sortBy === "expected_delivery" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    Expected Delivery {renderSortIcon("expected_delivery")}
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
                  Approval
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <button
                    type="button"
                    onClick={() => toggleSort("total_amount")}
                    className={`inline-flex items-center gap-1 ${sortBy === "total_amount" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    Total Amount {renderSortIcon("total_amount")}
                  </button>
                </th>
                {(canManageOrders || canApproveOrders) && (
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {sortedOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManageOrders || canApproveOrders ? 8 : 7}
                    className="px-4 py-8 text-center text-sm text-slate-600"
                  >
                    No purchase orders match the selected filters.
                  </td>
                </tr>
              ) : (
                paginatedOrders.map((order) => {
                  const approvalStatus = order.approval_status || "approved";
                  const approvalStatusColor =
                    approvalStatus === "approved"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : approvalStatus === "rejected"
                        ? "border-rose-200 bg-rose-50 text-rose-700"
                        : "border-amber-200 bg-amber-50 text-amber-700";
                  const statusColor =
                    purchaseOrderStatusStyles[order.status] ||
                    "border-slate-200 bg-slate-100 text-slate-700";
                  const rowActionsDisabled =
                    updatingOrderId === order.order_id ||
                    selectedOrder?.order_id === order.order_id ||
                    editOrder?.order_id === order.order_id;

                  return (
                    <tr
                      key={order.order_id}
                      className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50"
                    >
                      <td className="px-4 py-3 text-center text-sm font-medium text-slate-900">
                        {order.display_id}
                      </td>
                      <td className="px-4 py-3 text-center text-sm text-slate-700">
                        {order.supplier?.supplier_name || "-"}
                      </td>
                      <td className="px-4 py-3 text-center text-sm text-slate-700">
                        {new Date(order.order_date).toLocaleDateString(
                          "en-US",
                          {
                            year: "numeric",
                            month: "short",
                            day: "2-digit",
                          },
                        )}
                      </td>
                      <td className="px-4 py-3 text-center text-sm text-slate-700">
                        {order.expected_delivery_date
                          ? new Date(
                              order.expected_delivery_date,
                            ).toLocaleDateString("en-US", {
                              year: "numeric",
                              month: "short",
                              day: "2-digit",
                            })
                          : "-"}
                      </td>
                      <td className="px-4 py-3 text-center text-sm">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${statusColor}`}
                        >
                          {order.status.charAt(0).toUpperCase() +
                            order.status.slice(1)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center text-sm">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${approvalStatusColor}`}
                        >
                          {approvalStatus.charAt(0).toUpperCase() +
                            approvalStatus.slice(1)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center text-sm font-medium text-slate-900">
                        {order.total_amount != null
                          ? `${order.total_amount.toFixed(2)}`
                          : "-"}
                      </td>
                      {(canManageOrders || canApproveOrders) && (
                        <td className="px-4 py-3 text-center text-sm">
                          {canApproveOrders && approvalStatus === "pending" && (
                            <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
                              <button
                                type="button"
                                disabled={
                                  pendingApprovalOrderId === order.order_id ||
                                  !onApprovalAction
                                }
                                onClick={async () => {
                                  if (!onApprovalAction) return;
                                  setPendingApprovalOrderId(order.order_id);
                                  try {
                                    await onApprovalAction(
                                      order.order_id,
                                      "approve",
                                    );
                                  } finally {
                                    setPendingApprovalOrderId(null);
                                  }
                                }}
                                className="rounded-md border border-emerald-300 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={
                                  pendingApprovalOrderId === order.order_id ||
                                  !onApprovalAction
                                }
                                onClick={() => {
                                  setRejectReason("");
                                  setRejectError("");
                                  setRejectModalOrder({
                                    order_id: order.order_id,
                                    display_id: order.display_id,
                                  });
                                }}
                                className="rounded-md border border-rose-300 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                Reject
                              </button>
                            </div>
                          )}
                          {canManageOrders &&
                            approvalStatus === "approved" &&
                            (order.status === "pending" ||
                              order.status === "ordered" ||
                              order.status === "partially_received") && (
                              <div className="flex flex-wrap items-center justify-center gap-2">
                                <button
                                  type="button"
                                  disabled={rowActionsDisabled}
                                  onClick={() => initializeEditForm(order)}
                                  className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    rowActionsDisabled ||
                                    order.status !== "ordered"
                                  }
                                  onClick={() => initializeReceiveForm(order)}
                                  className="rounded-md border border-blue-300 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  Receive
                                </button>
                                {order.status === "pending" && (
                                  <button
                                    type="button"
                                    disabled={rowActionsDisabled}
                                    onClick={() =>
                                      void submitOrderUpdate({
                                        order,
                                        status: "ordered",
                                        action: "mark_ordered",
                                        toastMessage:
                                          "Purchase order marked as ordered.",
                                      })
                                    }
                                    className="rounded-md border border-blue-300 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60"
                                  >
                                    {updatingOrderId === order.order_id &&
                                    updatingOrderAction === "mark_ordered"
                                      ? "Saving..."
                                      : "Mark Ordered"}
                                  </button>
                                )}
                                {order.status === "ordered" && (
                                  <button
                                    type="button"
                                    disabled={rowActionsDisabled}
                                    onClick={() =>
                                      void submitOrderUpdate({
                                        order,
                                        status: "pending",
                                        action: "mark_pending",
                                        toastMessage:
                                          "Purchase order moved back to pending.",
                                      })
                                    }
                                    className="rounded-md border border-amber-300 px-2.5 py-1 text-xs font-medium text-amber-700 hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-60"
                                  >
                                    {updatingOrderId === order.order_id &&
                                    updatingOrderAction === "mark_pending"
                                      ? "Saving..."
                                      : "Mark Pending"}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={rowActionsDisabled}
                                  onClick={() =>
                                    void submitOrderUpdate({
                                      order,
                                      status: "cancelled",
                                      action: "cancel",
                                      toastMessage: "Purchase order cancelled.",
                                    })
                                  }
                                  className="rounded-md border border-rose-300 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  {updatingOrderId === order.order_id &&
                                  updatingOrderAction === "cancel"
                                    ? "Saving..."
                                    : "Cancel"}
                                </button>
                              </div>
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

      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
        <div className="text-xs text-slate-600">
          {sortedOrders.length === 0
            ? "Showing 0 of 0"
            : `Showing ${safeStartIndex + 1}-${Math.min(safeEndIndex, sortedOrders.length)} of ${sortedOrders.length}`}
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

      {rejectModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
            <h3 className="text-base font-semibold text-slate-900">
              Reject Purchase Order
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Provide a rejection reason for {rejectModalOrder.display_id}.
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
                placeholder="State why this purchase order is rejected"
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
                  if (pendingApprovalOrderId) return;
                  setRejectModalOrder(null);
                  setRejectReason("");
                  setRejectError("");
                }}
                disabled={!!pendingApprovalOrderId}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!onApprovalAction || !rejectModalOrder) return;

                  const trimmedReason = rejectReason.trim();
                  if (!trimmedReason) {
                    setRejectError("Rejection reason is required.");
                    return;
                  }

                  setPendingApprovalOrderId(rejectModalOrder.order_id);
                  try {
                    await onApprovalAction(
                      rejectModalOrder.order_id,
                      "reject",
                      trimmedReason,
                    );
                    setRejectModalOrder(null);
                    setRejectReason("");
                    setRejectError("");
                  } finally {
                    setPendingApprovalOrderId(null);
                  }
                }}
                disabled={!!pendingApprovalOrderId}
                className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pendingApprovalOrderId ? "Submitting..." : "Confirm Reject"}
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-4xl rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
            <div className="mb-3">
              <h3 className="text-lg font-semibold text-slate-900">
                Receive Purchase Order
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                {selectedOrder.display_id} -{" "}
                {selectedOrder.supplier?.supplier_name || "Unknown supplier"}
              </p>
            </div>

            <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Stock Location
                </label>
                <select
                  value={selectedLocationId}
                  onChange={(e) => setSelectedLocationId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500"
                >
                  <option value="">Select location</option>
                  {locations.map((location) => (
                    <option
                      key={location.location_id}
                      value={location.location_id}
                    >
                      {location.location_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto rounded-md border border-slate-200">
              <table className="w-full min-w-200">
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr>
                    <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Item
                    </th>
                    <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      To Receive
                    </th>
                    <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Lot Number
                    </th>
                    <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Expiry Date
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedOrder.items || []).map((item) => {
                    if (!item.item_id) return null;

                    const state = receivedItems[item.item_id] || {
                      quantity: "0",
                      lot_number: "",
                      expiry_date: "",
                    };

                    return (
                      <tr
                        key={item.order_item_id}
                        className="border-b border-slate-100 last:border-b-0"
                      >
                        <td className="px-3 py-2 text-sm text-slate-800">
                          {item.item?.item_name || item.item_id}
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={0}
                            step={1}
                            value={state.quantity}
                            onChange={(e) =>
                              setReceivedItems((prev) => ({
                                ...prev,
                                [item.item_id]: {
                                  ...state,
                                  quantity: e.target.value,
                                },
                              }))
                            }
                            className="w-28 rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-800 outline-none focus:border-blue-500"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            value={state.lot_number}
                            onChange={(e) =>
                              setReceivedItems((prev) => ({
                                ...prev,
                                [item.item_id]: {
                                  ...state,
                                  lot_number: e.target.value,
                                },
                              }))
                            }
                            placeholder="Optional"
                            className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-800 outline-none focus:border-blue-500"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="date"
                            min={todayLocalDate}
                            required
                            value={state.expiry_date}
                            onChange={(e) =>
                              setReceivedItems((prev) => ({
                                ...prev,
                                [item.item_id]: {
                                  ...state,
                                  expiry_date: e.target.value,
                                },
                              }))
                            }
                            className={`w-full rounded-md px-2 py-1.5 text-sm text-slate-800 outline-none focus:border-blue-500 ${
                              receiveAttempted && !state.expiry_date
                                ? "border-2 border-rose-400"
                                : "border border-slate-300"
                            }`}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {receiveError && (
              <p className="mt-3 text-sm font-medium text-red-700">
                {receiveError}
              </p>
            )}

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  if (isReceiving) return;
                  setSelectedOrder(null);
                }}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isReceiving}
                onClick={async () => {
                  setReceiveAttempted(true);

                  if (!selectedLocationId) {
                    setReceiveError("Please select a location.");
                    return;
                  }

                  const payloadItems = (selectedOrder.items || [])
                    .filter((item) => item.item_id)
                    .map((item) => {
                      const row = receivedItems[item.item_id] || {
                        quantity: "0",
                        lot_number: "",
                        expiry_date: "",
                      };
                      const qty = Number(row.quantity || "0");

                      return {
                        item_id: item.item_id,
                        quantity_received: Number.isFinite(qty) ? qty : 0,
                        lot_number: row.lot_number.trim() || null,
                        expiry_date: row.expiry_date || null,
                      };
                    })
                    .filter((row) => row.quantity_received > 0);

                  if (payloadItems.length === 0) {
                    setReceiveError(
                      "Please enter at least one item quantity to receive.",
                    );
                    return;
                  }

                  if (payloadItems.some((row) => !row.expiry_date)) {
                    setReceiveError(
                      "Expiry date is required for received items.",
                    );
                    return;
                  }

                  if (
                    payloadItems.some(
                      (row) =>
                        row.expiry_date && row.expiry_date < todayLocalDate,
                    )
                  ) {
                    setReceiveError("Expiry date cannot be in the past.");
                    return;
                  }

                  setIsReceiving(true);
                  setReceiveError("");

                  try {
                    const response = await fetch("/api/inventory/orders", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        order_id: selectedOrder.order_id,
                        location_id: selectedLocationId,
                        received_items: payloadItems,
                      }),
                    });

                    const payload = await response.json();
                    if (!response.ok || !payload.success) {
                      setReceiveError(
                        payload.error || "Failed to receive purchase order.",
                      );
                      toast.error(
                        payload.error || "Failed to receive purchase order.",
                      );
                      setIsReceiving(false);
                      return;
                    }

                    const transactions = (payload.data?.transactions || [])
                      .map(
                        (entry: { transaction?: ReceiveTransaction }) =>
                          entry.transaction,
                      )
                      .filter((entry: ReceiveTransaction | undefined) =>
                        Boolean(entry),
                      );

                    onOrderReceived(
                      selectedOrder.order_id,
                      payload.data?.status || "ordered",
                      transactions,
                    );
                    setSelectedOrder(null);
                    if (payload.data?.status === "received") {
                      toast.success(
                        "Purchase order fully received and status updated.",
                      );
                    } else {
                      toast.success(
                        "Purchase order partially received and status updated.",
                      );
                    }
                  } catch {
                    setReceiveError(
                      "Failed to reach server. Please try again.",
                    );
                    toast.error("Failed to reach server. Please try again.");
                  } finally {
                    setIsReceiving(false);
                  }
                }}
                className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isReceiving ? "Receiving..." : "Confirm Receive"}
              </button>
            </div>
          </div>
        </div>
      )}

      {editOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-4xl rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
            <div className="mb-3">
              <h3 className="text-lg font-semibold text-slate-900">
                Edit Purchase Order
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                {editOrder.display_id}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Supplier
                </label>
                <select
                  value={editForm.supplier_id}
                  onChange={(e) =>
                    setEditForm((prev) => ({
                      ...prev,
                      supplier_id: e.target.value,
                    }))
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500"
                >
                  <option value="">Select supplier</option>
                  {suppliers.map((supplier) => (
                    <option
                      key={supplier.supplier_id}
                      value={supplier.supplier_id}
                    >
                      {supplier.supplier_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Status
                </label>
                <select
                  value={editForm.status}
                  onChange={(e) =>
                    setEditForm((prev) => ({
                      ...prev,
                      status: e.target.value,
                    }))
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500"
                >
                  <option value="pending">Pending</option>
                  <option value="ordered">Ordered</option>
                  <option value="partially_received">Partially Received</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Expected Delivery Date
                </label>
                <input
                  type="date"
                  min={todayLocalDate}
                  value={editForm.expected_delivery_date}
                  onChange={(e) =>
                    setEditForm((prev) => ({
                      ...prev,
                      expected_delivery_date: e.target.value,
                    }))
                  }
                  className={`w-full rounded-md px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 ${
                    editSubmitAttempted && !editForm.expected_delivery_date
                      ? "border border-rose-400"
                      : "border border-slate-300"
                  }`}
                />
              </div>
            </div>

            <div className="mt-3">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Notes
              </label>
              <textarea
                value={editForm.notes}
                onChange={(e) =>
                  setEditForm((prev) => ({ ...prev, notes: e.target.value }))
                }
                rows={3}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500"
              />
            </div>

            {editLinesLocked && (
              <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Line items are locked because receiving has already started for
                this purchase order. You can still update supplier, expected
                delivery date, status, and notes.
              </p>
            )}

            <div className="mt-3 max-h-80 overflow-y-auto rounded-md border border-slate-200">
              <table className="w-full min-w-220">
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr>
                    <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Item
                    </th>
                    <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Quantity
                    </th>
                    <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Unit Price
                    </th>
                    <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Line Total
                    </th>
                    <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {editForm.items.map((line, index) => {
                    const quantity = Number(line.quantity_ordered || "0");
                    const unitPrice = Number(line.unit_price || "0");
                    const lineTotal =
                      Number.isFinite(quantity) && Number.isFinite(unitPrice)
                        ? quantity * unitPrice
                        : 0;

                    return (
                      <tr
                        key={`edit-line-${index}`}
                        className="border-b border-slate-100 last:border-b-0"
                      >
                        <td className="px-3 py-2">
                          <select
                            value={line.item_id}
                            disabled={editLinesLocked}
                            onChange={(e) => {
                              setEditItemsChanged(true);
                              setEditForm((prev) => ({
                                ...prev,
                                items: prev.items.map((entry, entryIndex) =>
                                  entryIndex === index
                                    ? { ...entry, item_id: e.target.value }
                                    : entry,
                                ),
                              }));
                            }}
                            className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-800 outline-none focus:border-blue-500"
                          >
                            <option value="">Select item</option>
                            {items.map((itemOption) => (
                              <option
                                key={itemOption.item_id}
                                value={itemOption.item_id}
                              >
                                {itemOption.item_name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={1}
                            step={1}
                            value={line.quantity_ordered}
                            disabled={editLinesLocked}
                            onChange={(e) => {
                              setEditItemsChanged(true);
                              setEditForm((prev) => ({
                                ...prev,
                                items: prev.items.map((entry, entryIndex) =>
                                  entryIndex === index
                                    ? {
                                        ...entry,
                                        quantity_ordered: e.target.value,
                                      }
                                    : entry,
                                ),
                              }));
                            }}
                            className="w-24 rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-800 outline-none focus:border-blue-500"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={0}
                            step={0.01}
                            value={line.unit_price}
                            disabled={editLinesLocked}
                            onChange={(e) => {
                              setEditItemsChanged(true);
                              setEditForm((prev) => ({
                                ...prev,
                                items: prev.items.map((entry, entryIndex) =>
                                  entryIndex === index
                                    ? { ...entry, unit_price: e.target.value }
                                    : entry,
                                ),
                              }));
                            }}
                            className="w-28 rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-800 outline-none focus:border-blue-500"
                          />
                        </td>
                        <td className="px-3 py-2 text-sm font-medium text-slate-900">
                          PHP {lineTotal.toFixed(2)}
                        </td>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            disabled={editLinesLocked}
                            onClick={() => {
                              setEditItemsChanged(true);
                              setEditForm((prev) => ({
                                ...prev,
                                items:
                                  prev.items.length > 1
                                    ? prev.items.filter(
                                        (_, entryIndex) => entryIndex !== index,
                                      )
                                    : prev.items,
                              }));
                            }}
                            className="rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-2">
              <button
                type="button"
                disabled={editLinesLocked}
                onClick={() => {
                  setEditItemsChanged(true);
                  setEditForm((prev) => ({
                    ...prev,
                    items: [
                      ...prev.items,
                      { item_id: "", quantity_ordered: "1", unit_price: "" },
                    ],
                  }));
                }}
                className="rounded-md border border-blue-300 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50"
              >
                Add Item Line
              </button>
            </div>

            {editError && (
              <p className="mt-3 text-sm font-medium text-red-700">
                {editError}
              </p>
            )}

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  if (isUpdatingOrder) return;
                  setEditSubmitAttempted(false);
                  setEditOrder(null);
                }}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isUpdatingOrder}
                onClick={async () => {
                  if (!editOrder) return;

                  setEditSubmitAttempted(true);

                  if (!editForm.supplier_id) {
                    setEditError("Please select a supplier.");
                    return;
                  }

                  if (!editForm.expected_delivery_date) {
                    setEditError("Expected delivery date is required.");
                    return;
                  }

                  if (editForm.expected_delivery_date < todayLocalDate) {
                    setEditError(
                      "Expected delivery date cannot be in the past.",
                    );
                    return;
                  }

                  const payloadItems = editForm.items
                    .map((line) => ({
                      item_id: line.item_id,
                      quantity_ordered: Number(line.quantity_ordered || "0"),
                      unit_price: Number(line.unit_price || "0"),
                    }))
                    .filter(
                      (line) =>
                        Boolean(line.item_id) &&
                        Number.isFinite(line.quantity_ordered) &&
                        line.quantity_ordered > 0 &&
                        Number.isFinite(line.unit_price) &&
                        line.unit_price >= 0,
                    );

                  if (
                    editItemsChanged &&
                    !editLinesLocked &&
                    payloadItems.length === 0
                  ) {
                    setEditError("Please add at least one valid item line.");
                    return;
                  }

                  if (
                    !editablePurchaseOrderStatuses.includes(editForm.status)
                  ) {
                    setEditError(
                      "Please choose a valid purchase order status.",
                    );
                    return;
                  }

                  setIsUpdatingOrder(true);
                  setEditError("");

                  try {
                    const response = await fetch("/api/inventory/orders", {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        order_id: editOrder.order_id,
                        supplier_id: editForm.supplier_id,
                        status: editForm.status,
                        expected_delivery_date: editForm.expected_delivery_date,
                        notes: editForm.notes.trim() || null,
                        ...(editItemsChanged && !editLinesLocked
                          ? { items: payloadItems }
                          : {}),
                      }),
                    });

                    const payload = await response.json();
                    if (!response.ok || !payload.success) {
                      setEditError(
                        payload.error || "Failed to update purchase order.",
                      );
                      toast.error(
                        payload.error || "Failed to update purchase order.",
                      );
                      setIsUpdatingOrder(false);
                      return;
                    }

                    onOrderUpdated(payload.data as PurchaseOrder);
                    setEditSubmitAttempted(false);
                    setEditOrder(null);
                    toast.success("Purchase order updated successfully.");
                  } catch {
                    setEditError("Failed to reach server. Please try again.");
                    toast.error("Failed to reach server. Please try again.");
                  } finally {
                    setIsUpdatingOrder(false);
                  }
                }}
                className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isUpdatingOrder ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
