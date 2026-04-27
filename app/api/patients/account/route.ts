import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { writeRoleNotifications } from "@/lib/data/notifications";

type CreatePatientAccountPayload = {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  gender?: string;
  address?: string;
  city?: string;
  province?: string;
  zipCode?: string;
  facebookLink?: string;
  password?: string;
};

type InsertedPatientRow = {
  patient_id: string;
  display_id: string | null;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  created_at: string | null;
};

const GENDER_MAP: Record<string, "male" | "female" | "other"> = {
  male: "male",
  m: "male",
  female: "female",
  f: "female",
  other: "other",
};

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isElevenDigitPhone(value: string) {
  return /^\d{11}$/.test(value);
}

function normalizeGender(input: string) {
  const value = input.trim().toLowerCase();
  return GENDER_MAP[value] ?? "other";
}

function buildDefaultPasswordFromSurname(lastName: string) {
  const normalizedLastName = lastName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  const safeSurname = normalizedLastName || "patient";
  const capitalizedSurname =
    safeSurname.charAt(0).toUpperCase() + safeSurname.slice(1);

  return `${capitalizedSurname}@futuristeeth`;
}

function getCustomPasswordValidationError(password: string) {
  if (password.length < 8) {
    return "Password must be at least 8 characters long.";
  }

  if (!/[A-Z]/.test(password)) {
    return "Password must contain at least one uppercase letter.";
  }

  if (!/[a-z]/.test(password)) {
    return "Password must contain at least one lowercase letter.";
  }

  if (!/[0-9]/.test(password)) {
    return "Password must contain at least one number.";
  }

  return null;
}

