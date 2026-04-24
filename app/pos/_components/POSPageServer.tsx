import { createServerSupabaseClient } from "@/lib/supabase/server";
import POSClient from "@/app/pos/_components/POSClient";

type POSItem = {
  item_id: string;
  display_id: string;
  item_name: string;
  sku: string | null;
  image_url?: string | null;
  unit_cost: number | null;
  unit_of_measure: string | null;
  is_pos_sellable?: boolean | null;
  filling_material?: string | null;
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

type POSPatient = {
  patient_id?: string | null;
  id?: string | null;
  display_id?: string | null;
  patient_name?: string | null;
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
};

type RawPOSStockRow = {
  stock_id: string;
  item_id: string;
  location_id: string;
  quantity_on_hand: number;
  quantity_reserved: number;
  quantity_available: number;
  item?:
    | Array<{ item_name: string; display_id: string }>
    | { item_name: string; display_id: string }
    | null;
  location?:
    | Array<{ location_name: string; display_id: string }>
    | { location_name: string; display_id: string }
    | null;
};

type POSPageServerProps = {
  initialAppointmentId?: string;
  initialPatientId?: string;
  initialCustomerMode?: string;
};

const POS_DATA_CACHE_TTL_MS = 60_000;
const posDataCache = new Map<
  string,
  {
    expiresAt: number;
    data: {
      items: POSItem[];
      stockRows: POSStockRow[];
      patients: POSPatient[];
    };
  }
>();

export default async function POSPageServer({
  initialAppointmentId,
  initialPatientId,
  initialCustomerMode,
}: POSPageServerProps) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        You must be logged in to use POS.
      </div>
    );
  }

  const { data: userRecord } = await supabase
    .from("users")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  const role = userRecord?.role || "";
  const allowed = role === "doctor" || role === "receptionist";

  if (!allowed) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
        POS access is only available for doctor and receptionist accounts.
      </div>
    );
  }

  const cacheKey = `pos-server|${user.id}|${role}`;
  const cachedPOSData = posDataCache.get(cacheKey);

  let items: POSItem[] = [];
  let stockRows: POSStockRow[] = [];
  let patients: POSPatient[] = [];

  if (cachedPOSData && cachedPOSData.expiresAt > Date.now()) {
    items = cachedPOSData.data.items;
    stockRows = cachedPOSData.data.stockRows;
    patients = cachedPOSData.data.patients;
  } else {
    const [itemsResult, stockResult, patientsResult] = await Promise.all([
      supabase
        .from("inventory_items")
        .select("*")
        .eq("is_active", true)
        .order("item_name", { ascending: true }),
      supabase
        .from("inventory_stock")
        .select(
          `
          stock_id,
          item_id,
          location_id,
          quantity_on_hand,
          quantity_reserved,
          quantity_available,
          item:inventory_items(item_name, display_id),
          location:inventory_locations(location_name, display_id)
        `,
        )
        .order("updated_at", { ascending: false }),
      supabase
        .from("patients")
        .select("patient_id, user_id, display_id, first_name, last_name")
        .order("created_at", { ascending: false }),
    ]);

    const mappedStockRows = ((stockResult.data ?? []) as RawPOSStockRow[]).map(
      (row) => {
        const normalizedItem = Array.isArray(row.item) ? row.item[0] : row.item;
        const normalizedLocation = Array.isArray(row.location)
          ? row.location[0]
          : row.location;

        return {
          stock_id: row.stock_id,
          item_id: row.item_id,
          location_id: row.location_id,
          quantity_on_hand: row.quantity_on_hand,
          quantity_reserved: row.quantity_reserved,
          quantity_available: row.quantity_available,
          item: normalizedItem ?? null,
          location: normalizedLocation ?? null,
        };
      },
    );

    const rawItems = (itemsResult.data ?? []) as POSItem[];
    items = rawItems.filter(
      (item) =>
        (item.is_pos_sellable ?? true) === true &&
        !String(item.filling_material || "").trim(),
    );
    stockRows = mappedStockRows as POSStockRow[];
    patients = (patientsResult.data ?? []) as POSPatient[];

    posDataCache.set(cacheKey, {
      expiresAt: Date.now() + POS_DATA_CACHE_TTL_MS,
      data: {
        items,
        stockRows,
        patients,
      },
    });

    if (posDataCache.size > 200) {
      for (const [key, value] of posDataCache.entries()) {
        if (value.expiresAt <= Date.now()) {
          posDataCache.delete(key);
        }
      }
    }
  }

  return (
    <POSClient
      role={role}
      items={items}
      stockRows={stockRows}
      patients={patients}
      billingCacheKey={
        role === "receptionist" ? `receptionist-billing|${user.id}` : undefined
      }
      initialAppointmentId={initialAppointmentId}
      initialPatientId={initialPatientId}
      initialCustomerMode={initialCustomerMode}
    />
  );
}
