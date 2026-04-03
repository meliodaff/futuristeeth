import { createServerSupabaseClient } from "@/lib/supabase/server";
import InventoryDashboardClient from "@/app/doctor/inventory/_components/InventoryDashboardClient";
import {
  InventoryCategory,
  InventoryLocation,
  InventoryItem,
  PurchaseOrder,
  StockItem,
  Supplier,
  Tab,
} from "@/app/doctor/inventory/_components/types";

const INVENTORY_CACHE_TTL_SECONDS = 60;
export const revalidate = INVENTORY_CACHE_TTL_SECONDS;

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

  const [itemsResult, stockResult, suppliersResult, categoriesResult, purchaseOrdersResult, locationsResult] =
    await Promise.all([
      supabase
        .from("inventory_items")
        .select(
          `
      *,
      category:inventory_categories(*),
      supplier:inventory_suppliers(*)
    `,
        )
        .eq("is_active", true)
        .order("created_at", { ascending: false }),
      supabase
        .from("inventory_stock")
        .select(
          `
      *,
      item:inventory_items(*),
      location:inventory_locations(*)
    `,
        )
        .order("updated_at", { ascending: false }),
      supabase
        .from("inventory_suppliers")
        .select("*")
        .eq("is_active", true)
        .order("supplier_name"),
      supabase
        .from("inventory_categories")
        .select("category_id, display_id, category_name")
        .eq("is_active", true)
        .order("category_name", { ascending: true }),
      supabase
        .from("inventory_purchase_orders")
        .select(
          `
      *,
      supplier:inventory_suppliers(*),
      items:inventory_purchase_order_items(*, item:inventory_items(item_id, item_name, display_id))
    `,
        )
        .order("order_date", { ascending: false }),
      supabase
        .from("inventory_locations")
        .select("location_id, display_id, location_name")
        .eq("is_active", true)
        .order("location_name", { ascending: true }),
    ]);

  const itemsData = itemsResult.data;
  const stockData = stockResult.data;
  const suppliersData = suppliersResult.data;
  const categoriesData = categoriesResult.data;
  const purchaseOrdersData = purchaseOrdersResult.data;
  const locationsData = locationsResult.data;

  const items = (itemsData ?? []) as InventoryItem[];
  const stock = (stockData ?? []) as StockItem[];
  const suppliers = (suppliersData ?? []) as Supplier[];
  const categories = (categoriesData ?? []) as InventoryCategory[];
  const purchaseOrders = (purchaseOrdersData ?? []) as PurchaseOrder[];
  const locations = (locationsData ?? []) as InventoryLocation[];

  return (
    <InventoryDashboardClient
      initialTab={initialTab}
      items={items}
      stock={stock}
      suppliers={suppliers}
      categories={categories}
      purchaseOrders={purchaseOrders}
      locations={locations}
    />
  );
}
