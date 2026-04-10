import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getBillingPageData } from "@/app/receptionist/billing/queries/getBillingPageData";

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (!authUser) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const data = await getBillingPageData(supabase);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error(
      "Failed to fetch receptionist billing dashboard data:",
      error,
    );
    return NextResponse.json(
      {
        success: false,
        error: "Failed to load billing records.",
      },
      { status: 500 },
    );
  }
}
