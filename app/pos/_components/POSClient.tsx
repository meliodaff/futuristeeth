"use client";

import { useMemo, useState } from "react";

type POSItem = {
  item_id: string;
  display_id: string;
  item_name: string;
  sku: string | null;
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
  unit_cost: number;
  quantity: number;
};

export default function POSClient({
  role,
  items,
  stockRows,
}: {
  role: string;
  items: POSItem[];
  stockRows: POSStockRow[];
}) {
  const [locationId, setLocationId] = useState<string>(
    stockRows[0]?.location_id || "",
  );
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkoutNote, setCheckoutNote] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const locations = useMemo(() => {
    const seen = new Map<string, string>();
    for (const row of stockRows) {
      if (!seen.has(row.location_id)) {
        seen.set(
          row.location_id,
          row.location?.location_name || row.location_id,
        );
      }
    }
    return Array.from(seen.entries()).map(([id, name]) => ({ id, name }));
  }, [stockRows]);

  const stockByItemAtLocation = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of stockRows) {
      if (row.location_id !== locationId) continue;
      map.set(row.item_id, row.quantity_available || 0);
    }
    return map;
  }, [stockRows, locationId]);

  const visibleItems = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return items.filter((item) => {
      const inStock = (stockByItemAtLocation.get(item.item_id) || 0) > 0;
      if (!inStock) return false;

      if (!keyword) return true;

      return (
        item.item_name.toLowerCase().includes(keyword) ||
        item.display_id.toLowerCase().includes(keyword) ||
        (item.sku || "").toLowerCase().includes(keyword)
      );
    });
  }, [items, search, stockByItemAtLocation]);

  const subtotal = cart.reduce(
    (sum, line) => sum + line.quantity * line.unit_cost,
    0,
  );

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

  const checkout = async () => {
    if (!locationId) {
      setError("Please select a stock location.");
      return;
    }
    if (cart.length === 0) {
      setError("Cart is empty.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    setSuccess("");

    try {
      for (const line of cart) {
        const response = await fetch("/api/inventory/transactions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            item_id: line.item_id,
            location_id: locationId,
            transaction_type: "usage",
            quantity_change: -line.quantity,
            reference_type: "pos_sale",
            notes:
              checkoutNote.trim() ||
              `POS sale by ${role} (${line.display_id} x${line.quantity})`,
          }),
        });

        const payload = await response.json();
        if (!response.ok || !payload.success) {
          throw new Error(payload.error || "Failed to process sale.");
        }
      }

      setSuccess("Sale completed and inventory deducted successfully.");
      setCart([]);
      setCheckoutNote("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to complete sale.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl md:text-4xl">
          POS
        </h1>
        <p className="mt-1 text-sm text-slate-600 sm:text-base">
          Process over-the-counter sales and auto-deduct inventory.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <select
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500"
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
                placeholder="Search item, display ID, or SKU"
                className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full min-w-180">
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Item
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      ID
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Price
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Available
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleItems.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-sm text-slate-600"
                      >
                        No sellable items found for this location.
                      </td>
                    </tr>
                  ) : (
                    visibleItems.map((item) => (
                      <tr
                        key={item.item_id}
                        className="border-b border-slate-100 last:border-b-0"
                      >
                        <td className="px-4 py-3 text-sm text-slate-800">
                          {item.item_name}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-700">
                          {item.display_id}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-700">
                          {`PHP ${(item.unit_cost || 0).toFixed(2)}`}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-700">
                          {stockByItemAtLocation.get(item.item_id) || 0}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <button
                            type="button"
                            onClick={() => addToCart(item)}
                            className="rounded-md border border-emerald-300 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                          >
                            Add
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="text-lg font-semibold text-slate-900">Cart</h2>

            <div className="mt-3 space-y-2">
              {cart.length === 0 ? (
                <p className="text-sm text-slate-600">No items yet.</p>
              ) : (
                cart.map((line) => (
                  <div
                    key={line.item_id}
                    className="rounded-md border border-slate-200 p-2"
                  >
                    <p className="text-sm font-medium text-slate-900">
                      {line.item_name}
                    </p>
                    <p className="text-xs text-slate-600">{line.display_id}</p>
                    <div className="mt-2 flex items-center justify-between gap-2">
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
                        className="w-20 rounded border border-slate-300 px-2 py-1 text-sm text-slate-800"
                      />
                      <p className="text-sm font-medium text-slate-800">
                        {`PHP ${(line.quantity * line.unit_cost).toFixed(2)}`}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="mt-3 border-t border-slate-200 pt-3">
              <p className="flex items-center justify-between text-sm text-slate-700">
                <span>Subtotal</span>
                <span className="font-semibold text-slate-900">{`PHP ${subtotal.toFixed(2)}`}</span>
              </p>
            </div>

            <div className="mt-3">
              <textarea
                rows={3}
                value={checkoutNote}
                onChange={(e) => setCheckoutNote(e.target.value)}
                placeholder="Optional sale note"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500"
              />
            </div>

            {error && (
              <p className="mt-3 text-sm font-medium text-red-700">{error}</p>
            )}
            {success && (
              <p className="mt-3 text-sm font-medium text-emerald-700">
                {success}
              </p>
            )}

            <button
              type="button"
              onClick={checkout}
              disabled={isSubmitting || cart.length === 0}
              className="mt-3 w-full rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Processing..." : "Checkout"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
