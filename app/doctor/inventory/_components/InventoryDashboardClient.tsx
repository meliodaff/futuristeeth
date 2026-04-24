"use client";

import { useEffect, useMemo, useState } from "react";
import { FaBox, FaHistory, FaTruck, FaWarehouse } from "react-icons/fa";
import toast from "react-hot-toast";
import InventoryDashboardSkeleton from "./InventoryDashboardSkeleton";
import InventoryItemsView from "./InventoryItemsView";
import PurchaseOrdersView from "./PurchaseOrdersView";
import StockLevelsView from "./StockLevelsView";
import SuppliersView from "./SuppliersView";
import type {
  InventoryCategory,
  InventoryLocation,
  InventoryItem,
  PurchaseOrder,
  ReceiveTransaction,
  StockItem,
  Supplier,
  Tab,
} from "./types";

const INVENTORY_CACHE_TTL_MS = 60_000;

type InventoryDashboardData = {
  currentUserRole?: "doctor" | "receptionist" | "patient" | null;
  items: InventoryItem[];
  stock: StockItem[];
  suppliers: Supplier[];
  categories: InventoryCategory[];
  purchaseOrders: PurchaseOrder[];
  locations: InventoryLocation[];
};

const EMPTY_DASHBOARD_DATA: InventoryDashboardData = {
  currentUserRole: null,
  items: [],
  stock: [],
  suppliers: [],
  categories: [],
  purchaseOrders: [],
  locations: [],
};

let inventoryDashboardCache: {
  data: InventoryDashboardData;
  fetchedAt: number;
} | null = null;
let inventoryDashboardRequestInFlight: Promise<InventoryDashboardData> | null =
  null;

async function fetchInventoryDashboardData(): Promise<InventoryDashboardData> {
  const response = await fetch("/api/inventory/dashboard", {
    method: "GET",
    cache: "no-store",
  });

  const payload = (await response.json()) as {
    success?: boolean;
    data?: InventoryDashboardData;
    error?: string;
  };

  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.error || "Failed to load inventory data.");
  }

  return payload.data;
}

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
  readOnly?: boolean;
  allowItemSubmission?: boolean;
  allowSupplierSubmission?: boolean;
  allowPurchaseOrderSubmission?: boolean;
};

