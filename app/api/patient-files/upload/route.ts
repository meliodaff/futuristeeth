import { NextResponse } from "next/server";
import sharp from "sharp";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const FILE_BUCKET = "patient-files";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();

    const file = formData.get("file") as File | null;
    const patientId = String(formData.get("patientId") || "").trim();
    const appointmentId = String(formData.get("appointmentId") || "").trim();
    const treatmentId = String(formData.get("treatmentId") || "").trim();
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

    if (treatmentId) {
      const { data: treatment, error: treatmentError } = await supabase
        .from("treatments")
        .select("treatment_id, patient_id")
        .eq("treatment_id", treatmentId)
        .maybeSingle();

      if (treatmentError) {
        return NextResponse.json({ error: treatmentError.message }, { status: 400 });
      }

      if (!treatment) {
        return NextResponse.json(
          { error: "Selected treatment was not found." },
          { status: 400 },
        );
      }

      if (treatment.patient_id !== patientId) {
        return NextResponse.json(
          { error: "Selected treatment does not belong to this patient." },
          { status: 400 },
        );
      }
    }

    const isJpegUpload =
      file.type === "image/jpeg" || /\.jpe?g$/i.test(file.name);
    const normalizedFileType = fileType.toLowerCase();

    let uploadPayload: File | Buffer = file;
    let uploadFileName = file.name;
    let uploadSizeBytes = file.size;
    let uploadContentType = file.type || "application/octet-stream";

    if (isJpegUpload && normalizedFileType !== "xray") {
      try {
        const jpegBuffer = Buffer.from(await file.arrayBuffer());
        const webpBuffer = await sharp(jpegBuffer)
          .rotate()
          .webp({ quality: 82, effort: 4 })
          .toBuffer();

        uploadPayload = webpBuffer;
        uploadSizeBytes = webpBuffer.length;
        uploadContentType = "image/webp";
        uploadFileName = file.name.replace(/\.jpe?g$/i, ".webp");
      } catch {
        return NextResponse.json(
          { error: "Failed to process JPEG file. Please try another image." },
          { status: 400 },
        );
      }
    }

    const storagePath = `${patientId}/${Date.now()}-${uploadFileName}`;

    const uploadOptions: {
      upsert: false;
      contentType?: string;
    } = { upsert: false };

    if (uploadContentType) {
      uploadOptions.contentType = uploadContentType;
    }

    const { error: uploadError } = await supabase.storage
      .from(FILE_BUCKET)
      .upload(storagePath, uploadPayload, uploadOptions);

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
      treatment_id: treatmentId || null,
      file_name: uploadFileName,
      file_url: storagePath,
      file_type: fileType,
      file_size_kb: Math.max(1, Math.round(uploadSizeBytes / 1024)),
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
