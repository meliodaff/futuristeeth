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

// ⚠️ Check your Supabase gender_type enum values and update this map to match exactly
function normalizeGender(gender: string): string {
  const map: Record<string, string> = {
    male: "male",
    female: "female",
    other: "other",
    "prefer not to say": "other",
  };
  return map[gender.toLowerCase()] ?? gender.toLowerCase();
}

function generateOtpCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export async function sendOtpEmailAction(email: string) {
  const supabase = await createServerSupabaseClient();

  try {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return { error: "Invalid email format" };
    }

    // Check if email already exists
    const { data: existingUser, error: checkError } = await supabase
      .from("users")
      .select("user_id")
      .eq("email", email)
      .single();

    if (!checkError && existingUser) {
      return {
        error: "Email already registered. Please login or use another email.",
      };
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
        error:
          emailResult.error || "Failed to send OTP email. Please try again.",
      };
    }

    return {
      success: true,
      message: `OTP sent to ${email}. Valid for 1 hour.`,
    };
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
      .single();

    if (fetchError || !otpRecord) {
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
 *
 * ✅ NO supabase.auth.signUp() — avoids email rate limits entirely
 * ✅ NO extra packages — uses built-in crypto.randomUUID()
 * ✅ Inserts directly into users + patients tables
 * ✅ Role is always "patient" for self-signup
 */
export async function createPatientAccountAction(
  formData: SignupFormData,
  email: string
) {
  const supabase = await createServerSupabaseClient();

  try {
    // Double-check email not already registered
    const { data: existingUser } = await supabase
      .from("users")
      .select("user_id")
      .eq("email", email)
      .single();

    if (existingUser) {
      return { error: "Email already registered" };
    }

    // Generate UUID using built-in Node.js crypto — no extra package needed
    const userId = crypto.randomUUID();
    const now = new Date().toISOString();

    // Step 1: Insert into users table
    const { error: userInsertError } = await supabase.from("users").insert({
      user_id: userId,
      email,
      password_hash: formData.password, // matches your existing data pattern
      role: "patient",                  // always patient on self-signup
      is_active: true,
      created_at: now,
      updated_at: now,
    });

    if (userInsertError) {
      console.error("❌ User insert error:", userInsertError);
      return {
        error: `Failed to create user record: ${userInsertError.message}`,
      };
    }

    // Step 2: Normalize gender to match DB enum
    const normalizedGender = normalizeGender(formData.gender);

    // Step 3: Insert into patients table linked via user_id
    const { data: patientData, error: patientInsertError } = await supabase
      .from("patients")
      .insert({
        user_id: userId,
        first_name: formData.firstName,
        last_name: formData.lastName,
        email,
        phone: formData.phone,
        date_of_birth: formData.dateOfBirth,
        gender: normalizedGender,
        address: formData.address,
        city: formData.city,
        province: formData.province,
        zip_code: formData.zipCode,
        facebook_link: "",  // ✅ required by DB, empty by default
        created_at: now,
        updated_at: now,
      })
      .select("patient_id")
      .single();

    if (patientInsertError) {
      console.error("❌ Patient insert error:", patientInsertError);
      // Cleanup users row if patients insert fails
      await supabase.from("users").delete().eq("user_id", userId);
      return {
        error: `Failed to create patient record: ${patientInsertError.message}`,
      };
    }

    console.log("✅ Patient account created:", {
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