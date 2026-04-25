import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const limitValue = Number(
      request.nextUrl.searchParams.get("limit") || String(20),
    );
    const limit = Number.isFinite(limitValue)
      ? Math.min(Math.max(Math.trunc(limitValue), 1), 100)
      : 20;

    const { data, error } = await supabase
      .from("notifications")
      .select(
        "notification_id,display_id,type,title,message,related_id,related_type,is_read,read_at,created_at",
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      data: data || [],
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Internal server error",
      },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      notification_id?: string;
      mark_all?: boolean;
    };

    const notificationId = String(body.notification_id || "").trim();
    const markAll = Boolean(body.mark_all);

    if (!markAll && !notificationId) {
      return NextResponse.json(
        {
          error:
            "Missing required payload. Provide notification_id or mark_all=true.",
        },
        { status: 400 },
      );
    }

    const nowIso = new Date().toISOString();
    let query = supabase
      .from("notifications")
      .update({ is_read: true, read_at: nowIso })
      .eq("user_id", user.id)
      .eq("is_read", false);

    if (!markAll) {
      query = query.eq("notification_id", notificationId);
    }

    const { error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Internal server error",
      },
      { status: 500 },
    );
  }
}
