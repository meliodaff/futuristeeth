export type Tab = "items" | "stock" | "suppliers" | "orders";

export type InventoryItem = {
  item_id: string;
  display_id: string;
  item_name: string;
  sku: string | null;
  unit_cost: number | null;
  reorder_level: number | null;
  unit_of_measure: string | null;
  category?: { category_name: string } | null;
};

export type StockItem = {
  stock_id: string;
  item_id: string;
  location_id: string;
  quantity_on_hand: number;
  quantity_reserved: number;
  quantity_available: number;
  item?: { item_name: string; display_id: string } | null;
  location?: { location_name: string; display_id: string } | null;
};

export type Supplier = {
  supplier_id: string;
  display_id: string;
  supplier_name: string;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  payment_terms: string | null;
};

export type PurchaseOrder = {
  order_id: string;
  display_id: string;
  status: string;
  order_date: string;
  expected_delivery_date: string | null;
  actual_delivery_date: string | null;
  total_amount: number | null;
  supplier?: { supplier_name: string; display_id: string } | null;
  items?: Array<{ quantity_ordered: number; quantity_received: number }>;
};
