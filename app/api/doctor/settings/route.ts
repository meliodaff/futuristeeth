import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import sharp from "sharp";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

type UpdateSettingsPayload = {
  firstName?: string;
  lastName?: string;
  phone?: string;
  currentPassword?: string;
  newPassword?: string;
};

type UserSettingsRow = {
  user_id: string;
  role: "doctor" | "receptionist" | "patient";
  password_hash: string | null;
};

type DoctorSettingsUserRow = {
  role: "doctor" | "receptionist" | "patient";
  email: string;
  display_id: string | null;
};

type DoctorSettingsDoctorRow = {
  display_id: string | null;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  specialization: string | null;
  license_number: string | null;
  schedule_start: string | null;
  schedule_end: string | null;
  available_days: string[] | null;
  profile_photo_url?: string | null;
};

const PROFILE_PHOTO_BUCKET = "profile-photos";

const resolveProfilePhotoUrl = (row: DoctorSettingsDoctorRow | null) =>
  row?.profile_photo_url || null;

function getStoragePathFromPublicUrl(publicUrl: string | null): string | null {
  if (!publicUrl) {
    return null;
  }

  try {
    const parsed = new URL(publicUrl);
    const prefix = `/storage/v1/object/public/${PROFILE_PHOTO_BUCKET}/`;
    const path = parsed.pathname.startsWith(prefix)
      ? parsed.pathname.slice(prefix.length)
      : "";

    return path ? decodeURIComponent(path) : null;
  } catch {
    return null;
  }
}

async function removeOldDoctorProfilePhoto(
  adminSupabase: ReturnType<typeof createAdminSupabaseClient>,
  photoUrl: string | null,
) {
  const oldStoragePath = getStoragePathFromPublicUrl(photoUrl);
  if (!oldStoragePath) {
    return;
  }

  const { error } = await adminSupabase.storage
    .from(PROFILE_PHOTO_BUCKET)
    .remove([oldStoragePath]);

  if (
    error &&
    !String(error.message || "")
      .toLowerCase()
      .includes("not found")
  ) {
    throw new Error(error.message);
  }
}

