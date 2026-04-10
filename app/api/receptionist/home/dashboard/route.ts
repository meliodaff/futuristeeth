import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getReceptionistDashboardData } from "@/app/receptionist/home/queries/getDashboardData";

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

    const data = await getReceptionistDashboardData(supabase);

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("Failed to fetch receptionist dashboard data:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch receptionist dashboard data.",
      },
      { status: 500 },
    );
  }
}
