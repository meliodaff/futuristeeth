import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const chartId = (url.searchParams.get("chartId") || "").trim();

    if (!chartId) {
      return NextResponse.json({ error: "Missing chartId." }, { status: 400 });
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("oral_chart_history")
      .select(
        "history_id,chart_id,entity_type,change_type,tooth_code,previous_data,next_data,changed_at",
      )
      .eq("chart_id", chartId)
      .order("changed_at", { ascending: false })
      .limit(20);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ data: data || [] });
  } catch {
    return NextResponse.json(
      { error: "Unexpected error while loading oral chart history." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const chartId = String(body?.chartId || "").trim();
    const patientId = String(body?.patientId || "").trim();
    const entityType = String(body?.entityType || "").trim();
    const changeType = String(body?.changeType || "").trim();
    const toothCode =
      typeof body?.toothCode === "number" ? body.toothCode : null;

    if (!chartId || !patientId || !entityType || !changeType) {
      return NextResponse.json(
        { error: "Missing required history fields." },
        { status: 400 },
      );
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { error } = await supabase.from("oral_chart_history").insert({
      chart_id: chartId,
      patient_id: patientId,
      entity_type: entityType,
      change_type: changeType,
      tooth_code: toothCode,
      previous_data: body?.previousData ?? {},
      next_data: body?.nextData ?? {},
      changed_by: user.id,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Unexpected error while writing oral chart history." },
      { status: 500 },
    );
  }
}
