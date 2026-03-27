"use server";

import { createServerSupabaseClient } from "@/lib/supabase/server";
import { sendOtpEmail } from "@/lib/email/mailer";
import crypto from "crypto";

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
}

/**
 * Generates a random 6-digit OTP code
 */
function generateOtpCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * Sends OTP to patient email
 * Returns error if email already registered or OTP send fails
 */
export async function sendOtpEmailAction(email: string) {
  const supabase = await createServerSupabaseClient();

  try {
    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return { error: "Invalid email format" };
    }

    // Check if email already exists in users table
    const { data: existingUser, error: checkError } = await supabase
      .from("users")
      .select("user_id")
      .eq("email", email)
      .single();

    if (!checkError && existingUser) {
      return { error: "Email already registered. Please login or use another email." };
    }

    // Generate OTP code
    const otpCode = generateOtpCode();
    const createdAt = new Date();
    const expiresAt = new Date(createdAt.getTime() + 60 * 60 * 1000); // 1 hour from now

    console.log(`📧 Generating OTP for ${email}...`);

    // Insert OTP record into database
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
      if (insertError.message.includes("relation") || insertError.message.includes("does not exist")) {
        return {
          error:
            "OTP system not yet configured. Please ask administrator to create otp_codes table.",
        };
      }
      return { error: "Failed to generate OTP. Please try again." };
    }

    console.log(`✓ OTP ${otpCode} stored in database for ${email}`);

    // Send OTP via email
    const emailResult = await sendOtpEmail(email, otpCode, 60);

    if (!emailResult.success) {
      console.error("❌ Email send failed:", emailResult.error);
      // Delete the OTP record if email fails
      await supabase
        .from("otp_codes")
        .delete()
        .eq("email", email)
        .eq("code", otpCode);
      return {
        error: emailResult.error || "Failed to send OTP email. Please try again.",
      };
    }

    console.log(`✅ OTP email sent successfully to ${email}`);

    return {
      success: true,
      message: `OTP sent to ${email}. Valid for 1 hour.`,
    };
  } catch (error) {
    console.error("❌ Send OTP error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";

    if (errorMessage.includes("otp_codes")) {
      return {
        error:
          "OTP system not configured. Contact administrator to set up otp_codes table.",
      };
    }

    return { error: "Something went wrong. Please try again." };
  }
}

/**
 * Verifies OTP code
 * Returns error if OTP expired, invalid, or already used
 */
export async function verifyOtpAction(email: string, code: string) {
  const supabase = await createServerSupabaseClient();

  try {
    // Validate inputs
    if (!email || !code || code.length !== 6) {
      return { error: "Invalid OTP format" };
    }

    // Find OTP record
    const { data: otpRecord, error: fetchError } = await supabase
      .from("otp_codes")
      .select("*")
      .eq("email", email)
      .eq("code", code)
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (fetchError || !otpRecord) {
      // Increment attempt count on invalid code
      const { data: anyOtp } = await supabase
        .from("otp_codes")
        .select("otp_id, attempt_count")
        .eq("email", email)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      if (anyOtp) {
        await supabase
          .from("otp_codes")
          .update({ attempt_count: anyOtp.attempt_count + 1 })
          .eq("otp_id", anyOtp.otp_id);
      }

      return { error: "Invalid OTP code" };
    }

    // Check if OTP already used
    if (otpRecord.is_used) {
      return { error: "OTP already used" };
    }

    // Check if OTP expired
    const now = new Date();
    const expiryTime = new Date(otpRecord.expires_at);
    if (now > expiryTime) {
      return { error: "OTP expired. Please request a new one." };
    }

    // Check brute-force attempt limit (3 attempts)
    if (otpRecord.attempt_count >= 3) {
      return { error: "Too many failed attempts. Please request a new OTP." };
    }

    // Mark OTP as used
    const { error: updateError } = await supabase
      .from("otp_codes")
      .update({ is_used: true })
      .eq("otp_id", otpRecord.otp_id);

    if (updateError) {
      console.error("OTP update error:", updateError);
      return { error: "Failed to verify OTP. Please try again." };
    }

    return { success: true, message: "OTP verified successfully" };
  } catch (error) {
    console.error("Verify OTP error:", error);
    return { error: "Something went wrong. Please try again." };
  }
}

/**
 * Creates patient account after OTP verification
 * Creates user in Supabase Auth, users table, and patients table
 * Ensures user_id relationship between tables
 */
export async function createPatientAccountAction(
  formData: SignupFormData,
  email: string,
) {
  const supabase = await createServerSupabaseClient();

  try {
    // Check if email already registered (double-check)
    const { data: existingUser } = await supabase
      .from("users")
      .select("user_id")
      .eq("email", email)
      .single();

    if (existingUser) {
      return { error: "Email already registered" };
    }

    // Create user in Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password: formData.password,
    });

    if (authError || !authData.user) {
      console.error("Auth signup error:", authError);
      return { error: authError?.message || "Failed to create account" };
    }

    const userId = authData.user.id;

    // Create user record in users table
    const { error: userInsertError } = await supabase.from("users").insert({
      user_id: userId,
      email,
      role: "patient",
      is_active: true,
      created_at: new Date().toISOString(),
    });

    if (userInsertError) {
      console.error("User insert error:", userInsertError);
      // Cleanup: delete auth user if DB insert fails
      await supabase.auth.admin.deleteUser(userId);
      return { error: "Failed to create user record" };
    }

    // Create patient record linked to user via user_id
    const { data: patientData, error: patientInsertError } = await supabase
      .from("patients")
      .insert({
        user_id: userId, // FK relationship
        first_name: formData.firstName,
        last_name: formData.lastName,
        email,
        phone: formData.phone,
        date_of_birth: formData.dateOfBirth,
        gender: formData.gender,
        address: formData.address,
        city: formData.city,
        province: formData.province,
        zip_code: formData.zipCode,
        created_at: new Date().toISOString(),
      })
      .select("patient_id")
      .single();

    if (patientInsertError) {
      console.error("Patient insert error:", patientInsertError);
      // Cleanup: delete user if patient insert fails
      await supabase.from("users").delete().eq("user_id", userId);
      await supabase.auth.admin.deleteUser(userId);
      return { error: "Failed to create patient record" };
    }

    return {
      success: true,
      message: "Account created successfully",
      userId,
      patientId: patientData.patient_id,
    };
  } catch (error) {
    console.error("Create account error:", error);
    return { error: "Something went wrong. Please try again." };
  }
}
