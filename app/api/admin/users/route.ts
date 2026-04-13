import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { writeAuditLog } from "@/lib/data/auditLogs";

type StaffRole = "doctor" | "receptionist";

type CreateStaffPayload = {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  password?: string;
  role?: StaffRole;
  specialization?: string;
  licenseNumber?: string;
  scheduleStart?: string;
  scheduleEnd?: string;
  availableDays?: string[];
  hireDate?: string;
};

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

const VALID_DAY_NAMES = new Set([
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
]);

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
          error:
            "Only admin doctors can create doctor or receptionist accounts",
        },
        { status: 403 },
      );
    }

    const body = (await request.json()) as CreateStaffPayload;

    const firstName = String(body.firstName || "").trim();
    const lastName = String(body.lastName || "").trim();
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    const phone = String(body.phone || "").trim();
    const password = String(body.password || "").trim();
    const role = body.role;
    const specialization = String(body.specialization || "").trim();
    const licenseNumber = String(body.licenseNumber || "").trim();
    const scheduleStart = String(body.scheduleStart || "").trim();
    const scheduleEnd = String(body.scheduleEnd || "").trim();
    const availableDays = Array.isArray(body.availableDays)
      ? body.availableDays.map((value) => String(value).trim()).filter(Boolean)
      : [];
    const hireDate = String(body.hireDate || "").trim();

    if (!firstName || !lastName || !email || !password || !role) {
      return NextResponse.json(
        {
          success: false,
          error: "firstName, lastName, email, password, and role are required",
        },
        { status: 400 },
      );
    }

    if (role !== "doctor" && role !== "receptionist") {
      return NextResponse.json(
        { success: false, error: "role must be doctor or receptionist" },
        { status: 400 },
      );
    }

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { success: false, error: "Invalid email format" },
        { status: 400 },
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        {
          success: false,
          error: "Password must be at least 8 characters long",
        },
        { status: 400 },
      );
    }

    if (role === "doctor" && (!specialization || !licenseNumber)) {
      return NextResponse.json(
        {
          success: false,
          error: "specialization and licenseNumber are required for doctors",
        },
        { status: 400 },
      );
    }

    if (role === "doctor") {
      if (!/^\d{11}$/.test(phone)) {
        return NextResponse.json(
          {
            success: false,
            error: "Doctor phone must be exactly 11 digits",
          },
          { status: 400 },
        );
      }

      if (
        !/^\d{2}:\d{2}$/.test(scheduleStart) ||
        !/^\d{2}:\d{2}$/.test(scheduleEnd)
      ) {
        return NextResponse.json(
          {
            success: false,
            error: "scheduleStart and scheduleEnd are required for doctors",
          },
          { status: 400 },
        );
      }

      if (scheduleStart >= scheduleEnd) {
        return NextResponse.json(
          {
            success: false,
            error: "scheduleEnd must be later than scheduleStart",
          },
          { status: 400 },
        );
      }

      if (availableDays.length === 0) {
        return NextResponse.json(
          {
            success: false,
            error: "At least one available day is required for doctors",
          },
          { status: 400 },
        );
      }

      const hasInvalidDay = availableDays.some(
        (day) => !VALID_DAY_NAMES.has(day),
      );
      if (hasInvalidDay) {
        return NextResponse.json(
          {
            success: false,
            error: "availableDays contains invalid day values",
          },
          { status: 400 },
        );
      }
    }

    const adminSupabase = createAdminSupabaseClient();

    const { data: existingUser } = await adminSupabase
      .from("users")
      .select("user_id")
      .eq("email", email)
      .maybeSingle();

    if (existingUser) {
      return NextResponse.json(
        { success: false, error: "Email is already registered" },
        { status: 409 },
      );
    }

    const { data: authCreateData, error: authCreateError } =
      await adminSupabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          role,
          first_name: firstName,
          last_name: lastName,
        },
      });

    if (authCreateError || !authCreateData.user) {
      return NextResponse.json(
        {
          success: false,
          error: authCreateError?.message || "Failed to create auth account",
        },
        { status: 400 },
      );
    }

    const newUserId = authCreateData.user.id;
    const now = new Date().toISOString();

    const { data: insertedUser, error: userInsertError } = await adminSupabase
      .from("users")
      .insert({
        user_id: newUserId,
        email,
        password_hash: await bcrypt.hash(password, 12),
        role,
        is_active: true,
        is_admin_doctor: false,
        created_at: now,
        updated_at: now,
      })
      .select("display_id")
      .single();

    if (userInsertError) {
      await adminSupabase.auth.admin.deleteUser(newUserId);
      return NextResponse.json(
        {
          success: false,
          error: `Failed to create users row: ${userInsertError.message}`,
        },
        { status: 400 },
      );
    }

    let targetStaffDisplayId = "";

    if (role === "doctor") {
      const { data: insertedDoctor, error: doctorInsertError } =
        await adminSupabase
          .from("doctors")
          .insert({
            user_id: newUserId,
            first_name: firstName,
            last_name: lastName,
            phone,
            specialization,
            license_number: licenseNumber,
            schedule_start: `${scheduleStart}:00`,
            schedule_end: `${scheduleEnd}:00`,
            slot_duration: 30,
            available_days: availableDays,
            created_at: now,
            updated_at: now,
          })
          .select("display_id")
          .single();

      if (doctorInsertError) {
        await adminSupabase.from("users").delete().eq("user_id", newUserId);
        await adminSupabase.auth.admin.deleteUser(newUserId);
        return NextResponse.json(
          {
            success: false,
            error: `Failed to create doctor profile: ${doctorInsertError.message}`,
          },
          { status: 400 },
        );
      }

      targetStaffDisplayId = String(insertedDoctor?.display_id || "").trim();
    } else {
      const { data: insertedReceptionist, error: receptionistInsertError } =
        await adminSupabase
          .from("receptionists")
          .insert({
            user_id: newUserId,
            first_name: firstName,
            last_name: lastName,
            phone: phone || null,
            hire_date: hireDate || null,
            created_at: now,
            updated_at: now,
          })
          .select("display_id")
          .single();

      if (receptionistInsertError) {
        await adminSupabase.from("users").delete().eq("user_id", newUserId);
        await adminSupabase.auth.admin.deleteUser(newUserId);
        return NextResponse.json(
          {
            success: false,
            error: `Failed to create receptionist profile: ${receptionistInsertError.message}`,
          },
          { status: 400 },
        );
      }

      targetStaffDisplayId = String(
        insertedReceptionist?.display_id || "",
      ).trim();
    }

    await writeAuditLog(supabase, {
      action: "staff_account_created",
      entityType: "user",
      entityId: newUserId,
      summary: `${role} account created for ${firstName} ${lastName}`,
      actorUserId: user.id,
      actorRole: currentUser?.role || null,
      metadata: {
        targetUserId: newUserId,
        targetUserDisplayId: insertedUser?.display_id || null,
        targetStaffDisplayId: targetStaffDisplayId || null,
        doctorDisplayId:
          role === "doctor" ? targetStaffDisplayId || null : null,
        receptionistDisplayId:
          role === "receptionist" ? targetStaffDisplayId || null : null,
        targetRole: role,
        targetFirstName: firstName,
        targetLastName: lastName,
        targetName: `${firstName} ${lastName}`.trim(),
        targetEmail: email,
      },
    });

    return NextResponse.json({
      success: true,
      message: `${role} account created successfully`,
      user_id: newUserId,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to create staff account",
      },
      { status: 500 },
    );
  }
}
