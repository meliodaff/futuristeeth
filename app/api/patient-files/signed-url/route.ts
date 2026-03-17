import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const FILE_BUCKET = "patient-files";

export async function POST(request: Request) {
  try {
    const { fileUrl } = (await request.json()) as { fileUrl?: string };

    if (!fileUrl) {
      return NextResponse.json({ error: "Missing fileUrl." }, { status: 400 });
    }

    if (/^https?:\/\//i.test(fileUrl)) {
      return NextResponse.json({ signedUrl: fileUrl });
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { data, error } = await supabase.storage
      .from(FILE_BUCKET)
      .createSignedUrl(fileUrl, 60 * 5);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ signedUrl: data?.signedUrl || null });
  } catch {
    return NextResponse.json(
      { error: "Unexpected error while generating signed URL." },
      { status: 500 },
    );
  }
}
