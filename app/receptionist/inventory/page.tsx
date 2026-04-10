import InventoryDashboardClient from "@/app/doctor/inventory/_components/InventoryDashboardClient";
import type { Tab } from "@/app/doctor/inventory/_components/types";

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab = "items" } = await searchParams;
  const initialTab = (
    ["items", "stock", "suppliers", "orders"].includes(tab) ? tab : "items"
  ) as Tab;

  return (
    <InventoryDashboardClient
      initialTab={initialTab}
      readOnly
      allowItemSubmission
      allowSupplierSubmission
      allowPurchaseOrderSubmission
    />
  );
}