export default function InventoryDashboardClient({
  initialTab,
  readOnly = false,
  allowItemSubmission = false,
  allowSupplierSubmission = false,
  allowPurchaseOrderSubmission = false,
}: Props) {
  const [activeTab, setActiveTab] = useState<Tab>(initialTab);
  const [itemsState, setItemsState] = useState<InventoryItem[]>([]);
  const [stockState, setStockState] = useState<StockItem[]>([]);
  const [purchaseOrdersState, setPurchaseOrdersState] = useState<
    PurchaseOrder[]
  >([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [categories, setCategories] = useState<InventoryCategory[]>([]);
  const [locations, setLocations] = useState<InventoryLocation[]>([]);
  const [currentUserRole, setCurrentUserRole] = useState<
    "doctor" | "receptionist" | "patient" | null
  >(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isCreateItemOpen, setIsCreateItemOpen] = useState(false);
  const [isCreatePOpen, setIsCreatePOpen] = useState(false);
  const [isCreateSupplierOpen, setIsCreateSupplierOpen] = useState(false);
  const [isSavingItem, setIsSavingItem] = useState(false);
  const [isSavingPO, setIsSavingPO] = useState(false);
  const [isSavingSupplier, setIsSavingSupplier] = useState(false);
  const [itemError, setItemError] = useState("");
  const [poError, setPoError] = useState("");
  const [supplierError, setSupplierError] = useState("");
  const [itemSubmitAttempted, setItemSubmitAttempted] = useState(false);
  const [poSubmitAttempted, setPoSubmitAttempted] = useState(false);
  const [supplierSubmitAttempted, setSupplierSubmitAttempted] = useState(false);

  const [itemForm, setItemForm] = useState({
    item_name: "",
    category_id: "",
    sku: "",
    unit_of_measure: "pcs",
    reorder_level: "10",
    reorder_quantity: "50",
    unit_cost: "",
    preferred_supplier_id: "",
    notes: "",
    filling_material: "",
    filling_quantity_per_unit: "1",
    is_pos_sellable: true,
  });

  const [poForm, setPoForm] = useState<{
    supplier_id: string;
    expected_delivery_date: string;
    notes: string;
    items: Array<{
      item_id: string;
      quantity_ordered: string;
      unit_price: string;
    }>;
  }>({
    supplier_id: "",
    expected_delivery_date: "",
    notes: "",
    items: [{ item_id: "", quantity_ordered: "1", unit_price: "" }],
  });

  const [supplierForm, setSupplierForm] = useState({
    supplier_name: "",
    contact_person: "",
    email: "",
    phone: "",
    city: "",
    payment_terms: "",
    notes: "",
  });

  const lowStockItems = useMemo(() => {
    return itemsState.filter((item) => {
      const totalStock = stockState
        .filter((entry) => entry.item_id === item.item_id)
        .reduce((sum, entry) => sum + (entry.quantity_available || 0), 0);

      return totalStock <= (item.reorder_level || 10);
    });
  }, [itemsState, stockState]);

  const totalItems = itemsState.length;
  const totalSuppliers = suppliers.length;
  const approvedSuppliers = useMemo(
    () =>
      suppliers.filter(
        (supplier) =>
          supplier.approval_status === "approved" && supplier.is_active !== false,
      ),
    [suppliers],
  );
  const pendingItemApprovals = itemsState.filter(
    (item) => item.approval_status === "pending",
  ).length;
  const pendingOrders = purchaseOrdersState.filter(
    (po) => po.status === "pending" || po.status === "ordered",
  ).length;
  const pendingPurchaseOrderApprovals = purchaseOrdersState.filter(
    (po) => po.approval_status === "pending",
  ).length;

  const isMaterialsCategorySelected = useMemo(() => {
    if (!itemForm.category_id) return false;
    const selectedCategory = categories.find(
      (category) => category.category_id === itemForm.category_id,
    );
    return (
      String(selectedCategory?.category_name || "").trim().toLowerCase() ===
      "materials"
    );
  }, [categories, itemForm.category_id]);

  const todayLocalDate = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }, []);

  const hasLoadedData =
    itemsState.length > 0 ||
    stockState.length > 0 ||
    suppliers.length > 0 ||
    categories.length > 0 ||
    purchaseOrdersState.length > 0 ||
    locations.length > 0;

  const isItemNameMissing = itemSubmitAttempted && !itemForm.item_name.trim();
  const isCategoryMissing = itemSubmitAttempted && !itemForm.category_id;
  const isSkuMissing = itemSubmitAttempted && !itemForm.sku.trim();
  const isUnitOfMeasureMissing =
    itemSubmitAttempted && !itemForm.unit_of_measure.trim();
  const isReorderLevelMissing =
    itemSubmitAttempted &&
    (!itemForm.reorder_level.trim() ||
      !Number.isFinite(Number(itemForm.reorder_level)) ||
      Number(itemForm.reorder_level) <= 0);
  const isReorderQuantityMissing =
    itemSubmitAttempted &&
    (!itemForm.reorder_quantity.trim() ||
      !Number.isFinite(Number(itemForm.reorder_quantity)) ||
      Number(itemForm.reorder_quantity) <= 0);
  const isUnitCostMissing =
    itemSubmitAttempted &&
    (!itemForm.unit_cost.trim() ||
      !Number.isFinite(Number(itemForm.unit_cost)) ||
      Number(itemForm.unit_cost) < 0);
  const isPreferredSupplierMissing =
    itemSubmitAttempted && !itemForm.preferred_supplier_id;
  const isFillingMaterialMissing =
    itemSubmitAttempted &&
    isMaterialsCategorySelected &&
    !itemForm.filling_material.trim();
  const isFillingQuantityMissing =
    itemSubmitAttempted &&
    isMaterialsCategorySelected &&
    Boolean(itemForm.filling_material.trim()) &&
    (!itemForm.filling_quantity_per_unit.trim() ||
      !Number.isFinite(Number(itemForm.filling_quantity_per_unit)) ||
      Number(itemForm.filling_quantity_per_unit) <= 0);

  const applyInventoryData = (data: InventoryDashboardData) => {
    setCurrentUserRole(data.currentUserRole || null);
    setItemsState(data.items);
    setStockState(data.stock);
    setSuppliers(data.suppliers);
    setCategories(data.categories);
    setPurchaseOrdersState(data.purchaseOrders);
    setLocations(data.locations);
  };

  const syncInventoryCacheFromState = () => {
    // Avoid clobbering a warm module cache with empty initial state on remount.
    if (!hasLoadedData) {
      return;
    }

    inventoryDashboardCache = {
      data: {
        currentUserRole,
        items: itemsState,
        stock: stockState,
        suppliers,
        categories,
        purchaseOrders: purchaseOrdersState,
        locations,
      },
      fetchedAt: Date.now(),
    };
  };

  const handleItemApproval = async (
    itemId: string,
    action: "approve" | "reject",
    approvalNotes?: string,
  ) => {
    try {
      const response = await fetch("/api/inventory/items/approval", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item_id: itemId,
          action,
          approval_notes: approvalNotes || null,
        }),
      });

      const payload = (await response.json()) as {
        success?: boolean;
        data?: InventoryItem;
        error?: string;
        message?: string;
      };

      if (!response.ok || !payload.success || !payload.data) {
        toast.error(payload.error || "Failed to update item approval.");
        return;
      }

      setItemsState((prev) =>
        prev.map((item) =>
          item.item_id === itemId ? { ...item, ...payload.data } : item,
        ),
      );

      toast.success(payload.message || "Item approval updated.");
    } catch {
      toast.error("Failed to reach server. Please try again.");
    }
  };

  const handleSupplierApproval = async (
    supplierId: string,
    action: "approve" | "reject",
    approvalNotes?: string,
  ) => {
    try {
      const response = await fetch("/api/inventory/suppliers/approval", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplier_id: supplierId,
          action,
          approval_notes: approvalNotes || null,
        }),
      });

      const payload = (await response.json()) as {
        success?: boolean;
        data?: Supplier;
        error?: string;
        message?: string;
      };

      if (!response.ok || !payload.success || !payload.data) {
        toast.error(payload.error || "Failed to update supplier approval.");
        return;
      }

      setSuppliers((prev) =>
        prev.map((supplier) =>
          supplier.supplier_id === supplierId
            ? { ...supplier, ...payload.data }
            : supplier,
        ),
      );

      toast.success(payload.message || "Supplier approval updated.");
    } catch {
      toast.error("Failed to reach server. Please try again.");
    }
  };

  const handlePurchaseOrderApproval = async (
    orderId: string,
    action: "approve" | "reject",
    approvalNotes?: string,
  ) => {
    try {
      const response = await fetch("/api/inventory/orders/approval", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: orderId,
          action,
          approval_notes: approvalNotes || null,
        }),
      });

      const payload = (await response.json()) as {
        success?: boolean;
        data?: PurchaseOrder;
        error?: string;
        message?: string;
      };

      if (!response.ok || !payload.success || !payload.data) {
        toast.error(
          payload.error || "Failed to update purchase order approval.",
        );
        return;
      }

      setPurchaseOrdersState((prev) =>
        prev.map((order) =>
          order.order_id === orderId ? { ...order, ...payload.data } : order,
        ),
      );

      toast.success(payload.message || "Purchase order approval updated.");
    } catch {
      toast.error("Failed to reach server. Please try again.");
    }
  };

  const loadInventoryData = async ({
    forceRefresh = false,
  }: {
    forceRefresh?: boolean;
  } = {}) => {
    const now = Date.now();
    const hasFreshCache =
      !forceRefresh &&
      inventoryDashboardCache &&
      now - inventoryDashboardCache.fetchedAt < INVENTORY_CACHE_TTL_MS;

    if (hasFreshCache && inventoryDashboardCache) {
      applyInventoryData(inventoryDashboardCache.data);
      setLoading(false);
      return;
    }

    const shouldShowLoading = !hasLoadedData;

    if (shouldShowLoading) {
      setLoading(true);
    }

    setError(null);

    try {
      if (!inventoryDashboardRequestInFlight) {
        inventoryDashboardRequestInFlight = fetchInventoryDashboardData();
      }

      const freshData = await inventoryDashboardRequestInFlight;
      inventoryDashboardCache = {
        data: freshData,
        fetchedAt: Date.now(),
      };
      applyInventoryData(freshData);
    } catch (fetchError) {
      console.error("Inventory dashboard query error:", fetchError);
      const message =
        fetchError && typeof fetchError === "object" && "message" in fetchError
          ? String(fetchError.message)
          : "Failed to load inventory data.";
      setError(message);
      applyInventoryData(EMPTY_DASHBOARD_DATA);
    } finally {
      inventoryDashboardRequestInFlight = null;
      if (shouldShowLoading) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    void loadInventoryData();
  }, []);

  useEffect(() => {
    syncInventoryCacheFromState();
  }, [
    currentUserRole,
    itemsState,
    stockState,
    suppliers,
    categories,
    purchaseOrdersState,
    locations,
    hasLoadedData,
  ]);

  useEffect(() => {
    if (isMaterialsCategorySelected) return;

    setItemForm((prev) => {
      if (
        prev.filling_material === "" &&
        prev.filling_quantity_per_unit === "1" &&
        prev.is_pos_sellable
      ) {
        return prev;
      }

      return {
        ...prev,
        filling_material: "",
        filling_quantity_per_unit: "1",
        is_pos_sellable: true,
      };
    });
  }, [isMaterialsCategorySelected]);

  if (loading && !hasLoadedData) {
    return <InventoryDashboardSkeleton />;
  }

  if (error && !hasLoadedData) {
    return (
      <InventoryDashboardError
        error={error}
        onRetry={() => {
          void loadInventoryData({ forceRefresh: true });
        }}
      />
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl md:text-4xl">
          Inventory Management
        </h1>
        <p className="mt-1 text-sm text-slate-600 sm:text-base">
          Manage supplies, track stock levels, and order from suppliers.
        </p>
        {error && hasLoadedData && (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {error}
          </div>
        )}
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
          title="Pending Item Approvals"
          value={String(pendingItemApprovals)}
          valueClass="text-amber-700"
        />
        <SummaryCard
          title="Pending Orders"
          value={String(pendingOrders)}
          valueClass="text-blue-600"
        />
        <SummaryCard
          title="Pending PO Approvals"
          value={String(pendingPurchaseOrderApprovals)}
          valueClass="text-amber-700"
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

      <div className="border-b border-slate-200 pb-2">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2 overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`cursor-pointer flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? "border-blue-600 text-blue-700"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>

          <div className="shrink-0">
            {(!readOnly || allowItemSubmission) && activeTab === "items" && (
              <button
                type="button"
                onClick={() => {
                  setItemError("");
                  setItemSubmitAttempted(false);
                  setIsCreateItemOpen(true);
                }}
                className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Add Item
              </button>
            )}

            {(!readOnly || allowPurchaseOrderSubmission) &&
              activeTab === "orders" && (
                <button
                  type="button"
                  onClick={() => {
                    setPoError("");
                    setPoSubmitAttempted(false);
                    setIsCreatePOpen(true);
                  }}
                  className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  Create Purchase Order
                </button>
              )}

            {(!readOnly || allowSupplierSubmission) &&
              activeTab === "suppliers" && (
                <button
                  type="button"
                  onClick={() => {
                    setSupplierError("");
                    setSupplierSubmitAttempted(false);
                    setIsCreateSupplierOpen(true);
                  }}
                  className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  Add Supplier
                </button>
              )}
          </div>
        </div>
      </div>

      <div>
        {activeTab === "items" && (
          <InventoryItemsView
            items={itemsState}
            stock={stockState}
            canApproveItems={currentUserRole === "doctor"}
            onApprovalAction={handleItemApproval}
          />
        )}
        {activeTab === "stock" && (
          <StockLevelsView
            stock={stockState}
            items={itemsState}
            canDirectRestock={currentUserRole === "doctor"}
            canRequestRestock={currentUserRole === "receptionist"}
            canApproveRequests={currentUserRole === "doctor"}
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
        {activeTab === "suppliers" && (
          <SuppliersView
            suppliers={suppliers}
            canApproveSuppliers={currentUserRole === "doctor"}
            onApprovalAction={handleSupplierApproval}
          />
        )}
        {activeTab === "orders" && (
          <PurchaseOrdersView
            orders={purchaseOrdersState}
            suppliers={suppliers}
            items={itemsState}
            locations={locations}
            canManageOrders={currentUserRole === "doctor"}
            canApproveOrders={currentUserRole === "doctor"}
            onApprovalAction={handlePurchaseOrderApproval}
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
                deltaMap.set(
                  key,
                  (deltaMap.get(key) || 0) + tx.quantity_change,
                );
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
                  updated.map(
                    (entry) => `${entry.item_id}:${entry.location_id}`,
                  ),
                );

                const newRows = transactions
                  .filter(
                    (tx) =>
                      !existingKeys.has(`${tx.item_id}:${tx.location_id}`),
                  )
                  .map((tx) => {
                    const itemInfo = itemsState.find(
                      (item) => item.item_id === tx.item_id,
                    );
                    const locationInfo = locations.find(
                      (location) => location.location_id === tx.location_id,
                    );
                    const quantityOnHand =
                      tx.quantity_after ?? tx.quantity_change;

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

              void loadInventoryData({ forceRefresh: true });
            }}
            onOrderUpdated={(updatedOrder) => {
              setPurchaseOrdersState((prev) =>
                prev.map((order) =>
                  order.order_id === updatedOrder.order_id
                    ? updatedOrder
                    : order,
                ),
              );

              void loadInventoryData({ forceRefresh: true });
            }}
          />
        )}
      </div>

      {isCreateItemOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-2xl rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
            <h3 className="text-lg font-semibold text-slate-900">
              Add Inventory Item
            </h3>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Item Name
                </label>
                <input
                  type="text"
                  required
                  value={itemForm.item_name}
                  onChange={(e) =>
                    setItemForm((prev) => ({
                      ...prev,
                      item_name: e.target.value,
                    }))
                  }
                  className={`w-full rounded-md px-3 py-2 text-sm text-slate-800 outline-none ${
                    isItemNameMissing
                      ? "border border-red-500 focus:border-red-500"
                      : "border border-slate-300"
                  }`}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Category
                </label>
                <select
                  required
                  value={itemForm.category_id}
                  onChange={(e) =>
                    setItemForm((prev) => ({
                      ...prev,
                      category_id: e.target.value,
                    }))
                  }
                  className={`w-full rounded-md px-3 py-2 text-sm text-slate-800 outline-none ${
                    isCategoryMissing
                      ? "border border-red-500 focus:border-red-500"
                      : "border border-slate-300"
                  }`}
                >
                  <option value="">Select category</option>
                  {categories.map((category) => (
                    <option
                      key={category.category_id}
                      value={category.category_id}
                    >
                      {category.category_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  SKU
                </label>
                <input
                  type="text"
                  required
                  value={itemForm.sku}
                  onChange={(e) =>
                    setItemForm((prev) => ({ ...prev, sku: e.target.value }))
                  }
                  className={`w-full rounded-md px-3 py-2 text-sm text-slate-800 outline-none ${
                    isSkuMissing
                      ? "border border-red-500 focus:border-red-500"
                      : "border border-slate-300"
                  }`}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Unit of Measure
                </label>
                <select
                  required
                  value={itemForm.unit_of_measure}
                  onChange={(e) =>
                    setItemForm((prev) => ({
                      ...prev,
                      unit_of_measure: e.target.value,
                    }))
                  }
                  className={`w-full rounded-md px-3 py-2 text-sm text-slate-800 outline-none ${
                    isUnitOfMeasureMissing
                      ? "border border-red-500 focus:border-red-500"
                      : "border border-slate-300"
                  }`}
                >
                  <option value="pcs">Pieces (pcs)</option>
                  <option value="capsule">Capsule</option>
                  <option value="unit">Unit</option>
                  <option value="box">Box</option>
                  <option value="pack">Pack</option>
                  <option value="set">Set</option>
                  <option value="pair">Pair</option>
                  <option value="bottle">Bottle</option>
                  <option value="vial">Vial</option>
                  <option value="tube">Tube</option>
                  <option value="syringe">Syringe</option>
                  <option value="ml">Milliliter (mL)</option>
                  <option value="l">Liter (L)</option>
                  <option value="g">Gram (g)</option>
                  <option value="kg">Kilogram (kg)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Reorder Level
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={itemForm.reorder_level}
                  onChange={(e) =>
                    setItemForm((prev) => ({
                      ...prev,
                      reorder_level: e.target.value,
                    }))
                  }
                  className={`w-full rounded-md px-3 py-2 text-sm text-slate-800 outline-none ${
                    isReorderLevelMissing
                      ? "border border-red-500 focus:border-red-500"
                      : "border border-slate-300"
                  }`}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Reorder Quantity
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={itemForm.reorder_quantity}
                  onChange={(e) =>
                    setItemForm((prev) => ({
                      ...prev,
                      reorder_quantity: e.target.value,
                    }))
                  }
                  className={`w-full rounded-md px-3 py-2 text-sm text-slate-800 outline-none ${
                    isReorderQuantityMissing
                      ? "border border-red-500 focus:border-red-500"
                      : "border border-slate-300"
                  }`}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Unit Cost (PHP)
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  step="0.01"
                  value={itemForm.unit_cost}
                  onChange={(e) =>
                    setItemForm((prev) => ({
                      ...prev,
                      unit_cost: e.target.value,
                    }))
                  }
                  className={`w-full rounded-md px-3 py-2 text-sm text-slate-800 outline-none ${
                    isUnitCostMissing
                      ? "border border-red-500 focus:border-red-500"
                      : "border border-slate-300"
                  }`}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Preferred Supplier
                </label>
                <select
                  required
                  value={itemForm.preferred_supplier_id}
                  onChange={(e) =>
                    setItemForm((prev) => ({
                      ...prev,
                      preferred_supplier_id: e.target.value,
                    }))
                  }
                  className={`w-full rounded-md px-3 py-2 text-sm text-slate-800 outline-none ${
                    isPreferredSupplierMissing
                      ? "border border-red-500 focus:border-red-500"
                      : "border border-slate-300"
                  }`}
                >
                  <option value="">Select supplier</option>
                  {approvedSuppliers.map((supplier) => (
                    <option
                      key={supplier.supplier_id}
                      value={supplier.supplier_id}
                    >
                      {supplier.supplier_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Notes
                </label>
                <textarea
                  rows={3}
                  value={itemForm.notes}
                  onChange={(e) =>
                    setItemForm((prev) => ({ ...prev, notes: e.target.value }))
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              {isMaterialsCategorySelected && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Filling Material Mapping
                    </label>
                    <select
                      required
                      value={itemForm.filling_material}
                      onChange={(e) => {
                        const value = e.target.value;
                        setItemForm((prev) => ({
                          ...prev,
                          filling_material: value,
                          is_pos_sellable: value ? false : prev.is_pos_sellable,
                        }));
                      }}
                      className={`w-full rounded-md px-3 py-2 text-sm text-slate-800 outline-none ${
                        isFillingMaterialMissing
                          ? "border border-red-500 focus:border-red-500"
                          : "border border-slate-300"
                      }`}
                    >
                      <option value="">None (regular materials item)</option>
                      <option value="composite">Composite</option>
                      <option value="amalgam">Amalgam</option>
                      <option value="gold">Gold</option>
                      <option value="ceramic">Ceramic</option>
                      <option value="glass_ionomer">Glass Ionomer</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Filling Qty Per Unit
                    </label>
                    <input
                      type="number"
                      required
                      min={0.01}
                      step="0.01"
                      value={itemForm.filling_quantity_per_unit}
                      onChange={(e) =>
                        setItemForm((prev) => ({
                          ...prev,
                          filling_quantity_per_unit: e.target.value,
                        }))
                      }
                      className={`w-full rounded-md px-3 py-2 text-sm text-slate-800 outline-none ${
                        isFillingQuantityMissing
                          ? "border border-red-500 focus:border-red-500"
                          : "border border-slate-300"
                      }`}
                      disabled={!itemForm.filling_material}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={
                          itemForm.filling_material ? false : itemForm.is_pos_sellable
                        }
                        onChange={(e) =>
                          setItemForm((prev) => ({
                            ...prev,
                            is_pos_sellable: e.target.checked,
                          }))
                        }
                        disabled={Boolean(itemForm.filling_material)}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      POS sellable
                    </label>
                    {itemForm.filling_material && (
                      <p className="mt-1 text-xs text-slate-500">
                        Filling-mapped items are automatically hidden from POS.
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>

            {itemError && (
              <p className="mt-3 text-sm font-medium text-red-700">
                {itemError}
              </p>
            )}

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  if (isSavingItem) return;
                  setItemSubmitAttempted(false);
                  setIsCreateItemOpen(false);
                }}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSavingItem}
                onClick={async () => {
                  setItemSubmitAttempted(true);

                  if (!itemForm.item_name.trim() || !itemForm.category_id) {
                    setItemError("Item name and category are required.");
                    return;
                  }

                  setIsSavingItem(true);
                  setItemError("");

                  const reorderLevel = Number(itemForm.reorder_level || "0");
                  const reorderQuantity = Number(
                    itemForm.reorder_quantity || "0",
                  );
                  const unitCost = itemForm.unit_cost
                    ? Number(itemForm.unit_cost)
                    : null;
                  const sku = itemForm.sku.trim();
                  const unitOfMeasure = itemForm.unit_of_measure.trim();
                  const preferredSupplierId =
                    itemForm.preferred_supplier_id || null;
                  const normalizedFillingMaterial = itemForm.filling_material
                    .trim()
                    .toLowerCase();
                  const fillingQuantityPerUnitRaw =
                    itemForm.filling_quantity_per_unit.trim();
                  const fillingQuantityPerUnit = Number(fillingQuantityPerUnitRaw);

                  const hasMissingRequiredField =
                    !itemForm.item_name.trim() ||
                    !itemForm.category_id ||
                    !sku ||
                    !unitOfMeasure ||
                    !Number.isFinite(reorderLevel) ||
                    reorderLevel <= 0 ||
                    !Number.isFinite(reorderQuantity) ||
                    reorderQuantity <= 0 ||
                    unitCost === null ||
                    !Number.isFinite(unitCost) ||
                    unitCost < 0 ||
                    !preferredSupplierId ||
                    (isMaterialsCategorySelected && !normalizedFillingMaterial);

                  if (hasMissingRequiredField) {
                    setItemError(
                      "Please complete all required fields. Notes is optional.",
                    );
                    setIsSavingItem(false);
                    return;
                  }

                  if (
                    normalizedFillingMaterial &&
                    (!fillingQuantityPerUnitRaw ||
                      !Number.isFinite(fillingQuantityPerUnit) ||
                      fillingQuantityPerUnit <= 0)
                  ) {
                    setItemError(
                      "Filling qty per unit must be greater than zero.",
                    );
                    setIsSavingItem(false);
                    return;
                  }

                  try {
                    const response = await fetch("/api/inventory/items", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        item_name: itemForm.item_name.trim(),
                        category_id: itemForm.category_id,
                        sku,
                        unit_of_measure: unitOfMeasure,
                        reorder_level:
                          Number.isFinite(reorderLevel) && reorderLevel > 0
                            ? reorderLevel
                            : null,
                        reorder_quantity:
                          Number.isFinite(reorderQuantity) &&
                          reorderQuantity > 0
                            ? reorderQuantity
                            : null,
                        unit_cost: unitCost,
                        preferred_supplier_id: preferredSupplierId,
                        notes: itemForm.notes.trim() || null,
                        filling_material: normalizedFillingMaterial || null,
                        filling_quantity_per_unit: normalizedFillingMaterial
                          ? fillingQuantityPerUnit
                          : 1,
                        is_pos_sellable: normalizedFillingMaterial
                          ? false
                          : itemForm.is_pos_sellable,
                      }),
                    });

                    const payload = await response.json();
                    if (!response.ok || !payload.success) {
                      setItemError(payload.error || "Failed to create item.");
                      toast.error(payload.error || "Failed to create item.");
                      setIsSavingItem(false);
                      return;
                    }

                    const created = payload.data as InventoryItem;
                    const category = categories.find(
                      (entry) => entry.category_id === itemForm.category_id,
                    );

                    setItemsState((prev) => [
                      {
                        ...created,
                        category_id: itemForm.category_id,
                        category: category
                          ? { category_name: category.category_name }
                          : created.category,
                      },
                      ...prev,
                    ]);

                    setIsCreateItemOpen(false);
                    setItemSubmitAttempted(false);
                    toast.success(
                      payload.message || "Inventory item added successfully.",
                    );
                    void loadInventoryData({ forceRefresh: true });
                    setItemForm({
                      item_name: "",
                      category_id: "",
                      sku: "",
                      unit_of_measure: "pcs",
                      reorder_level: "10",
                      reorder_quantity: "50",
                      unit_cost: "",
                      preferred_supplier_id: "",
                      notes: "",
                      filling_material: "",
                      filling_quantity_per_unit: "1",
                      is_pos_sellable: true,
                    });
                  } catch {
                    setItemError("Failed to reach server. Please try again.");
                    toast.error("Failed to reach server. Please try again.");
                  } finally {
                    setIsSavingItem(false);
                  }
                }}
                className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSavingItem ? "Saving..." : "Save Item"}
              </button>
            </div>
          </div>
        </div>
      )}

      {isCreatePOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-4xl rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
            <h3 className="text-lg font-semibold text-slate-900">
              Create Purchase Order
            </h3>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Supplier
                </label>
                <select
                  value={poForm.supplier_id}
                  onChange={(e) =>
                    setPoForm((prev) => ({
                      ...prev,
                      supplier_id: e.target.value,
                    }))
                  }
                  className={`w-full rounded-md px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 ${
                    poSubmitAttempted && !poForm.supplier_id
                      ? "border border-rose-400"
                      : "border border-slate-300"
                  }`}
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
                  Expected Delivery Date
                </label>
                <input
                  type="date"
                  min={todayLocalDate}
                  required
                  value={poForm.expected_delivery_date}
                  onChange={(e) =>
                    setPoForm((prev) => ({
                      ...prev,
                      expected_delivery_date: e.target.value,
                    }))
                  }
                  className={`w-full rounded-md px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 ${
                    poSubmitAttempted && !poForm.expected_delivery_date
                      ? "border border-rose-400"
                      : "border border-slate-300"
                  }`}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={poForm.notes}
                  onChange={(e) =>
                    setPoForm((prev) => ({ ...prev, notes: e.target.value }))
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="mt-4 overflow-x-auto rounded-md border border-slate-200">
              <table className="w-full min-w-200">
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr>
                    <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Item
                    </th>
                    <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Qty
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
                  {poForm.items.map((row, index) => {
                    const qty = Number(row.quantity_ordered || "0");
                    const unitPrice = Number(row.unit_price || "0");
                    const lineTotal =
                      Number.isFinite(qty) && Number.isFinite(unitPrice)
                        ? qty * unitPrice
                        : 0;

                    return (
                      <tr
                        key={`row-${index}`}
                        className="border-b border-slate-100 last:border-b-0"
                      >
                        <td className="px-3 py-2">
                          <select
                            value={row.item_id}
                            onChange={(e) =>
                              setPoForm((prev) => ({
                                ...prev,
                                items: prev.items.map((entry, entryIndex) =>
                                  entryIndex === index
                                    ? {
                                        ...entry,
                                        item_id: e.target.value,
                                        unit_price:
                                          entry.unit_price ||
                                          String(
                                            itemsState.find(
                                              (item) =>
                                                item.item_id === e.target.value,
                                            )?.unit_cost || "",
                                          ),
                                      }
                                    : entry,
                                ),
                              }))
                            }
                            className={`w-full rounded-md px-2 py-1.5 text-sm text-slate-800 outline-none focus:border-blue-500 ${
                              poSubmitAttempted && !row.item_id
                                ? "border border-rose-400"
                                : "border border-slate-300"
                            }`}
                          >
                            <option value="">Select item</option>
                            {itemsState.map((item) => (
                              <option key={item.item_id} value={item.item_id}>
                                {item.item_name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={1}
                            value={row.quantity_ordered}
                            onChange={(e) =>
                              setPoForm((prev) => ({
                                ...prev,
                                items: prev.items.map((entry, entryIndex) =>
                                  entryIndex === index
                                    ? {
                                        ...entry,
                                        quantity_ordered: e.target.value,
                                      }
                                    : entry,
                                ),
                              }))
                            }
                            className={`w-24 rounded-md px-2 py-1.5 text-sm text-slate-800 outline-none focus:border-blue-500 ${
                              poSubmitAttempted &&
                              (!row.quantity_ordered ||
                                Number(row.quantity_ordered || "0") <= 0)
                                ? "border border-rose-400"
                                : "border border-slate-300"
                            }`}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={row.unit_price}
                            onChange={(e) =>
                              setPoForm((prev) => ({
                                ...prev,
                                items: prev.items.map((entry, entryIndex) =>
                                  entryIndex === index
                                    ? { ...entry, unit_price: e.target.value }
                                    : entry,
                                ),
                              }))
                            }
                            className={`w-28 rounded-md px-2 py-1.5 text-sm text-slate-800 outline-none focus:border-blue-500 ${
                              poSubmitAttempted && row.unit_price === ""
                                ? "border border-rose-400"
                                : "border border-slate-300"
                            }`}
                          />
                        </td>
                        <td className="px-3 py-2 text-sm font-medium text-slate-700">
                          PHP {lineTotal.toFixed(2)}
                        </td>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            onClick={() =>
                              setPoForm((prev) => ({
                                ...prev,
                                items:
                                  prev.items.length > 1
                                    ? prev.items.filter(
                                        (_, entryIndex) => entryIndex !== index,
                                      )
                                    : prev.items,
                              }))
                            }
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

            <div className="mt-3 flex items-center justify-between">
              <button
                type="button"
                onClick={() =>
                  setPoForm((prev) => ({
                    ...prev,
                    items: [
                      ...prev.items,
                      { item_id: "", quantity_ordered: "1", unit_price: "" },
                    ],
                  }))
                }
                className="rounded-md border border-blue-300 px-3 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-50"
              >
                Add Line Item
              </button>

              <p className="text-sm font-semibold text-slate-800">
                Total: PHP{" "}
                {poForm.items
                  .reduce((sum, row) => {
                    const qty = Number(row.quantity_ordered || "0");
                    const unitPrice = Number(row.unit_price || "0");
                    if (!Number.isFinite(qty) || !Number.isFinite(unitPrice))
                      return sum;
                    return sum + qty * unitPrice;
                  }, 0)
                  .toFixed(2)}
              </p>
            </div>

            {poError && (
              <p className="mt-3 text-sm font-medium text-red-700">{poError}</p>
            )}

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  if (isSavingPO) return;
                  setPoSubmitAttempted(false);
                  setIsCreatePOpen(false);
                }}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSavingPO}
                onClick={async () => {
                  setPoSubmitAttempted(true);

                  if (!poForm.supplier_id) {
                    setPoError("Supplier is required.");
                    return;
                  }

                  if (!poForm.expected_delivery_date) {
                    setPoError("Expected delivery date is required.");
                    return;
                  }

                  if (
                    poForm.expected_delivery_date &&
                    poForm.expected_delivery_date < todayLocalDate
                  ) {
                    setPoError("Expected delivery date cannot be in the past.");
                    return;
                  }

                  const lines = poForm.items
                    .map((row) => ({
                      item_id: row.item_id,
                      quantity_ordered: Number(row.quantity_ordered || "0"),
                      unit_price: Number(row.unit_price || "0"),
                    }))
                    .filter(
                      (row) =>
                        row.item_id &&
                        Number.isFinite(row.quantity_ordered) &&
                        row.quantity_ordered > 0 &&
                        Number.isFinite(row.unit_price) &&
                        row.unit_price >= 0,
                    );

                  if (lines.length === 0) {
                    setPoError("Add at least one valid line item.");
                    return;
                  }

                  setIsSavingPO(true);
                  setPoError("");

                  try {
                    const response = await fetch("/api/inventory/orders", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        supplier_id: poForm.supplier_id,
                        expected_delivery_date:
                          poForm.expected_delivery_date || null,
                        items: lines,
                        notes: poForm.notes.trim() || null,
                      }),
                    });

                    const payload = await response.json();
                    if (!response.ok || !payload.success) {
                      setPoError(
                        payload.error || "Failed to create purchase order.",
                      );
                      toast.error(
                        payload.error || "Failed to create purchase order.",
                      );
                      setIsSavingPO(false);
                      return;
                    }

                    const nowIso = new Date().toISOString();
                    const supplier = suppliers.find(
                      (entry) => entry.supplier_id === poForm.supplier_id,
                    );

                    const createdOrder: PurchaseOrder = {
                      order_id:
                        payload.data?.order_id || `local-po-${Date.now()}`,
                      display_id: payload.data?.display_id || "Pending ID",
                      supplier_id: poForm.supplier_id,
                      status: payload.data?.status || "pending",
                      order_date: payload.data?.order_date || nowIso,
                      expected_delivery_date:
                        poForm.expected_delivery_date || null,
                      actual_delivery_date: null,
                      total_amount:
                        payload.data?.total_amount ||
                        lines.reduce(
                          (
                            sum: number,
                            line: {
                              quantity_ordered: number;
                              unit_price: number;
                            },
                          ) => sum + line.quantity_ordered * line.unit_price,
                          0,
                        ),
                      supplier: supplier
                        ? {
                            supplier_id: supplier.supplier_id,
                            supplier_name: supplier.supplier_name,
                            display_id: supplier.display_id,
                          }
                        : null,
                      items: lines.map((line, index) => {
                        const item = itemsState.find(
                          (entry) => entry.item_id === line.item_id,
                        );
                        return {
                          order_item_id: `local-order-item-${Date.now()}-${index}`,
                          item_id: line.item_id,
                          quantity_ordered: line.quantity_ordered,
                          quantity_received: 0,
                          unit_price: line.unit_price,
                          item: item
                            ? {
                                item_name: item.item_name,
                                display_id: item.display_id,
                              }
                            : null,
                        };
                      }),
                    };

                    setPurchaseOrdersState((prev) => [createdOrder, ...prev]);
                    setIsCreatePOpen(false);
                    setPoSubmitAttempted(false);
                    toast.success(
                      payload.message || "Purchase order created successfully.",
                    );
                    void loadInventoryData({ forceRefresh: true });
                    setPoForm({
                      supplier_id: "",
                      expected_delivery_date: "",
                      notes: "",
                      items: [
                        { item_id: "", quantity_ordered: "1", unit_price: "" },
                      ],
                    });
                  } catch {
                    setPoError("Failed to reach server. Please try again.");
                    toast.error("Failed to reach server. Please try again.");
                  } finally {
                    setIsSavingPO(false);
                  }
                }}
                className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSavingPO ? "Saving..." : "Save Purchase Order"}
              </button>
            </div>
          </div>
        </div>
      )}

      {isCreateSupplierOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-2xl rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
            <h3 className="text-lg font-semibold text-slate-900">
              Add Supplier
            </h3>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Supplier Name
                </label>
                <input
                  type="text"
                  value={supplierForm.supplier_name}
                  onChange={(e) =>
                    setSupplierForm((prev) => ({
                      ...prev,
                      supplier_name: e.target.value,
                    }))
                  }
                  placeholder="Enter supplier/company name"
                  className={`w-full rounded-md px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 ${
                    supplierSubmitAttempted &&
                    !supplierForm.supplier_name.trim()
                      ? "border border-rose-400"
                      : "border border-slate-300"
                  }`}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Contact Person
                </label>
                <input
                  type="text"
                  value={supplierForm.contact_person}
                  onChange={(e) =>
                    setSupplierForm((prev) => ({
                      ...prev,
                      contact_person: e.target.value,
                    }))
                  }
                  required
                  placeholder="Enter contact person"
                  className={`w-full rounded-md px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 ${
                    supplierSubmitAttempted &&
                    !supplierForm.contact_person.trim()
                      ? "border border-rose-400"
                      : "border border-slate-300"
                  }`}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Email
                </label>
                <input
                  type="email"
                  value={supplierForm.email}
                  onChange={(e) =>
                    setSupplierForm((prev) => ({
                      ...prev,
                      email: e.target.value,
                    }))
                  }
                  required
                  placeholder="example@company.com"
                  className={`w-full rounded-md px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 ${
                    supplierSubmitAttempted && !supplierForm.email.trim()
                      ? "border border-rose-400"
                      : "border border-slate-300"
                  }`}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Phone
                </label>
                <input
                  type="text"
                  value={supplierForm.phone}
                  onChange={(e) =>
                    setSupplierForm((prev) => ({
                      ...prev,
                      phone: e.target.value.replace(/\D/g, "").slice(0, 11),
                    }))
                  }
                  inputMode="numeric"
                  maxLength={11}
                  required
                  placeholder="e.g. 09171234567"
                  className={`w-full rounded-md px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 ${
                    supplierSubmitAttempted &&
                    supplierForm.phone.trim().length !== 11
                      ? "border border-rose-400"
                      : "border border-slate-300"
                  }`}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  City
                </label>
                <input
                  type="text"
                  value={supplierForm.city}
                  onChange={(e) =>
                    setSupplierForm((prev) => ({
                      ...prev,
                      city: e.target.value,
                    }))
                  }
                  required
                  placeholder="e.g. Quezon City"
                  className={`w-full rounded-md px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 ${
                    supplierSubmitAttempted && !supplierForm.city.trim()
                      ? "border border-rose-400"
                      : "border border-slate-300"
                  }`}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Payment Terms
                </label>
                <input
                  type="text"
                  value={supplierForm.payment_terms}
                  onChange={(e) =>
                    setSupplierForm((prev) => ({
                      ...prev,
                      payment_terms: e.target.value,
                    }))
                  }
                  required
                  placeholder="e.g. Net 30"
                  className={`w-full rounded-md px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 ${
                    supplierSubmitAttempted &&
                    !supplierForm.payment_terms.trim()
                      ? "border border-rose-400"
                      : "border border-slate-300"
                  }`}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Notes
                </label>
                <textarea
                  rows={3}
                  value={supplierForm.notes}
                  onChange={(e) =>
                    setSupplierForm((prev) => ({
                      ...prev,
                      notes: e.target.value,
                    }))
                  }
                  placeholder="Optional notes about this supplier"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {supplierError && (
              <p className="mt-3 text-sm font-medium text-red-700">
                {supplierError}
              </p>
            )}

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  if (isSavingSupplier) return;
                  setSupplierSubmitAttempted(false);
                  setIsCreateSupplierOpen(false);
                }}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSavingSupplier}
                onClick={async () => {
                  setSupplierSubmitAttempted(true);
                  const normalizedPhone = supplierForm.phone.trim();
                  const hasMissingRequiredSupplierField =
                    !supplierForm.supplier_name.trim() ||
                    !supplierForm.contact_person.trim() ||
                    !supplierForm.email.trim() ||
                    !normalizedPhone ||
                    !supplierForm.city.trim() ||
                    !supplierForm.payment_terms.trim();

                  if (hasMissingRequiredSupplierField) {
                    setSupplierError(
                      "Supplier name, contact person, email, phone, city, and payment terms are required.",
                    );
                    return;
                  }

                  if (normalizedPhone && !/^\d{11}$/.test(normalizedPhone)) {
                    setSupplierError("Phone number must be exactly 11 digits.");
                    return;
                  }

                  setIsSavingSupplier(true);
                  setSupplierError("");

                  try {
                    const response = await fetch("/api/inventory/suppliers", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        supplier_name: supplierForm.supplier_name.trim(),
                        contact_person:
                          supplierForm.contact_person.trim() || null,
                        email: supplierForm.email.trim() || null,
                        phone: normalizedPhone || null,
                        city: supplierForm.city.trim() || null,
                        payment_terms:
                          supplierForm.payment_terms.trim() || null,
                        notes: supplierForm.notes.trim() || null,
                      }),
                    });

                    const payload = await response.json();
                    if (!response.ok || !payload.success) {
                      setSupplierError(
                        payload.error || "Failed to add supplier.",
                      );
                      toast.error(payload.error || "Failed to add supplier.");
                      setIsSavingSupplier(false);
                      return;
                    }

                    const createdSupplier = payload.data as Supplier;

                    setSuppliers((prev) => [createdSupplier, ...prev]);
                    setIsCreateSupplierOpen(false);
                    setSupplierSubmitAttempted(false);
                    setSupplierForm({
                      supplier_name: "",
                      contact_person: "",
                      email: "",
                      phone: "",
                      city: "",
                      payment_terms: "",
                      notes: "",
                    });
                    toast.success(
                      payload.message || "Supplier added successfully.",
                    );
                    void loadInventoryData({ forceRefresh: true });
                  } catch {
                    setSupplierError(
                      "Failed to reach server. Please try again.",
                    );
                    toast.error("Failed to reach server. Please try again.");
                  } finally {
                    setIsSavingSupplier(false);
                  }
                }}
                className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSavingSupplier ? "Saving..." : "Save Supplier"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function InventoryDashboardError({
  error,
  onRetry,
}: {
  error: string;
  onRetry: () => void;
}) {
  return (
    <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-rose-900">
      <p className="text-sm font-semibold">Failed to load inventory.</p>
      <p className="mt-1 text-sm">{error}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 rounded-md bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-700"
      >
        Retry
      </button>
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
