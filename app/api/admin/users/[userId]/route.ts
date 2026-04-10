import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

type UpdateUserPayload = {
  firstName?: string;
  lastName?: string;
  email?: string;
  isActive?: boolean;
  isAdminDoctor?: boolean;
};

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> },
) {
  try {
    const { userId } = await params;
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Missing user id" },
        { status: 400 },
      );
    }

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

    const { data: currentUser, error: currentUserError } = await supabase
      .from("users")
      .select("role, is_admin_doctor")
      .eq("user_id", user.id)
      .maybeSingle();

    if (currentUserError) {
      return NextResponse.json(
        { success: false, error: currentUserError.message },
        { status: 400 },
      );
    }

    const canManageUsers =
      currentUser?.role === "doctor" && currentUser?.is_admin_doctor === true;

    if (!canManageUsers) {
      return NextResponse.json(
        {
          success: false,
          error: "Only admin doctors can manage users",
        },
        { status: 403 },
      );
    }

    const body = (await request.json()) as UpdateUserPayload;
    const firstName =
      typeof body.firstName === "string" ? body.firstName.trim() : undefined;
    const lastName =
      typeof body.lastName === "string" ? body.lastName.trim() : undefined;
    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : undefined;
    const isActive =
      typeof body.isActive === "boolean" ? body.isActive : undefined;
    const isAdminDoctor =
      typeof body.isAdminDoctor === "boolean" ? body.isAdminDoctor : undefined;

    const hasNameEmailUpdate =
      firstName !== undefined || lastName !== undefined || email !== undefined;
    const hasStatusUpdate = isActive !== undefined;
    const hasAdminUpdate = isAdminDoctor !== undefined;

    if (!hasNameEmailUpdate && !hasStatusUpdate && !hasAdminUpdate) {
      return NextResponse.json(
        { success: false, error: "No valid update payload provided" },
        { status: 400 },
      );
    }

    const adminSupabase = createAdminSupabaseClient();
    const { data: targetUser, error: targetUserError } = await adminSupabase
      .from("users")
      .select("user_id, role")
      .eq("user_id", userId)
      .maybeSingle();

    if (targetUserError) {
      return NextResponse.json(
        { success: false, error: targetUserError.message },
        { status: 400 },
      );
    }

    if (!targetUser) {
      return NextResponse.json(
        { success: false, error: "User not found" },
        { status: 404 },
      );
    }

    if (hasAdminUpdate && targetUser.role !== "doctor") {
      return NextResponse.json(
        { success: false, error: "Only doctors can be assigned admin access" },
        { status: 400 },
      );
    }

    if (email !== undefined && !isValidEmail(email)) {
      return NextResponse.json(
        { success: false, error: "Invalid email format" },
        { status: 400 },
      );
    }

    const usersUpdatePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (email !== undefined) {
      usersUpdatePayload.email = email;
    }
    if (isActive !== undefined) {
      usersUpdatePayload.is_active = isActive;
    }
    if (isAdminDoctor !== undefined) {
      usersUpdatePayload.is_admin_doctor = isAdminDoctor;
    }

    const { error: usersUpdateError } = await adminSupabase
      .from("users")
      .update(usersUpdatePayload)
      .eq("user_id", userId);

    if (usersUpdateError) {
      return NextResponse.json(
        { success: false, error: usersUpdateError.message },
        { status: 400 },
      );
    }

    if (email !== undefined) {
      const { error: authUpdateError } =
        await adminSupabase.auth.admin.updateUserById(userId, { email });

      if (authUpdateError) {
        return NextResponse.json(
          {
            success: false,
            error: `Updated table record but failed auth email update: ${authUpdateError.message}`,
          },
          { status: 400 },
        );
      }
    }

    if (firstName !== undefined || lastName !== undefined) {
      const profileTable =
        targetUser.role === "doctor" ? "doctors" : "receptionists";
      const profileUpdatePayload: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };

      if (firstName !== undefined) {
        profileUpdatePayload.first_name = firstName;
      }
      if (lastName !== undefined) {
        profileUpdatePayload.last_name = lastName;
      }

      const { error: profileUpdateError } = await adminSupabase
        .from(profileTable)
        .update(profileUpdatePayload)
        .eq("user_id", userId);

      if (profileUpdateError) {
        return NextResponse.json(
          { success: false, error: profileUpdateError.message },
          { status: 400 },
        );
      }
    }

    return NextResponse.json({
      success: true,
      message: "User updated successfully",
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to update user",
      },
      { status: 500 },
    );
  }
}
