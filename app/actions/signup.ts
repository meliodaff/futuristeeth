"use server";

import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";
import bcrypt from "bcryptjs";
import { sendOtpEmail } from "@/lib/email/mailer";
import { writeRoleNotifications } from "@/lib/data/notifications";

export interface SignupFormData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  dateOfBirth: string;
  gender: string;
  address: string;
  city: string;
  province: string;
  zipCode: string;
  facebookLink?: string;
}

function normalizeGender(gender: string): string {
  const map: Record<string, string> = {
    male: "male",
    female: "female",
    other: "other",
    "prefer not to say": "other",
    prefer_not_to_say: "other",
  };
  return map[gender.toLowerCase()] ?? gender.toLowerCase();
}

function generateOtpCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// ✅ Admin client using secret key
function createAdminClient() {
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey) {
    throw new Error("SUPABASE_SECRET_KEY is not set in environment variables");
  }
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    secretKey,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}

export async function sendOtpEmailAction(email: string) {
  const supabase = await createServerSupabaseClient();

  try {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return { error: "Invalid email format" };
    }

    // Check if email exists in users table
    const { data: existingUser, error: checkError } = await supabase
      .from("users")
      .select("user_id")
      .eq("email", email)
      .maybeSingle();

    if (existingUser) {
      return {
        error: "Email already registered. Please login or use another email.",
      };
    }

    // If there's a DB error or no user in DB, check auth system as fallback
    if (checkError) {
      console.error("Error checking existing email:", checkError);
      return { error: "Failed to verify email. Please try again." };
    }

    // Also check auth system - if auth user exists but DB record doesn't
    const adminClient = createAdminClient();
    try {
      const { data: authUsers } = await adminClient.auth.admin.listUsers();
      const authUserExists = authUsers.users.some(u => u.email === email);
      
      if (authUserExists) {
        return {
          error: "Email already registered. Please login or use another email.",
        };
      }
    } catch (authError) {
      console.error("Error checking auth users:", authError);
      // Continue anyway - auth error shouldn't block OTP sending
    }

    const otpCode = generateOtpCode();
    const createdAt = new Date();
    const expiresAt = new Date(createdAt.getTime() + 60 * 60 * 1000);

    const { error: insertError } = await supabase.from("otp_codes").insert({
      email,
      code: otpCode,
      created_at: createdAt.toISOString(),
      expires_at: expiresAt.toISOString(),
      is_used: false,
      attempt_count: 0,
    });

    if (insertError) {
      console.error("❌ OTP insert error:", insertError);
      return { error: "Failed to generate OTP. Please try again." };
    }

    const emailResult = await sendOtpEmail(email, otpCode, 60);

    if (!emailResult.success) {
      await supabase
        .from("otp_codes")
        .delete()
        .eq("email", email)
        .eq("code", otpCode);
      return {
        error: emailResult.error || "Failed to send OTP email. Please try again.",
      };
    }

    return { success: true, message: `OTP sent to ${email}. Valid for 1 hour.` };
  } catch (error) {
    console.error("❌ Send OTP error:", error);
    return { error: "Something went wrong. Please try again." };
  }
}

export async function verifyOtpAction(email: string, code: string) {
  const supabase = await createServerSupabaseClient();

  try {
    if (!email || !code || code.length !== 6) {
      return { error: "Invalid OTP format" };
    }

    const { data: otpRecord, error: fetchError } = await supabase
      .from("otp_codes")
      .select("*")
      .eq("email", email)
      .eq("code", code)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (fetchError || !otpRecord) {
      const { data: anyOtp } = await supabase
        .from("otp_codes")
        .select("otp_id, attempt_count")
        .eq("email", email)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (anyOtp) {
        await supabase
          .from("otp_codes")
          .update({ attempt_count: anyOtp.attempt_count + 1 })
          .eq("otp_id", anyOtp.otp_id);
      }

      return { error: "Invalid OTP code" };
    }

    if (otpRecord.is_used) {
      return { error: "OTP already used" };
    }

    const now = new Date();
    const expiryTime = new Date(otpRecord.expires_at);
    if (now > expiryTime) {
      return { error: "OTP expired. Please request a new one." };
    }

    if (otpRecord.attempt_count >= 3) {
      return { error: "Too many failed attempts. Please request a new OTP." };
    }

    const { error: updateError } = await supabase
      .from("otp_codes")
      .update({ is_used: true })
      .eq("otp_id", otpRecord.otp_id);

    if (updateError) {
      return { error: "Failed to verify OTP. Please try again." };
    }

    return { success: true, message: "OTP verified successfully" };
  } catch (error) {
    console.error("Verify OTP error:", error);
    return { error: "Something went wrong. Please try again." };
  }
}

/**
 * Creates patient account after OTP verification.
 * ✅ Uses admin client with secret key to create auth user with email already confirmed
 * ✅ OTP already verified email — no need for Supabase email confirmation
 */
