"use client";

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  invalidateReceptionistBillingCache,
  optimisticallyUpsertReceptionistBill,
} from "@/app/receptionist/billing/_components/BillingPageClient";

type POSItem = {
  item_id: string;
  display_id: string;
  item_name: string;
  sku: string | null;
  image_url?: string | null;
  reorder_level?: number | null;
  unit_cost: number | null;
  unit_of_measure: string | null;
};

type POSStockRow = {
  stock_id: string;
  item_id: string;
  location_id: string;
  quantity_on_hand: number;
  quantity_reserved: number;
  quantity_available: number;
  item?: { item_name: string; display_id: string } | null;
  location?: { location_name: string; display_id: string } | null;
};

type CartLine = {
  item_id: string;
  display_id: string;
  item_name: string;
  image_url?: string | null;
  unit_cost: number;
  quantity: number;
};

type POSPatient = {
  patient_id?: string | null;
  id?: string | null;
  display_id?: string | null;
  patient_name?: string | null;
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
};

const toTitleCase = (value?: string | null) =>
  String(value || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");

export default function POSClient({
  role,
  items,
  stockRows,
  patients,
  billingCacheKey,
  initialAppointmentId,
  initialPatientId,
  initialCustomerMode,
}: {
  role: string;
  items: POSItem[];
  stockRows: POSStockRow[];
  patients: POSPatient[];
  billingCacheKey?: string;
  initialAppointmentId?: string;
  initialPatientId?: string;
  initialCustomerMode?: string;
}) {
  const [locationId, setLocationId] = useState<string>(
    stockRows[0]?.location_id || "",
  );
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "normal">(
    "all",
  );
  const [sortBy, setSortBy] = useState<
    "name_asc" | "name_desc" | "price_asc" | "price_desc" | "stock_desc"
  >("name_asc");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [customerMode, setCustomerMode] = useState<"registered" | "walkin">(
    initialCustomerMode === "walkin" ? "walkin" : "registered",
  );
  const [selectedPatientId, setSelectedPatientId] = useState(
    initialPatientId || "",
  );
  const [linkedAppointmentId, setLinkedAppointmentId] = useState(
    initialAppointmentId || "",
  );
  const [walkinName, setWalkinName] = useState("");
  const [walkinPhone, setWalkinPhone] = useState("");
  const [discountPercent, setDiscountPercent] = useState(0);
  const [taxPercent, setTaxPercent] = useState(0);
  const [checkoutNote, setCheckoutNote] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [currentDateTime, setCurrentDateTime] = useState("");
  const [dropdownPatients, setDropdownPatients] =
    useState<POSPatient[]>(patients);
  const [isLoadingPatients, setIsLoadingPatients] = useState(false);
  const [isDoctorSidebarMinimized, setIsDoctorSidebarMinimized] =
    useState(false);
  const [localStockRows, setLocalStockRows] =
    useState<POSStockRow[]>(stockRows);
  const [needsStockRefresh, setNeedsStockRefresh] = useState(false);

  const locations = useMemo(() => {
    const seen = new Map<string, string>();
    for (const row of localStockRows) {
      if (!seen.has(row.location_id)) {
        seen.set(
          row.location_id,
          row.location?.location_name || row.location_id,
        );
      }
    }
    return Array.from(seen.entries()).map(([id, name]) => ({ id, name }));
  }, [localStockRows]);

  const stockByItemAtLocation = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of localStockRows) {
      if (row.location_id !== locationId) continue;
      map.set(row.item_id, row.quantity_available || 0);
    }
    return map;
  }, [localStockRows, locationId]);

  useEffect(() => {
    setDropdownPatients(patients);
  }, [patients]);

  useEffect(() => {
    let isActive = true;

    const fetchPatients = async () => {
      setIsLoadingPatients(true);

      try {
        const response = await fetch("/api/patients", { cache: "no-store" });
        const payload = (await response.json()) as {
          success?: boolean;
          data?: POSPatient[];
        };

        if (
          isActive &&
          response.ok &&
          payload.success &&
          Array.isArray(payload.data)
        ) {
          setDropdownPatients(payload.data);
        }
      } catch {
        // Keep server-provided patient list when API refresh fails.
      } finally {
        if (isActive) {
          setIsLoadingPatients(false);
        }
      }
    };

    fetchPatients();

    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    const formatNow = () => new Date().toLocaleString();

    setCurrentDateTime(formatNow());
    const timer = setInterval(() => {
      setCurrentDateTime(formatNow());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const body = document.body;
    const syncSidebarState = () => {
      setIsDoctorSidebarMinimized(
        body.classList.contains("doctor-sidebar-minimized"),
      );
    };

    syncSidebarState();

    const observer = new MutationObserver(syncSidebarState);
    observer.observe(body, { attributes: true, attributeFilter: ["class"] });

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setLocalStockRows(stockRows);
  }, [stockRows]);

  useEffect(() => {
    if (!needsStockRefresh) return;

    const refreshStock = async () => {
      try {
        const response = await fetch("/api/inventory/stock", {
          cache: "no-store",
        });
        const payload = (await response.json()) as {
          success?: boolean;
          data?: POSStockRow[];
        };

        if (response.ok && payload.success && Array.isArray(payload.data)) {
          setLocalStockRows(payload.data);
        }
      } catch (err) {
        console.error("Failed to refresh stock:", err);
      } finally {
        setNeedsStockRefresh(false);
      }
    };

    refreshStock();
  }, [needsStockRefresh]);

  const patientOptions = useMemo(() => {
    return dropdownPatients
      .map((patient) => {
        const value = patient.patient_id || patient.id || "";
        if (!value) return null;

        const fullName = patient.patient_name
          ? toTitleCase(patient.patient_name)
          : [patient.first_name, patient.middle_name, patient.last_name]
              .filter(Boolean)
              .map((part) => toTitleCase(part))
              .join(" ")
              .trim();

        const labelName = fullName || "Unknown Patient";
        const label = patient.display_id
          ? `${labelName} (${patient.display_id})`
          : labelName;

        return { value, label };
      })
      .filter((option): option is { value: string; label: string } =>
        Boolean(option),
      );
  }, [dropdownPatients]);

  const visibleItems = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    const filtered = items.filter((item) => {
      const inStock = (stockByItemAtLocation.get(item.item_id) || 0) > 0;
      if (!inStock) return false;

      const available = stockByItemAtLocation.get(item.item_id) || 0;
      const isLow = available <= (item.reorder_level || 10);

      if (stockFilter === "low" && !isLow) return false;
      if (stockFilter === "normal" && isLow) return false;

      if (!keyword) return true;

      return (
        item.item_name.toLowerCase().includes(keyword) ||
        item.display_id.toLowerCase().includes(keyword) ||
        (item.sku || "").toLowerCase().includes(keyword)
      );
    });

    filtered.sort((a, b) => {
      if (sortBy === "name_asc") return a.item_name.localeCompare(b.item_name);
      if (sortBy === "name_desc") return b.item_name.localeCompare(a.item_name);
      if (sortBy === "price_asc")
        return (a.unit_cost || 0) - (b.unit_cost || 0);
      if (sortBy === "price_desc")
        return (b.unit_cost || 0) - (a.unit_cost || 0);

      const aStock = stockByItemAtLocation.get(a.item_id) || 0;
      const bStock = stockByItemAtLocation.get(b.item_id) || 0;
      return bStock - aStock;
    });

    return filtered;
  }, [items, search, sortBy, stockByItemAtLocation, stockFilter]);

  const subtotal = cart.reduce(
    (sum, line) => sum + line.quantity * line.unit_cost,
    0,
  );

  const discountAmount = (subtotal * discountPercent) / 100;
  const taxableAmount = subtotal - discountAmount;
  const taxAmount = (taxableAmount * taxPercent) / 100;
  const totalAmount = taxableAmount + taxAmount;

  const addToCart = (item: POSItem) => {
    setSuccess("");
    setError("");

    const available = stockByItemAtLocation.get(item.item_id) || 0;
    const existing = cart.find((line) => line.item_id === item.item_id);
    const nextQty = (existing?.quantity || 0) + 1;

    if (nextQty > available) {
      setError("Cannot add more than available stock for this location.");
      return;
    }

    setCart((prev) => {
      const found = prev.find((line) => line.item_id === item.item_id);
      if (!found) {
        return [
          ...prev,
          {
            item_id: item.item_id,
            display_id: item.display_id,
            item_name: item.item_name,
            image_url: item.image_url || null,
            unit_cost: item.unit_cost || 0,
            quantity: 1,
          },
        ];
      }

      return prev.map((line) =>
        line.item_id === item.item_id
          ? { ...line, quantity: line.quantity + 1 }
          : line,
      );
    });
  };

  const updateLineQty = (itemId: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((line) => line.item_id !== itemId));
      return;
    }

    const available = stockByItemAtLocation.get(itemId) || 0;
    if (quantity > available) {
      setError("Quantity exceeds available stock.");
      return;
    }

    setError("");
    setCart((prev) =>
      prev.map((line) =>
        line.item_id === itemId ? { ...line, quantity } : line,
      ),
    );
  };

  const removeFromCart = (itemId: string) => {
    setCart((prev) => prev.filter((line) => line.item_id !== itemId));
    setError("");
    setSuccess("");
  };

  const clearCart = () => {
    setCart([]);
    setError("");
    setSuccess("");
  };

  const checkout = async () => {
    if (!locationId) {
      toast.error("Please select a stock location.");
      return;
    }
    if (cart.length === 0) {
      toast.error("Cart is empty.");
      return;
    }
    if (customerMode === "registered" && !selectedPatientId) {
      toast.error("Please select a registered patient.");
      return;
    }
    if (
      customerMode === "walkin" &&
      !walkinName.trim() &&
      !walkinPhone.trim()
    ) {
      toast.error("Please enter walk-in name or phone number.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    setSuccess("");

    // Show loading toast
    const loadingToastId = toast.loading("Processing checkout...");

    try {
      for (const line of cart) {
        const walkinInfo =
          walkinName.trim() || walkinPhone.trim()
            ? `Walk-in${walkinName.trim() ? ` (${walkinName.trim()}${walkinPhone.trim() ? ", " + walkinPhone.trim() : ""})` : ""}`
            : "";
        const baseNote =
          checkoutNote.trim() ||
          `POS sale by ${role} (${line.item_name} x${line.quantity})`;
        const finalNote = walkinInfo ? `${baseNote} - ${walkinInfo}` : baseNote;

        const response = await fetch("/api/inventory/transactions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            item_id: line.item_id,
            location_id: locationId,
            transaction_type: "usage",
            quantity_change: -line.quantity,
            reference_type: "pos_sale",
            customer_type: customerMode,
            patient_id:
              customerMode === "registered" ? selectedPatientId : null,
            walkin_name:
              customerMode === "walkin" ? walkinName.trim() || null : null,
            walkin_phone:
              customerMode === "walkin" ? walkinPhone.trim() || null : null,
            notes: finalNote,
          }),
        });

        const payload = await response.json();
        if (!response.ok || !payload.success) {
          throw new Error(payload.error || "Failed to process sale.");
        }
      }

      const invoiceResponse = await fetch("/api/billing/pos-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lines: cart.map((line) => ({
            item_id: line.item_id,
            item_name: line.item_name,
            quantity: line.quantity,
            unit_cost: line.unit_cost,
          })),
          customer_type: customerMode,
          patient_id: customerMode === "registered" ? selectedPatientId : null,
          walkin_name:
            customerMode === "walkin" ? walkinName.trim() || null : null,
          walkin_phone:
            customerMode === "walkin" ? walkinPhone.trim() || null : null,
          appointment_id: linkedAppointmentId || null,
          subtotal,
          discount_percent: discountPercent,
          tax_percent: taxPercent,
          notes: checkoutNote.trim() || null,
        }),
      });

      const invoicePayload = (await invoiceResponse.json()) as {
        success?: boolean;
        error?: string;
        data?: {
          bill_id?: string | null;
          display_id?: string | null;
          total_amount?: number | null;
        };
      };

      if (!invoiceResponse.ok || !invoicePayload.success) {
        throw new Error(
          invoicePayload.error ||
            "Checkout finished but invoice creation failed.",
        );
      }

      const createdInvoiceDisplayId =
        String(invoicePayload.data?.display_id || "").trim() || null;

      if (billingCacheKey) {
        optimisticallyUpsertReceptionistBill(billingCacheKey, {
          bill_id: String(invoicePayload.data?.bill_id || "").trim() || null,
          display_id: createdInvoiceDisplayId,
          total_amount:
            typeof invoicePayload.data?.total_amount === "number"
              ? invoicePayload.data.total_amount
              : subtotal,
          amount_paid: 0,
          payment_status: "unpaid",
          issued_at: new Date().toISOString(),
          appointment_id: linkedAppointmentId || null,
          patient_id: customerMode === "registered" ? selectedPatientId : null,
          customer_type: customerMode,
          walkin_name:
            customerMode === "walkin" ? walkinName.trim() || null : null,
          walkin_phone:
            customerMode === "walkin" ? walkinPhone.trim() || null : null,
        });
        invalidateReceptionistBillingCache(billingCacheKey);
      }

      // Replace loading toast with success toast
      toast.success(
        createdInvoiceDisplayId
          ? `Product checked out successfully. Invoice: ${createdInvoiceDisplayId}`
          : "Product checked out successfully!",
        {
          id: loadingToastId,
        },
      );

      setCart([]);
      setCheckoutNote("");
      setWalkinName("");
      setWalkinPhone("");
      setSelectedPatientId("");
      setLinkedAppointmentId("");
      setNeedsStockRefresh(true);
    } catch (err) {
      // Replace loading toast with error toast
      toast.error(
        err instanceof Error ? err.message : "Failed to complete sale.",
        {
          id: loadingToastId,
        },
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex h-screen flex-col bg-slate-50">
      {/* Header */}
      <div className="border-b border-slate-200 bg-white px-6 py-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Point of Sale</h1>
          </div>
          <div className="text-sm text-slate-600">{currentDateTime}</div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden gap-4 p-4">
        {/* Left Section - Products */}
        <div className="flex-1 flex flex-col gap-3 overflow-hidden">
          {/* Filters and Search */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(10rem,0.8fr)_minmax(0,1fr)_minmax(0,1.2fr)]">
              <select
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                className="w-full min-w-0 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-black"
              >
                {locations.map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.name}
                  </option>
                ))}
              </select>

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search services & products..."
                className="w-full min-w-0 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-black"
              />

              <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
                <select
                  value={stockFilter}
                  onChange={(e) =>
                    setStockFilter(e.target.value as "all" | "low" | "normal")
                  }
                  className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-black"
                >
                  <option value="all">All Stock</option>
                  <option value="low">Low Stock</option>
                  <option value="normal">Normal Stock</option>
                </select>

                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(
                      e.target.value as
                        | "name_asc"
                        | "name_desc"
                        | "price_asc"
                        | "price_desc"
                        | "stock_desc",
                    )
                  }
                  className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-black"
                >
                  <option value="name_asc">Sort: Name A-Z</option>
                  <option value="name_desc">Sort: Name Z-A</option>
                  <option value="price_asc">Sort: Price Low-High</option>
                  <option value="price_desc">Sort: Price High-Low</option>
                  <option value="stock_desc">Sort: Most Stock</option>
                </select>
              </div>
            </div>
          </div>

          {/* Products Grid */}
          <div className="flex-1 overflow-y-auto rounded-lg border border-slate-200 bg-white p-4">
            {visibleItems.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-600">
                No sellable items found for this location.
              </p>
            ) : (
              <div
                className={`grid grid-cols-2 gap-4 sm:grid-cols-3 ${
                  isDoctorSidebarMinimized ? "lg:grid-cols-4" : ""
                }`}
              >
                {visibleItems.map((item) => {
                  const available =
                    stockByItemAtLocation.get(item.item_id) || 0;
                  const isLow = available <= (item.reorder_level || 10);

                  return (
                    <div
                      key={item.item_id}
                      onClick={() => addToCart(item)}
                      className="rounded-lg border border-slate-200 p-3 transition-colors hover:border-slate-400 hover:shadow-sm cursor-pointer"
                    >
                      <div className="mb-3 flex h-20 w-full items-center justify-center rounded-md bg-slate-100">
                        <ItemImage
                          src={item.image_url || null}
                          alt={item.item_name}
                          label={item.item_name}
                          size="lg"
                        />
                      </div>

                      <div className="mb-3">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {item.item_name}
                        </p>
                        {item.sku && (
                          <p className="truncate text-xs text-slate-500">
                            SKU: {item.sku}
                          </p>
                        )}
                      </div>

                      <div className="mb-3 flex items-center justify-between text-sm">
                        <p className="font-semibold text-slate-800">
                          ₱{(item.unit_cost || 0).toFixed(2)}
                        </p>
                        <span
                          className={`text-xs font-medium px-1.5 py-0.5 rounded ${
                            isLow
                              ? "bg-slate-100 text-slate-900"
                              : "bg-green-50 text-green-700"
                          }`}
                        >
                          {available} left
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          addToCart(item);
                        }}
                        className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        + Add
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Section - Customer & Order */}
        <div className="h-full w-96 min-h-0 max-w-full flex flex-col gap-3 overflow-y-auto pr-1">
          {/* Customer Selection */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3">
              Customer
            </h3>

            <div className="flex items-center gap-3 mb-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="customerMode"
                  value="registered"
                  checked={customerMode === "registered"}
                  onChange={() => setCustomerMode("registered")}
                  className="h-4 w-4 cursor-pointer"
                />
                <span className="text-xs font-medium text-slate-700">
                  Registered
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="customerMode"
                  value="walkin"
                  checked={customerMode === "walkin"}
                  onChange={() => setCustomerMode("walkin")}
                  className="h-4 w-4 cursor-pointer"
                />
                <span className="text-xs font-medium text-slate-700">
                  Walk-in
                </span>
              </label>
            </div>

            {customerMode === "registered" ? (
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">
                  Patient
                </label>
                <select
                  value={selectedPatientId}
                  onChange={(e) => setSelectedPatientId(e.target.value)}
                  disabled={isLoadingPatients}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-black"
                >
                  <option value="">
                    {isLoadingPatients
                      ? "Loading patients..."
                      : "Select patient"}
                  </option>
                  {patientOptions.map((patient) => (
                    <option key={patient.value} value={patient.value}>
                      {patient.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="space-y-2">
                <div>
                  <input
                    type="text"
                    value={walkinName}
                    onChange={(e) => setWalkinName(e.target.value)}
                    placeholder="Name (optional)"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-black"
                  />
                </div>
                <div>
                  <input
                    type="tel"
                    value={walkinPhone}
                    onChange={(e) => setWalkinPhone(e.target.value)}
                    placeholder="Phone (optional)"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-black"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Order Cart */}
          <div className="rounded-lg border border-slate-200 bg-white p-4 flex h-112 shrink-0 flex-col overflow-hidden">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Order
              </h3>
              <button
                type="button"
                onClick={clearCart}
                disabled={cart.length === 0}
                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Clear
              </button>
            </div>

            <div className="flex-1 min-h-0 rounded-lg bg-slate-50 overflow-hidden">
              {cart.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-lg bg-slate-300">
                    <svg
                      className="h-6 w-6 text-slate-500"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2 9m10 0l2-9m-12 9h14"
                      />
                    </svg>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">
                    Cart is empty
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Click an item to add it
                  </p>
                </div>
              ) : (
                <div className="h-full w-full overflow-y-auto p-2.5">
                  <div className="grid grid-cols-2 content-start gap-3">
                    {cart.map((line) => (
                      <div
                        key={line.item_id}
                        className="rounded-md border border-slate-200 bg-white p-2.5"
                      >
                        <div className="mb-2 flex items-start justify-between gap-2">
                          <ItemImage
                            src={line.image_url || null}
                            alt={line.item_name}
                            label={line.item_name}
                            size="sm"
                          />
                          <button
                            type="button"
                            onClick={() => removeFromCart(line.item_id)}
                            className="h-5 w-5 rounded-full border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-red-50 hover:border-red-300"
                            title="Remove"
                          >
                            ×
                          </button>
                        </div>

                        <p className="truncate text-[11px] font-semibold text-slate-900">
                          {line.item_name}
                        </p>
                        <p className="mb-2 text-[11px] text-slate-600">
                          ₱{(line.quantity * line.unit_cost).toFixed(2)}
                        </p>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              updateLineQty(line.item_id, line.quantity - 1)
                            }
                            className="h-6 w-6 rounded border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            title="Decrease"
                          >
                            -
                          </button>
                          <input
                            type="number"
                            min={1}
                            value={line.quantity}
                            onChange={(e) =>
                              updateLineQty(
                                line.item_id,
                                Number(e.target.value || "0"),
                              )
                            }
                            className="w-full rounded border border-slate-300 px-1 py-0.5 text-xs text-slate-800 text-center"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateLineQty(line.item_id, line.quantity + 1)
                            }
                            className="h-6 w-6 rounded border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            title="Increase"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Discount & Tax */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500 block mb-2">
                Discount %
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={discountPercent}
                onChange={(e) =>
                  setDiscountPercent(Math.max(0, Number(e.target.value || 0)))
                }
                className="w-full rounded-md border border-slate-300 px-2 py-1 text-center text-sm font-semibold text-slate-800 outline-none focus:border-black"
              />
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500 block mb-2">
                Tax %
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={taxPercent}
                onChange={(e) =>
                  setTaxPercent(Math.max(0, Number(e.target.value || 0)))
                }
                className="w-full rounded-md border border-slate-300 px-2 py-1 text-center text-sm font-semibold text-slate-800 outline-none focus:border-black"
              />
            </div>
          </div>

          {/* Totals & Checkout */}
          <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Subtotal</span>
                <span className="font-semibold text-slate-900">
                  ₱{subtotal.toFixed(2)}
                </span>
              </div>

              {discountPercent > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">
                    Discount ({discountPercent}%)
                  </span>
                  <span className="font-medium text-red-600">
                    -₱{discountAmount.toFixed(2)}
                  </span>
                </div>
              )}

              {taxPercent > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Tax ({taxPercent}%)</span>
                  <span className="font-medium text-slate-900">
                    +₱{taxAmount.toFixed(2)}
                  </span>
                </div>
              )}
            </div>

            <div className="border-t border-slate-200 pt-3">
              <div className="flex items-center justify-between mb-3">
                <span className="font-semibold text-slate-900">TOTAL</span>
                <span className="text-2xl font-bold text-blue-600">
                  ₱{totalAmount.toFixed(2)}
                </span>
              </div>

              <textarea
                rows={2}
                value={checkoutNote}
                onChange={(e) => setCheckoutNote(e.target.value)}
                placeholder="Notes"
                className="mb-2 w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-800 outline-none focus:border-black"
              />

              {error && (
                <p className="text-xs font-medium text-red-700 mb-2">{error}</p>
              )}
              {success && (
                <p className="text-xs font-medium text-green-700 mb-2">
                  {success}
                </p>
              )}

              <button
                type="button"
                onClick={checkout}
                disabled={isSubmitting || cart.length === 0}
                className="w-full rounded-md bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? "Processing..." : "Checkout"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ItemImage({
  src,
  alt,
  label,
  size = "md",
}: {
  src: string | null;
  alt: string;
  label: string;
  size?: "sm" | "md" | "lg";
}) {
  const [failed, setFailed] = useState(false);
  const classes =
    size === "sm" ? "h-10 w-10" : size === "lg" ? "h-16 w-16" : "h-11 w-11";

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        onError={() => setFailed(true)}
        className={`${classes} rounded-md border border-slate-200 bg-slate-100 object-cover`}
      />
    );
  }

  return (
    <div
      className={`${classes} flex items-center justify-center rounded-md border border-slate-300 bg-slate-100 text-xs font-semibold text-slate-800`}
      aria-label={alt}
      title={alt}
    >
      {(label || "I").trim().charAt(0).toUpperCase()}
    </div>
  );
}
