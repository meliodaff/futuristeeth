import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { writeAuditLog } from "@/lib/data/auditLogs";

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
      .select("user_id, role, email, is_active, is_admin_doctor, display_id")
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

    const profileTable =
      targetUser.role === "doctor" ? "doctors" : "receptionists";
    const { data: existingProfile } = await adminSupabase
      .from(profileTable)
      .select("first_name, last_name, display_id")
      .eq("user_id", userId)
      .maybeSingle();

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

    const previousFirstName = String(existingProfile?.first_name || "").trim();
    const previousLastName = String(existingProfile?.last_name || "").trim();
    const previousName = [previousFirstName, previousLastName]
      .filter(Boolean)
      .join(" ")
      .trim();
    const nextFirstName = firstName ?? previousFirstName;
    const nextLastName = lastName ?? previousLastName;
    const nextName = [nextFirstName, nextLastName]
      .filter(Boolean)
      .join(" ")
      .trim();
    const previousEmail = String(targetUser.email || "")
      .trim()
      .toLowerCase();
    const nextEmail = email ?? previousEmail;
    const firstNameChanged = nextFirstName !== previousFirstName;
    const lastNameChanged = nextLastName !== previousLastName;
    const emailChanged = nextEmail !== previousEmail;
    const targetDisplayId = String(
      existingProfile?.display_id || targetUser.display_id || "",
    ).trim();

    const commonMetadata = {
      targetUserId: userId,
      targetUserDisplayId: targetDisplayId || null,
      targetStaffDisplayId: targetDisplayId || null,
      doctorDisplayId:
        targetUser.role === "doctor" ? targetDisplayId || null : null,
      receptionistDisplayId:
        targetUser.role === "receptionist" ? targetDisplayId || null : null,
      targetRole: targetUser.role,
      targetName: nextName || previousName || null,
      targetEmail: nextEmail || null,
    };

    if (hasNameEmailUpdate) {
      const changedFields = [
        firstNameChanged ? "firstName" : null,
        lastNameChanged ? "lastName" : null,
        emailChanged ? "email" : null,
      ].filter(Boolean);

      if (changedFields.length > 0) {
        await writeAuditLog(supabase, {
          action: "staff_account_updated",
          entityType: "user",
          entityId: userId,
          summary: `Updated staff account details for ${nextName || previousName || "a staff member"}`,
          actorUserId: user.id,
          actorRole: currentUser?.role || null,
          metadata: {
            ...commonMetadata,
            changedFields,
            previousFirstName: previousFirstName || null,
            nextFirstName: nextFirstName || null,
            previousLastName: previousLastName || null,
            nextLastName: nextLastName || null,
            previousEmail: previousEmail || null,
            nextEmail: nextEmail || null,
          },
        });
      }
    }

    if (hasStatusUpdate) {
      const nextIsActive = Boolean(isActive);
      await writeAuditLog(supabase, {
        action: "staff_account_status_updated",
        entityType: "user",
        entityId: userId,
        summary: `${nextIsActive ? "Enabled" : "Disabled"} staff account for ${nextName || previousName || "a staff member"}`,
        severity: nextIsActive ? "info" : "warning",
        actorUserId: user.id,
        actorRole: currentUser?.role || null,
        metadata: {
          ...commonMetadata,
          previousIsActive: targetUser.is_active,
          nextIsActive,
        },
      });
    }

    if (hasAdminUpdate) {
      const nextIsAdminDoctor = Boolean(isAdminDoctor);
      await writeAuditLog(supabase, {
        action: "doctor_admin_access_updated",
        entityType: "user",
        entityId: userId,
        summary: `${nextIsAdminDoctor ? "Granted" : "Removed"} admin access for ${nextName || previousName || "a doctor"}`,
        actorUserId: user.id,
        actorRole: currentUser?.role || null,
        metadata: {
          ...commonMetadata,
          previousIsAdminDoctor: targetUser.is_admin_doctor,
          nextIsAdminDoctor,
        },
      });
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