async function updateDoctorProfilePhotoUrl(
  adminSupabase: ReturnType<typeof createAdminSupabaseClient>,
  userId: string,
  publicUrl: string | null,
) {
  const updatedAt = new Date().toISOString();

  const { error } = await adminSupabase
    .from("doctors")
    .update({
      profile_photo_url: publicUrl,
      updated_at: updatedAt,
    })
    .eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { data: userData, error: userDataError } = await supabase
      .from("users")
      .select("role, email, display_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (userDataError) {
      return NextResponse.json(
        { success: false, error: userDataError.message },
        { status: 400 },
      );
    }

    const currentUser = userData as DoctorSettingsUserRow | null;

    if (!currentUser || currentUser.role !== "doctor") {
      return NextResponse.json(
        { success: false, error: "Only doctor accounts can use this endpoint" },
        { status: 403 },
      );
    }

    const { data: doctorData, error: doctorDataError } = await supabase
      .from("doctors")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (doctorDataError) {
      return NextResponse.json(
        { success: false, error: doctorDataError.message },
        { status: 400 },
      );
    }

    const doctorProfile = doctorData as DoctorSettingsDoctorRow | null;
    const scheduleStart = doctorProfile?.schedule_start
      ? doctorProfile.schedule_start.slice(0, 5)
      : "-";
    const scheduleEnd = doctorProfile?.schedule_end
      ? doctorProfile.schedule_end.slice(0, 5)
      : "-";

    return NextResponse.json({
      success: true,
      data: {
        email: currentUser.email,
        role: currentUser.role,
        userDisplayId:
          currentUser.display_id || `USR-${user.id.slice(0, 8).toUpperCase()}`,
        staffDisplayId:
          doctorProfile?.display_id || `DOC-${user.id.slice(0, 8).toUpperCase()}`,
        firstName: doctorProfile?.first_name || "",
        lastName: doctorProfile?.last_name || "",
        phone: doctorProfile?.phone || "",
        specialization: doctorProfile?.specialization || "-",
        licenseNumber: doctorProfile?.license_number || "-",
        scheduleLabel: `${scheduleStart} - ${scheduleEnd}`,
        availableDays: doctorProfile?.available_days || [],
        profilePhotoUrl: resolveProfilePhotoUrl(doctorProfile),
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch doctor settings",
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
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const body = (await request.json()) as UpdateSettingsPayload;

    const firstName =
      typeof body.firstName === "string" ? body.firstName.trim() : undefined;
    const lastName =
      typeof body.lastName === "string" ? body.lastName.trim() : undefined;
    const phone = typeof body.phone === "string" ? body.phone.trim() : undefined;
    const currentPassword =
      typeof body.currentPassword === "string"
        ? body.currentPassword.trim()
        : undefined;
    const newPassword =
      typeof body.newPassword === "string" ? body.newPassword.trim() : undefined;

    const wantsProfileUpdate =
      firstName !== undefined || lastName !== undefined || phone !== undefined;
    const wantsPasswordUpdate =
      currentPassword !== undefined || newPassword !== undefined;

    if (!wantsProfileUpdate && !wantsPasswordUpdate) {
      return NextResponse.json(
        { success: false, error: "No valid update payload provided" },
        { status: 400 },
      );
    }

    const adminSupabase = createAdminSupabaseClient();
    const { data: userRow, error: userRowError } = await adminSupabase
      .from("users")
      .select("user_id, role, password_hash")
      .eq("user_id", user.id)
      .maybeSingle();

    if (userRowError) {
      return NextResponse.json(
        { success: false, error: userRowError.message },
        { status: 400 },
      );
    }

    const currentUser = userRow as UserSettingsRow | null;
    if (!currentUser || currentUser.role !== "doctor") {
      return NextResponse.json(
        { success: false, error: "Only doctor accounts can use this endpoint" },
        { status: 403 },
      );
    }

    if (wantsProfileUpdate) {
      if (firstName !== undefined && !firstName) {
        return NextResponse.json(
          { success: false, error: "First name cannot be empty" },
          { status: 400 },
        );
      }

      if (lastName !== undefined && !lastName) {
        return NextResponse.json(
          { success: false, error: "Last name cannot be empty" },
          { status: 400 },
        );
      }

      if (phone !== undefined && !/^\d{11}$/.test(phone)) {
        return NextResponse.json(
          { success: false, error: "Phone must be exactly 11 digits" },
          { status: 400 },
        );
      }

      const profileUpdatePayload: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };

      if (firstName !== undefined) {
        profileUpdatePayload.first_name = firstName;
      }
      if (lastName !== undefined) {
        profileUpdatePayload.last_name = lastName;
      }
      if (phone !== undefined) {
        profileUpdatePayload.phone = phone;
      }

      const { error: profileUpdateError } = await adminSupabase
        .from("doctors")
        .update(profileUpdatePayload)
        .eq("user_id", user.id);

      if (profileUpdateError) {
        return NextResponse.json(
          { success: false, error: profileUpdateError.message },
          { status: 400 },
        );
      }
    }

    if (wantsPasswordUpdate) {
      if (!currentPassword || !newPassword) {
        return NextResponse.json(
          {
            success: false,
            error: "currentPassword and newPassword are required",
          },
          { status: 400 },
        );
      }

      if (newPassword.length < 8) {
        return NextResponse.json(
          {
            success: false,
            error: "New password must be at least 8 characters long",
          },
          { status: 400 },
        );
      }

      if (newPassword === currentPassword) {
        return NextResponse.json(
          {
            success: false,
            error: "New password must be different from current password",
          },
          { status: 400 },
        );
      }

      if (!currentUser.password_hash) {
        return NextResponse.json(
          {
            success: false,
            error: "Password verification unavailable for this account",
          },
          { status: 400 },
        );
      }

      const isPasswordMatch = await bcrypt.compare(
        currentPassword,
        currentUser.password_hash,
      );

      if (!isPasswordMatch) {
        return NextResponse.json(
          { success: false, error: "Current password is incorrect" },
          { status: 400 },
        );
      }

      const { error: authUpdateError } = await adminSupabase.auth.admin.updateUserById(
        user.id,
        {
          password: newPassword,
        },
      );

      if (authUpdateError) {
        return NextResponse.json(
          {
            success: false,
            error: `Failed to update auth password: ${authUpdateError.message}`,
          },
          { status: 400 },
        );
      }

      const { error: hashUpdateError } = await adminSupabase
        .from("users")
        .update({
          password_hash: await bcrypt.hash(newPassword, 12),
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", user.id);

      if (hashUpdateError) {
        return NextResponse.json(
          {
            success: false,
            error: `Password updated in auth but failed to update users table hash: ${hashUpdateError.message}`,
          },
          { status: 400 },
        );
      }
    }

    return NextResponse.json({
      success: true,
      message: "Settings updated successfully",
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to update settings",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, error: "No file selected." },
        { status: 400 },
      );
    }

    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { success: false, error: "Only image files are allowed." },
        { status: 400 },
      );
    }

    const adminSupabase = createAdminSupabaseClient();
    const { data: userRow, error: userRowError } = await adminSupabase
      .from("users")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (userRowError) {
      return NextResponse.json(
        { success: false, error: userRowError.message },
        { status: 400 },
      );
    }

    if (!userRow || userRow.role !== "doctor") {
      return NextResponse.json(
        { success: false, error: "Only doctor accounts can use this endpoint" },
        { status: 403 },
      );
    }

    const { data: doctorData, error: doctorDataError } = await adminSupabase
      .from("doctors")
      .select("profile_photo_url")
      .eq("user_id", user.id)
      .maybeSingle();

    if (doctorDataError) {
      return NextResponse.json(
        { success: false, error: doctorDataError.message },
        { status: 400 },
      );
    }

    const currentPhotoUrl = resolveProfilePhotoUrl(
      (doctorData as DoctorSettingsDoctorRow | null) || null,
    );

    const inputBuffer = Buffer.from(await file.arrayBuffer());
    let webpBuffer: Buffer;

    try {
      webpBuffer = await sharp(inputBuffer)
        .rotate()
        .resize({
          width: 1200,
          height: 1200,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 80, effort: 4 })
        .toBuffer();
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: "Failed to process image. Please upload a valid photo.",
        },
        { status: 400 },
      );
    }

    await removeOldDoctorProfilePhoto(adminSupabase, currentPhotoUrl);

    const storagePath = `${user.id}/${Date.now()}.webp`;
    const { error: uploadError } = await adminSupabase.storage
      .from(PROFILE_PHOTO_BUCKET)
      .upload(storagePath, webpBuffer, {
        upsert: false,
        contentType: "image/webp",
      });

    if (uploadError) {
      return NextResponse.json(
        { success: false, error: uploadError.message },
        { status: 400 },
      );
    }

    const { data: publicUrlData } = adminSupabase.storage
      .from(PROFILE_PHOTO_BUCKET)
      .getPublicUrl(storagePath);
    const publicUrl = publicUrlData.publicUrl || null;

    if (!publicUrl) {
      return NextResponse.json(
        { success: false, error: "Failed to generate image URL." },
        { status: 500 },
      );
    }

    await updateDoctorProfilePhotoUrl(adminSupabase, user.id, publicUrl);

    return NextResponse.json({
      success: true,
      message: "Profile photo updated successfully",
      data: {
        profilePhotoUrl: publicUrl,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to upload profile photo",
      },
      { status: 500 },
    );
  }
}

