import { createServerSupabaseClient } from "@/lib/supabase/server";
import InventoryDashboardClient from "@/app/doctor/inventory/_components/InventoryDashboardClient";
import {
  InventoryItem,
  PurchaseOrder,
  StockItem,
  Supplier,
  Tab,
} from "@/app/doctor/inventory/_components/types";

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab = "items" } = await searchParams;
  const initialTab = (
    ["items", "stock", "suppliers", "orders"].includes(tab) ? tab : "items"
  ) as Tab;

  const supabase = await createServerSupabaseClient();

  // Fetch inventory items
  const { data: itemsData } = await supabase
    .from("inventory_items")
    .select(
      `
      *,
      category:inventory_categories(*),
      supplier:inventory_suppliers(*)
    `,
    )
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  // Fetch stock levels
  const { data: stockData } = await supabase
    .from("inventory_stock")
    .select(
      `
      *,
      item:inventory_items(*),
      location:inventory_locations(*)
    `,
    )
    .order("updated_at", { ascending: false });

  // Fetch suppliers
  const { data: suppliersData } = await supabase
    .from("inventory_suppliers")
    .select("*")
    .eq("is_active", true)
    .order("supplier_name");

  // Fetch purchase orders
  const { data: purchaseOrdersData } = await supabase
    .from("inventory_purchase_orders")
    .select(
      `
      *,
      supplier:inventory_suppliers(*),
      items:inventory_purchase_order_items(*)
    `,
    )
    .order("order_date", { ascending: false });

  const items = (itemsData ?? []) as InventoryItem[];
  const stock = (stockData ?? []) as StockItem[];
  const suppliers = (suppliersData ?? []) as Supplier[];
  const purchaseOrders = (purchaseOrdersData ?? []) as PurchaseOrder[];

  return (
    <InventoryDashboardClient
      initialTab={initialTab}
      items={items}
      stock={stock}
      suppliers={suppliers}
      purchaseOrders={purchaseOrders}
    />
  );
}