export async function createPatientAccountAction(
  formData: SignupFormData,
  email: string
) {
  const supabase = await createServerSupabaseClient();

  try {
    const normalizedDateOfBirth = String(formData.dateOfBirth || "").trim();
    const parsedDateOfBirth = new Date(`${normalizedDateOfBirth}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (!normalizedDateOfBirth) {
      return { error: "Date of birth is required" };
    }

    if (Number.isNaN(parsedDateOfBirth.getTime())) {
      return { error: "Please enter a valid date of birth" };
    }

    if (parsedDateOfBirth > today) {
      return { error: "Date of birth cannot be in the future" };
    }

    // Double-check email not already registered in users table
    const { data: existingUser } = await supabase
      .from("users")
      .select("user_id")
      .eq("email", email)
      .maybeSingle();

    if (existingUser) {
      return { error: "Email already registered" };
    }

    // Also check auth system to catch orphaned auth users
    const adminClient = createAdminClient();
    try {
      const { data: authUsers } = await adminClient.auth.admin.listUsers();
      const authUserExists = authUsers.users.some(u => u.email === email);
      
      if (authUserExists) {
        // Auth user exists but no DB record - this is an orphaned account
        console.warn("Orphaned auth user found for email:", email);
        return { 
          error: "Email already registered. Please login or contact support if you can't access your account." 
        };
      }
    } catch (authCheckError) {
      console.error("Error checking auth users:", authCheckError);
      // Continue anyway - auth check shouldn't completely block account creation
    }

    // ✅ Use admin client to create auth user with email_confirm: true
    const { data: authData, error: authError } =
      await adminClient.auth.admin.createUser({
        email,
        password: formData.password,
        email_confirm: true, // ✅ OTP already verified — mark as confirmed
        user_metadata: {
          role: "patient",
          first_name: formData.firstName,
          last_name: formData.lastName,
        },
      });

    if (authError) {
      console.error("❌ Auth admin createUser error:", authError);
      // Check if it's a duplicate email error
      if (authError.message?.includes("duplicate") || authError.message?.includes("already exists")) {
        return { error: "Email already registered. Please login or use another email." };
      }
      return { error: `Authentication setup failed: ${authError.message}` };
    }

    if (!authData.user) {
      return { error: "Failed to create auth account" };
    }

    const userId = authData.user.id;
    const now = new Date().toISOString();

    let phone = formData.phone;
    if (phone.startsWith("+63")) {
      phone = "0" + phone.slice(3);
    }

    const { error: userInsertError } = await supabase.from("users").insert({
      user_id: userId,
      email,
      password_hash: await bcrypt.hash(formData.password, 12),
      role: "patient",
      is_active: true,
      created_at: now,
      updated_at: now,
    });

    if (userInsertError) {
      console.error("❌ User insert error:", userInsertError);
      await adminClient.auth.admin.deleteUser(userId);
      return { error: `Failed to create user record: ${userInsertError.message}` };
    }

    const normalizedGender = normalizeGender(formData.gender);

    const { data: patientData, error: patientInsertError } = await supabase
      .from("patients")
      .insert({
        user_id: userId,
        first_name: formData.firstName,
        last_name: formData.lastName,
        email,
        phone,
        date_of_birth: normalizedDateOfBirth,
        gender: normalizedGender,
        address: formData.address,
        city: formData.city,
        province: formData.province,
        zip_code: formData.zipCode,
        facebook_link: formData.facebookLink?.trim() || "",
        created_at: now,
        updated_at: now,
      })
      .select("patient_id")
      .single();

    if (patientInsertError) {
      console.error("❌ Patient insert error:", patientInsertError);
      await supabase.from("users").delete().eq("user_id", userId);
      await adminClient.auth.admin.deleteUser(userId);
      return { error: `Failed to create patient record: ${patientInsertError.message}` };
    }

    console.log("✅ Patient account created and confirmed:", {
      userId,
      patientId: patientData.patient_id,
    });

    return {
      success: true,
      message: "Account created successfully",
      userId,
      patientId: patientData.patient_id,
    };
  } catch (error) {
    console.error("❌ Create account error:", error);
    return { error: "Something went wrong. Please try again." };
  }
}

/**
 * Server-side sign-in after account creation
 * ✅ Ensures proper session management on the server
 */
export async function signInAfterSignupAction(email: string, password: string) {
  const supabase = await createServerSupabaseClient();

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      console.error("❌ Sign-in error:", error);
      return { error: error.message };
    }

    if (!data.session) {
      console.error("❌ No session returned after sign-in");
      return { error: "Failed to establish session" };
    }

    console.log("✅ User signed in successfully:", email);
    return { success: true, message: "Signed in successfully" };
  } catch (error) {
    console.error("❌ Sign-in process error:", error);
    return { error: "Something went wrong during sign-in. Please try again." };
  }
}
