"use client";

import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { FaSort, FaSortDown, FaSortUp } from "react-icons/fa";
import type {
  InventoryLocation,
  PurchaseOrder,
  ReceiveTransaction,
} from "./types";

const purchaseOrderStatusStyles: Record<string, string> = {
  pending: "border-amber-200 bg-amber-50 text-amber-700",
  ordered: "border-blue-200 bg-blue-50 text-blue-700",
  received: "border-green-200 bg-green-50 text-green-700",
  cancelled: "border-rose-200 bg-rose-50 text-rose-700",
};

const statusLegendItems = [
  { key: "pending", label: "Pending" },
  { key: "ordered", label: "Ordered" },
  { key: "received", label: "Received" },
  { key: "cancelled", label: "Cancelled" },
];

export default function PurchaseOrdersView({
  orders,
  locations,
  onOrderReceived,
}: {
  orders: PurchaseOrder[];
  locations: InventoryLocation[];
  onOrderReceived: (
    orderId: string,
    status: string,
    transactions: ReceiveTransaction[],
  ) => void;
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
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrder | null>(
    null,
  );
  const [selectedLocationId, setSelectedLocationId] = useState("");
  const [isReceiving, setIsReceiving] = useState(false);
  const [receiveError, setReceiveError] = useState("");
  const [receivedItems, setReceivedItems] = useState<
    Record<
      string,
      { quantity: string; lot_number: string; expiry_date: string }
    >
  >({});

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
    setReceiveError("");
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search PO ID or supplier"
          className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500"
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500"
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
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <button
                    type="button"
                    onClick={() => toggleSort("order_id")}
                    className={`inline-flex items-center gap-1 ${sortBy === "order_id" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    Order ID {renderSortIcon("order_id")}
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <button
                    type="button"
                    onClick={() => toggleSort("supplier")}
                    className={`inline-flex items-center gap-1 ${sortBy === "supplier" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    Supplier {renderSortIcon("supplier")}
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <button
                    type="button"
                    onClick={() => toggleSort("order_date")}
                    className={`inline-flex items-center gap-1 ${sortBy === "order_date" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    Order Date {renderSortIcon("order_date")}
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <button
                    type="button"
                    onClick={() => toggleSort("expected_delivery")}
                    className={`inline-flex items-center gap-1 ${sortBy === "expected_delivery" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    Expected Delivery {renderSortIcon("expected_delivery")}
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <button
                    type="button"
                    onClick={() => toggleSort("status")}
                    className={`inline-flex items-center gap-1 ${sortBy === "status" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    Status {renderSortIcon("status")}
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <button
                    type="button"
                    onClick={() => toggleSort("total_amount")}
                    className={`inline-flex items-center gap-1 ${sortBy === "total_amount" ? "text-blue-700" : "hover:text-slate-900"}`}
                  >
                    Total Amount {renderSortIcon("total_amount")}
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-sm text-slate-600"
                  >
                    No purchase orders match the selected filters.
                  </td>
                </tr>
              ) : (
                sortedOrders.map((order) => {
                  const statusColor =
                    purchaseOrderStatusStyles[order.status] ||
                    "border-slate-200 bg-slate-100 text-slate-700";

                  return (
                    <tr
                      key={order.order_id}
                      className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50"
                    >
                      <td className="px-4 py-3 text-sm font-medium text-slate-900">
                        {order.display_id}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700">
                        {order.supplier?.supplier_name || "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700">
                        {new Date(order.order_date).toLocaleDateString(
                          "en-US",
                          {
                            year: "numeric",
                            month: "short",
                            day: "2-digit",
                          },
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700">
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
                      <td className="px-4 py-3 text-sm">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${statusColor}`}
                        >
                          {order.status.charAt(0).toUpperCase() +
                            order.status.slice(1)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm font-medium text-slate-900">
                        {order.total_amount != null
                          ? `PHP ${order.total_amount.toFixed(2)}`
                          : "-"}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {(order.status === "pending" ||
                          order.status === "ordered") && (
                          <button
                            type="button"
                            onClick={() => initializeReceiveForm(order)}
                            className="rounded-md border border-blue-300 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                          >
                            Receive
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
                            className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-800 outline-none focus:border-blue-500"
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
                    toast.success("Purchase order received and stock updated.");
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
    </div>
  );
}