async function tryInsertPatientWithFallbackColumns({
  adminSupabase,
  payload,
}: {
  adminSupabase: ReturnType<typeof createAdminSupabaseClient>;
  payload: Record<string, unknown>;
}) {
  const withAllColumns = payload;

  const withoutRegisteredById = { ...payload };
  delete withoutRegisteredById.registered_by_id;

  const withoutRegisteredBy = { ...payload };
  delete withoutRegisteredBy.registered_by;

  const variants = [withAllColumns, withoutRegisteredById, withoutRegisteredBy];

  let lastError: { message: string; code?: string | null } | null = null;

  for (const variant of variants) {
    const { data, error } = await adminSupabase
      .from("patients")
      .insert(variant)
      .select(
        "patient_id, display_id, first_name, last_name, email, phone, created_at",
      )
      .single();

    if (!error) {
      return {
        data: data as InsertedPatientRow,
        error: null,
      };
    }

    lastError = { message: error.message, code: error.code };

    if (error.code !== "42703" && error.code !== "PGRST204") {
      break;
    }
  }

  return {
    data: null,
    error: lastError,
  };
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

    const { data: currentUser, error: currentUserError } = await supabase
      .from("users")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (currentUserError) {
      return NextResponse.json(
        { success: false, error: currentUserError.message },
        { status: 400 },
      );
    }

    if (!["doctor", "receptionist"].includes(String(currentUser?.role))) {
      return NextResponse.json(
        {
          success: false,
          error: "Only doctors or receptionists can create patient accounts.",
        },
        { status: 403 },
      );
    }

    const body = (await request.json()) as CreatePatientAccountPayload;

    const firstName = String(body.firstName || "").trim();
    const lastName = String(body.lastName || "").trim();
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    const phone = String(body.phone || "").trim();
    const dateOfBirth = String(body.dateOfBirth || "").trim();
    const gender = normalizeGender(String(body.gender || "other"));
    const address = String(body.address || "").trim();
    const city = String(body.city || "").trim();
    const province = String(body.province || "").trim();
    const zipCode = String(body.zipCode || "").trim();
    const facebookLink = String(body.facebookLink || "").trim();
    const customPassword = String(body.password || "").trim();
    const useDefaultPassword = customPassword.length === 0;
    const plainPassword = useDefaultPassword
      ? buildDefaultPasswordFromSurname(lastName)
      : customPassword;

    if (!firstName || !lastName || !email || !phone || !dateOfBirth) {
      return NextResponse.json(
        {
          success: false,
          error:
            "firstName, lastName, email, phone, and dateOfBirth are required.",
        },
        { status: 400 },
      );
    }

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { success: false, error: "Invalid email format." },
        { status: 400 },
      );
    }

    if (!isElevenDigitPhone(phone)) {
      return NextResponse.json(
        {
          success: false,
          error: "Phone number must be exactly 11 digits.",
        },
        { status: 400 },
      );
    }

    if (useDefaultPassword && plainPassword.length < 8) {
      return NextResponse.json(
        { success: false, error: "Password must be at least 8 characters." },
        { status: 400 },
      );
    }

    if (!useDefaultPassword) {
      const passwordValidationError =
        getCustomPasswordValidationError(customPassword);

      if (passwordValidationError) {
        return NextResponse.json(
          { success: false, error: passwordValidationError },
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
        { success: false, error: "Email is already registered." },
        { status: 409 },
      );
    }

    const { data: authCreateData, error: authCreateError } =
      await adminSupabase.auth.admin.createUser({
        email,
        password: plainPassword,
        // Staff-created patient accounts should skip email verification.
        email_confirm: true,
        user_metadata: {
          role: "patient",
          first_name: firstName,
          last_name: lastName,
        },
      });

    if (authCreateError || !authCreateData.user) {
      return NextResponse.json(
        {
          success: false,
          error: authCreateError?.message || "Failed to create auth account.",
        },
        { status: 400 },
      );
    }

    const newUserId = authCreateData.user.id;
    const now = new Date().toISOString();

    const { error: userInsertError } = await adminSupabase
      .from("users")
      .insert({
        user_id: newUserId,
        email,
        password_hash: await bcrypt.hash(plainPassword, 12),
        role: "patient",
        is_active: true,
        created_at: now,
        updated_at: now,
      });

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

    const registrarUserId = user.id;

    const patientInsertPayload: Record<string, unknown> = {
      user_id: newUserId,
      first_name: firstName,
      last_name: lastName,
      email,
      phone,
      date_of_birth: dateOfBirth,
      gender,
      address,
      city,
      province,
      zip_code: zipCode,
      facebook_link: facebookLink || "",
      registered_by: registrarUserId,
      registered_by_id: registrarUserId,
      created_at: now,
      updated_at: now,
    };

    const { data: patientData, error: patientInsertError } =
      await tryInsertPatientWithFallbackColumns({
        adminSupabase,
        payload: patientInsertPayload,
      });

    if (patientInsertError) {
      await adminSupabase.from("users").delete().eq("user_id", newUserId);
      await adminSupabase.auth.admin.deleteUser(newUserId);

      return NextResponse.json(
        {
          success: false,
          error: `Failed to create patient profile: ${patientInsertError.message}`,
        },
        { status: 400 },
      );
    }

    if (patientData?.patient_id) {
      const patientDisplayId = String(patientData.display_id || "").trim();
      const patientLabel = patientDisplayId
        ? `${firstName} ${lastName} (${patientDisplayId})`
        : `${firstName} ${lastName}`;

      await Promise.all([
        writeRoleNotifications(supabase, {
          role: "receptionist",
          type: "new_patient",
          title: "New Patient Registered",
          message: `A new patient account was created: ${patientLabel}.`,
          relatedId: patientData.patient_id,
          relatedType: "patient",
          excludeUserId: user.id,
        }),
        writeRoleNotifications(supabase, {
          role: "doctor",
          type: "new_patient",
          title: "New Patient Registered",
          message: `A new patient account was created: ${patientLabel}.`,
          relatedId: patientData.patient_id,
          relatedType: "patient",
          excludeUserId: user.id,
        }),
      ]);
    }

    return NextResponse.json({
      success: true,
      message: "Patient account created successfully.",
      patient: patientData,
      generatedPassword: useDefaultPassword ? plainPassword : null,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to create patient account.",
      },
      { status: 500 },
    );
  }
}