export async function DELETE() {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const adminSupabase = createAdminSupabaseClient();
    const { data: userRow, error: userRowError } = await adminSupabase
      .from("users")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (userRowError) {
      return NextResponse.json(
        { success: false, error: userRowError.message },
        { status: 400 },
      );
    }

    if (!userRow || userRow.role !== "doctor") {
      return NextResponse.json(
        { success: false, error: "Only doctor accounts can use this endpoint" },
        { status: 403 },
      );
    }

    const { data: doctorData, error: doctorDataError } = await adminSupabase
      .from("doctors")
      .select("profile_photo_url")
      .eq("user_id", user.id)
      .maybeSingle();

    if (doctorDataError) {
      return NextResponse.json(
        { success: false, error: doctorDataError.message },
        { status: 400 },
      );
    }

    const currentPhotoUrl = resolveProfilePhotoUrl(
      (doctorData as DoctorSettingsDoctorRow | null) || null,
    );

    await removeOldDoctorProfilePhoto(adminSupabase, currentPhotoUrl);
    await updateDoctorProfilePhotoUrl(adminSupabase, user.id, null);

    return NextResponse.json({
      success: true,
      message: "Profile photo removed successfully",
      data: {
        profilePhotoUrl: null,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to remove profile photo",
      },
      { status: 500 },
    );
  }
}
