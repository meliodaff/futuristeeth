"use server";

import { cache } from "react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import bcryptjs from "bcryptjs";
import { sendPasswordResetEmail as sendPasswordResetEmailFromMailer } from "@/lib/email/mailer";
import { randomBytes } from "crypto";

export async function loginWithEmail(email: string, password: string) {
  const supabase = await createServerSupabaseClient();

  try {
    // First, check for pending password reset in users table
    const { data: userData, error: userError } = await supabase
      .from("users")
      .select("user_id, pending_password, pending_password_expires_at")
      .eq("email", email)
      .single();

    if (!userError && userData) {
      // Check if there's a pending password reset
      if (
        userData.pending_password &&
        userData.pending_password_expires_at &&
        new Date(userData.pending_password_expires_at) > new Date()
      ) {
        // Validate password against pending password hash
        const isPasswordValid = await bcryptjs.compare(
          password,
          userData.pending_password
        );

        if (isPasswordValid) {
          // Clear pending password and allow login
          await supabase
            .from("users")
            .update({
              pending_password: null,
              pending_password_expires_at: null,
            })
            .eq("user_id", userData.user_id);

          // Get user role for redirect
          const { data: roleData } = await supabase
            .from("users")
            .select("role")
            .eq("user_id", userData.user_id)
            .single();

          const role = roleData?.role || "patient";
          let redirectUrl = "/patient/home";
          if (role === "doctor") redirectUrl = "/doctor/home";
          else if (role === "receptionist") redirectUrl = "/receptionist/home";

          return { success: true, redirectUrl };
        }
      }
    }
  } catch (err) {
    console.error("Error checking pending password:", err);
    // Continue with normal auth flow
  }

  // Normal Supabase authentication flow
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { error: error.message };
  }

  if (!data.user) {
    return { error: "Authentication failed" };
  }

  // Get user role from custom claims or database
  const { data: roleData, error: roleError } = await supabase
    .from("users")
    .select("role")
    .eq("user_id", data.user.id)
    .single();

  if (roleError) {
    return { error: "Failed to fetch user data" };
  }

  // Return success with redirect URL
  const role = roleData?.role || "patient";
  let redirectUrl = "/patient/home";

  if (role === "doctor") {
    redirectUrl = "/doctor/home";
  } else if (role === "receptionist") {
    redirectUrl = "/receptionist/home";
  }

  return { success: true, redirectUrl };
}

export async function logoutUser() {
  const supabase = await createServerSupabaseClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export const getCurrentUser = cache(async () => {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  // Fetch additional user data
  const { data: userData } = await supabase
    .from("users")
    .select("*, doctors(*)")
    .eq("user_id", user.id)
    .single();

  return {
    ...user,
    ...userData,
  };
});

export async function signUpWithEmail(
  email: string,
  password: string,
  role: "patient" | "doctor" | "receptionist" = "patient",
) {
  const supabase = await createServerSupabaseClient();

  // Sign up with Supabase Auth
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email,
    password,
  });

  if (authError) {
    return { error: authError.message };
  }

  if (!authData.user) {
    return { error: "Sign up failed" };
  }

  // Create user record in users table
  const { error: dbError } = await supabase.from("users").insert({
    user_id: authData.user.id,
    email,
    role,
    created_at: new Date().toISOString(),
  });

  if (dbError) {
    return { error: dbError.message };
  }

  return { success: true, user: authData.user };
}

/**
 * Send password reset email with token
 */
export async function sendPasswordResetEmail(email: string) {
  const supabase = await createServerSupabaseClient();

  try {
    // Verify user exists
    const { data: userData, error: userError } = await supabase
      .from("users")
      .select("user_id")
      .eq("email", email)
      .single();

    if (userError || !userData) {
      return { error: "Email not found in our system" };
    }

    // Generate reset token
    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    // Store token in password_reset_tokens table
    const { error: tokenError } = await supabase
      .from("password_reset_tokens")
      .insert({
        email,
        token,
        expires_at: expiresAt,
        used: false,
      });

    if (tokenError) {
      console.error("Token storage error:", tokenError);
      return { error: "Failed to process reset request" };
    }

    // Send email with reset link
    const resetUrl = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/login/reset-password?token=${token}&email=${encodeURIComponent(email)}`;

    try {
      await sendPasswordResetEmailFromMailer(email, resetUrl);
    } catch (emailError) {
      console.error("Email sending error:", emailError);
      return { error: "Failed to send reset email. Please try again." };
    }

    return {
      success: true,
      message: "Password reset link sent to your email",
    };
  } catch (error) {
    console.error("Password reset email error:", error);
    return { error: "Failed to send reset email. Please try again." };
  }
}

/**
 * Verify reset token and store pending password reset
 *
 * This approach stores the new password hash in the users table temporarily.
 * On next login, if the user enters the new password, it's accepted and the
 * pending password is cleared. This works without needing service role key.
 */
export async function resetPasswordWithToken(
  email: string,
  token: string,
  newPassword: string,
) {
  const supabase = await createServerSupabaseClient();

  try {
    // 1. Verify reset token validity
    const { data: tokenData, error: tokenError } = await supabase
      .from("password_reset_tokens")
      .select("*")
      .eq("token", token)
      .eq("email", email)
      .eq("used", false)
      .single();

    if (tokenError || !tokenData) {
      return { error: "Invalid or expired reset token" };
    }

    // 2. Check if token is expired
    if (new Date(tokenData.expires_at) < new Date()) {
      return { error: "Reset link has expired. Please request a new one." };
    }

    // 3. Verify user exists
    const { data: userData, error: userError } = await supabase
      .from("users")
      .select("user_id")
      .eq("email", email)
      .single();

    if (userError || !userData) {
      return { error: "User not found" };
    }

    // 4. Hash the new password
    const hashedPassword = await bcryptjs.hash(newPassword, 10);

    // 5. Store the pending password reset in users table
    // Set expiration to 24 hours from now
    const pendingPasswordExpiresAt = new Date(
      Date.now() + 24 * 60 * 60 * 1000
    ).toISOString();

    const { error: updateError } = await supabase
      .from("users")
      .update({
        pending_password: hashedPassword,
        pending_password_expires_at: pendingPasswordExpiresAt,
      })
      .eq("user_id", userData.user_id);

    if (updateError) {
      console.error("Failed to store pending password:", updateError);
      return { error: "Failed to reset password. Please try again." };
    }

    // 6. Mark reset token as used
    const { error: tokenUpdateError } = await supabase
      .from("password_reset_tokens")
      .update({ used: true })
      .eq("id", tokenData.id);

    if (tokenUpdateError) {
      console.error("Token update error:", tokenUpdateError);
      return { error: "Failed to complete password reset. Please try again." };
    }

    return {
      success: true,
      message: "Password reset successfully. Please sign in with your new password.",
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("Password reset error:", errorMessage);
    return { error: "Failed to reset password. Please try again." };
  }
}
