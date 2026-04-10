import BillingPageClient from "./_components/BillingPageClient";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getBillingPageData } from "./queries/getBillingPageData";

export default async function BillingPage() {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const cacheKey = `receptionist-billing|${user?.id || "anonymous"}`;
  const initialData = await getBillingPageData(supabase);

  return <BillingPageClient cacheKey={cacheKey} initialData={initialData} />;
}
