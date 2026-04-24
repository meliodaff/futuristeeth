export type Tab = "items" | "stock" | "suppliers" | "orders";

export type InventoryCategory = {
  category_id: string;
  display_id: string;
  category_name: string;
};

export type InventoryItem = {
  item_id: string;
  display_id: string;
  item_name: string;
  category_id?: string | null;
  reorder_quantity?: number | null;
  preferred_supplier_id?: string | null;
  sku: string | null;
  unit_cost: number | null;
  reorder_level: number | null;
  unit_of_measure: string | null;
  filling_material?:
    | "composite"
    | "amalgam"
    | "gold"
    | "ceramic"
    | "glass_ionomer"
    | null;
  filling_quantity_per_unit?: number | null;
  is_pos_sellable?: boolean | null;
  is_active?: boolean | null;
  created_by?: string | null;
  created_by_role?: "doctor" | "receptionist" | "patient" | null;
  approval_status?: "pending" | "approved" | "rejected" | null;
  approved_by?: string | null;
  approved_at?: string | null;
  approval_notes?: string | null;
  submitted_at?: string | null;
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
  is_active?: boolean | null;
  created_by?: string | null;
  created_by_role?: "doctor" | "receptionist" | "patient" | null;
  approval_status?: "pending" | "approved" | "rejected" | null;
  approved_by?: string | null;
  approved_at?: string | null;
  approval_notes?: string | null;
  submitted_at?: string | null;
};

export type InventoryLocation = {
  location_id: string;
  display_id: string;
  location_name: string;
};

export type PurchaseOrderItem = {
  order_item_id: string;
  item_id: string;
  quantity_ordered: number;
  quantity_received: number;
  unit_price?: number | null;
  item?: { item_name: string; display_id: string } | null;
};

export type ReceiveTransaction = {
  item_id: string;
  location_id: string;
  quantity_change: number;
  quantity_after?: number;
};

export type PurchaseOrder = {
  order_id: string;
  display_id: string;
  supplier_id?: string | null;
  created_by?: string | null;
  created_by_role?: "doctor" | "receptionist" | "patient" | null;
  approval_status?: "pending" | "approved" | "rejected" | null;
  approved_by?: string | null;
  approved_at?: string | null;
  approval_notes?: string | null;
  submitted_at?: string | null;
  status: string;
  order_date: string;
  expected_delivery_date: string | null;
  actual_delivery_date: string | null;
  total_amount: number | null;
  notes?: string | null;
  supplier?: {
    supplier_id?: string;
    supplier_name: string;
    display_id: string;
  } | null;
  items?: PurchaseOrderItem[];
};
