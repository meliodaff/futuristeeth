import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const FILE_BUCKET = "patient-files";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();

    const file = formData.get("file") as File | null;
    const patientId = String(formData.get("patientId") || "").trim();
    const appointmentId = String(formData.get("appointmentId") || "").trim();
    const fileType = String(formData.get("fileType") || "document").trim();
    const toothCode = String(formData.get("toothCode") || "").trim();
    const description = String(formData.get("description") || "").trim();

    if (!file || !patientId) {
      return NextResponse.json(
        { error: "Missing required fields." },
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

    const storagePath = `${patientId}/${Date.now()}-${file.name}`;

    const { error: uploadError } = await supabase.storage
      .from(FILE_BUCKET)
      .upload(storagePath, file, { upsert: false });

    if (uploadError) {
      return NextResponse.json({ error: uploadError.message }, { status: 400 });
    }

    const normalizedDescription = [
      toothCode ? `Tooth: ${toothCode}` : "",
      description,
    ]
      .filter(Boolean)
      .join("\n");

    const { error: insertError } = await supabase.from("patient_files").insert({
      patient_id: patientId,
      appointment_id: appointmentId || null,
      file_name: file.name,
      file_url: storagePath,
      file_type: fileType,
      file_size_kb: Math.max(1, Math.round(file.size / 1024)),
      description: normalizedDescription || null,
      uploaded_by: user.id,
    });

    if (insertError) {
      // Roll back storage object if the DB insert fails.
      await supabase.storage.from(FILE_BUCKET).remove([storagePath]);
      return NextResponse.json({ error: insertError.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Unexpected error while uploading file." },
      { status: 500 },
    );
  }
}
