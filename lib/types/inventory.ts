/**
 * Inventory Management Types
 */

export interface InventoryCategory {
  category_id: string;
  display_id: string;
  category_name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface InventorySupplier {
  supplier_id: string;
  display_id: string;
  supplier_name: string;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  state_province: string | null;
  postal_code: string | null;
  country: string | null;
  payment_terms: string | null;
  tax_id: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface InventoryItem {
  item_id: string;
  display_id: string;
  item_name: string;
  category_id: string;
  sku: string | null;
  description: string | null;
  unit_of_measure: string | null;
  reorder_level: number | null;
  reorder_quantity: number | null;
  unit_cost: number | null;
  preferred_supplier_id: string | null;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
  category?: InventoryCategory;
  supplier?: InventorySupplier;
}

export interface InventoryLocation {
  location_id: string;
  display_id: string;
  location_name: string;
  location_type: string | null;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface InventoryStock {
  stock_id: string;
  item_id: string;
  location_id: string;
  quantity_on_hand: number;
  quantity_reserved: number;
  quantity_available: number;
  last_counted_at: string | null;
  last_updated_by: string | null;
  updated_at: string;
  item?: InventoryItem;
  location?: InventoryLocation;
}

export interface InventoryTransaction {
  transaction_id: string;
  display_id: string;
  item_id: string;
  location_id: string;
  transaction_type: "purchase" | "usage" | "adjustment" | "transfer" | "count";
  quantity_change: number;
  quantity_before: number | null;
  quantity_after: number | null;
  reference_type: string | null;
  reference_id: string | null;
  notes: string | null;
  created_by: string;
  created_at: string;
}

export interface InventoryPurchaseOrder {
  order_id: string;
  display_id: string;
  supplier_id: string;
  order_date: string;
  expected_delivery_date: string | null;
  actual_delivery_date: string | null;
  status: "pending" | "ordered" | "received" | "cancelled";
  total_amount: number | null;
  notes: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  supplier?: InventorySupplier;
  items?: InventoryPurchaseOrderItem[];
}

export interface InventoryPurchaseOrderItem {
  order_item_id: string;
  order_id: string;
  item_id: string;
  quantity_ordered: number;
  quantity_received: number;
  unit_price: number;
  line_total: number;
  notes: string | null;
}

/**
 * API Request/Response Types
 */

export interface CreateInventoryItemRequest {
  item_name: string;
  category_id: string;
  sku?: string;
  description?: string;
  unit_of_measure?: string;
  reorder_level?: number;
  reorder_quantity?: number;
  unit_cost?: number;
  preferred_supplier_id?: string;
  notes?: string;
}

export interface UpdateInventoryStockRequest {
  quantity_on_hand?: number;
  quantity_reserved?: number;
  last_counted_at?: string;
}

export interface CreateInventoryTransactionRequest {
  item_id: string;
  location_id: string;
  transaction_type: "purchase" | "usage" | "adjustment" | "transfer" | "count";
  quantity_change: number;
  quantity_before?: number;
  quantity_after?: number;
  reference_type?: string;
  reference_id?: string;
  notes?: string;
}

export interface CreatePurchaseOrderRequest {
  supplier_id: string;
  expected_delivery_date?: string;
  items: Array<{
    item_id: string;
    quantity_ordered: number;
    unit_price: number;
  }>;
  notes?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}
