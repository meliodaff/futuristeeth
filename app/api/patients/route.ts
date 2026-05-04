import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized." },
        { status: 401 },
      );
    }

    const searchTerm = String(request.nextUrl.searchParams.get("search") || "")
      .trim()
      .replace(/\s+/g, " ");
    const limit = Math.min(
      Math.max(
        Number(request.nextUrl.searchParams.get("limit") || "100") || 100,
        1,
      ),
      1000,
    );
    const baseLimit = Math.max(limit, 100);

    const { data, error } = await supabase
      .from("patients")
      .select(
        "patient_id, display_id, first_name, last_name, email, phone, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(baseLimit);

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 },
      );
    }

    const normalizedSearchTerm = searchTerm.toLowerCase();
    const filteredData = (data || [])
      .filter((patient) => {
        if (!normalizedSearchTerm) return true;

        const patientId = String(patient.patient_id || "").toLowerCase();
        const displayId = String(patient.display_id || "").toLowerCase();
        const firstName = String(patient.first_name || "").toLowerCase();
        const lastName = String(patient.last_name || "").toLowerCase();
        const fullName = `${firstName} ${lastName}`.trim();
        const email = String(patient.email || "").toLowerCase();
        const phone = String(patient.phone || "").toLowerCase();

        return [
          patientId,
          displayId,
          firstName,
          lastName,
          fullName,
          email,
          phone,
        ].some((value) => value.includes(normalizedSearchTerm));
      })
      .slice(0, limit);

    return NextResponse.json({ success: true, data: filteredData });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to fetch patients.",
      },
      { status: 500 },
    );
  }
}
