"use client";

import { useMemo, useState } from "react";
import { FaBox, FaHistory, FaTruck, FaWarehouse } from "react-icons/fa";
import InventoryItemsView from "./InventoryItemsView";
import PurchaseOrdersView from "./PurchaseOrdersView";
import StockLevelsView from "./StockLevelsView";
import SuppliersView from "./SuppliersView";
import type {
  InventoryLocation,
  InventoryItem,
  PurchaseOrder,
  ReceiveTransaction,
  StockItem,
  Supplier,
  Tab,
} from "./types";

const tabs: Array<{ id: Tab; label: string; icon: React.ReactNode }> = [
  { id: "items", label: "Items", icon: <FaBox className="h-4 w-4" /> },
  {
    id: "stock",
    label: "Stock Levels",
    icon: <FaWarehouse className="h-4 w-4" />,
  },
  {
    id: "suppliers",
    label: "Suppliers",
    icon: <FaTruck className="h-4 w-4" />,
  },
  {
    id: "orders",
    label: "Purchase Orders",
    icon: <FaHistory className="h-4 w-4" />,
  },
];

type Props = {
  initialTab: Tab;
  items: InventoryItem[];
  stock: StockItem[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  locations: InventoryLocation[];
};

export default function InventoryDashboardClient({
  initialTab,
  items,
  stock,
  suppliers,
  purchaseOrders,
  locations,
}: Props) {
  const [activeTab, setActiveTab] = useState<Tab>(initialTab);
  const [stockState, setStockState] = useState<StockItem[]>(stock);
  const [purchaseOrdersState, setPurchaseOrdersState] =
    useState<PurchaseOrder[]>(purchaseOrders);

  const lowStockItems = useMemo(() => {
    return items.filter((item) => {
      const totalStock = stockState
        .filter((entry) => entry.item_id === item.item_id)
        .reduce((sum, entry) => sum + (entry.quantity_available || 0), 0);

      return totalStock <= (item.reorder_level || 10);
    });
  }, [items, stockState]);

  const totalItems = items.length;
  const totalSuppliers = suppliers.length;
  const pendingOrders = purchaseOrdersState.filter(
    (po) => po.status === "pending" || po.status === "ordered",
  ).length;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl md:text-4xl">
          Inventory Management
        </h1>
        <p className="mt-1 text-sm text-slate-600 sm:text-base">
          Manage supplies, track stock levels, and order from suppliers.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          title="Total Items"
          value={String(totalItems)}
          valueClass="text-slate-900"
        />
        <SummaryCard
          title="Low Stock"
          value={String(lowStockItems.length)}
          valueClass="text-amber-600"
        />
        <SummaryCard
          title="Suppliers"
          value={String(totalSuppliers)}
          valueClass="text-slate-900"
        />
        <SummaryCard
          title="Pending Orders"
          value={String(pendingOrders)}
          valueClass="text-blue-600"
        />
      </div>

      {lowStockItems.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-semibold text-amber-900">
            {lowStockItems.length} item(s) need reordering
          </p>
          <ul className="mt-2 space-y-1 text-sm text-amber-800">
            {lowStockItems.slice(0, 3).map((item) => (
              <li key={item.item_id}>
                {item.item_name} (reorder level: {item.reorder_level || 10})
              </li>
            ))}
            {lowStockItems.length > 3 && (
              <li>and {lowStockItems.length - 3} more item(s)</li>
            )}
          </ul>
        </div>
      )}

      <div className="border-b border-slate-200">
        <div className="flex gap-2 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? "border-emerald-600 text-emerald-600"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        {activeTab === "items" && (
          <InventoryItemsView items={items} stock={stockState} />
        )}
        {activeTab === "stock" && (
          <StockLevelsView
            stock={stockState}
            items={items}
            onStockUpdated={(stockId, newQuantityOnHand) => {
              setStockState((prev) =>
                prev.map((entry) => {
                  if (entry.stock_id !== stockId) {
                    return entry;
                  }

                  const updatedAvailable = Math.max(
                    newQuantityOnHand - (entry.quantity_reserved || 0),
                    0,
                  );

                  return {
                    ...entry,
                    quantity_on_hand: newQuantityOnHand,
                    quantity_available: updatedAvailable,
                  };
                }),
              );
            }}
          />
        )}
        {activeTab === "suppliers" && <SuppliersView suppliers={suppliers} />}
        {activeTab === "orders" && (
          <PurchaseOrdersView
            orders={purchaseOrdersState}
            locations={locations}
            onOrderReceived={(orderId, status, transactions) => {
              setPurchaseOrdersState((prev) =>
                prev.map((order) =>
                  order.order_id === orderId
                    ? {
                        ...order,
                        status,
                        actual_delivery_date:
                          status === "received"
                            ? new Date().toISOString()
                            : order.actual_delivery_date,
                      }
                    : order,
                ),
              );

              const deltaMap = new Map<string, number>();
              for (const tx of transactions) {
                const key = `${tx.item_id}:${tx.location_id}`;
                deltaMap.set(key, (deltaMap.get(key) || 0) + tx.quantity_change);
              }

              setStockState((prev) => {
                const updated = prev.map((entry) => {
                  const key = `${entry.item_id}:${entry.location_id}`;
                  const delta = deltaMap.get(key);
                  if (!delta) return entry;

                  const quantity_on_hand = entry.quantity_on_hand + delta;
                  return {
                    ...entry,
                    quantity_on_hand,
                    quantity_available: Math.max(
                      quantity_on_hand - (entry.quantity_reserved || 0),
                      0,
                    ),
                  };
                });

                const existingKeys = new Set(
                  updated.map((entry) => `${entry.item_id}:${entry.location_id}`),
                );

                const newRows = transactions
                  .filter(
                    (tx) => !existingKeys.has(`${tx.item_id}:${tx.location_id}`),
                  )
                  .map((tx) => {
                    const itemInfo = items.find((item) => item.item_id === tx.item_id);
                    const locationInfo = locations.find(
                      (location) => location.location_id === tx.location_id,
                    );
                    const quantityOnHand = tx.quantity_after ?? tx.quantity_change;

                    return {
                      stock_id: `virtual-${tx.item_id}-${tx.location_id}`,
                      item_id: tx.item_id,
                      location_id: tx.location_id,
                      quantity_on_hand: quantityOnHand,
                      quantity_reserved: 0,
                      quantity_available: Math.max(quantityOnHand, 0),
                      item: itemInfo
                        ? {
                            item_name: itemInfo.item_name,
                            display_id: itemInfo.display_id,
                          }
                        : null,
                      location: locationInfo
                        ? {
                            location_name: locationInfo.location_name,
                            display_id: locationInfo.display_id,
                          }
                        : null,
                    };
                  });

                return newRows.length > 0 ? [...updated, ...newRows] : updated;
              });
            }}
          />
        )}
      </div>
    </div>
  );
}

function SummaryCard({
  title,
  value,
  valueClass,
}: {
  title: string;
  value: string;
  valueClass: string;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {title}
      </p>
      <p className={`mt-1 text-2xl font-semibold ${valueClass}`}>{value}</p>
    </div>
  );
}
