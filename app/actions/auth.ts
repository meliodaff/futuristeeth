"use server";

import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { cache } from "react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { sendPasswordResetEmail as sendPasswordResetEmailFromMailer } from "@/lib/email/mailer";
import { randomBytes } from "crypto";

const PASSWORD_RESET_EMAIL_COOLDOWN_MS = 60 * 1000;
const PASSWORD_RESET_EMAIL_SEND_TIMEOUT_MS = 10 * 1000;

export async function loginWithEmail(email: string, password: string) {
  const supabase = await createServerSupabaseClient();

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

  // Get user role and status from database
  const { data: roleData, error: roleError } = await supabase
    .from("users")
    .select("role, is_active")
    .eq("user_id", data.user.id)
    .single();

  if (roleError) {
    return { error: "Failed to fetch user data" };
  }

  if (roleData?.is_active === false) {
    await supabase.auth.signOut();
    return {
      error: "Your account is currently inactive. Please contact an administrator.",
    };
  }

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
    .select("*, doctors(*), receptionists(*)")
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

    // Enforce cooldown on the server so users cannot bypass it from the UI.
    const cooldownStart = new Date(
      Date.now() - PASSWORD_RESET_EMAIL_COOLDOWN_MS,
    ).toISOString();

    const { data: recentToken, error: recentTokenError } = await supabase
      .from("password_reset_tokens")
      .select("id")
      .eq("email", email)
      .eq("used", false)
      .gte("created_at", cooldownStart)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (recentTokenError) {
      console.error("Recent reset token lookup error:", recentTokenError);
      return { error: "Failed to process reset request" };
    }

    if (recentToken) {
      return {
        error:
          "A reset link was already sent recently. Please wait 1 minute before requesting another one.",
      };
    }

    // Generate reset token
    const token = randomBytes(16).toString("base64url");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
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
    const appBaseUrl =
      process.env.NODE_ENV === "production"
        ? "https://futuristeeth.vercel.app"
        : "http://localhost:3000";
    const resetUrl = `${appBaseUrl}/login/reset-password?token=${token}`;

    const emailSendPromise = sendPasswordResetEmailFromMailer(email, resetUrl)
      .then(() => ({ status: "sent" as const }))
      .catch((emailError) => ({ status: "failed" as const, emailError }));

    const emailSendOutcome = await Promise.race([
      emailSendPromise,
      new Promise<{ status: "timeout" }>((resolve) =>
        setTimeout(
          () => resolve({ status: "timeout" }),
          PASSWORD_RESET_EMAIL_SEND_TIMEOUT_MS,
        ),
      ),
    ]);

    if (emailSendOutcome.status === "failed") {
      console.error("Email sending error:", emailSendOutcome.emailError);
      return { error: "Failed to send reset email. Please try again." };
    }

    if (emailSendOutcome.status === "timeout") {
      console.warn(
        "Password reset email send is taking longer than expected; returning success to keep UI responsive.",
      );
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
 * Check if a reset token is valid and unused
 */
export async function checkResetTokenValidity(token: string) {
  const supabase = await createServerSupabaseClient();

  try {
    const normalizedToken = token.trim();

    // Check if token exists and is valid
    const { data: tokenData, error: tokenError } = await supabase
      .from("password_reset_tokens")
      .select("*")
      .eq("token", normalizedToken)
      .single();

    if (tokenError || !tokenData) {
      return { valid: false, reason: "invalid" };
    }

    // Check if token has already been used
    if (tokenData.used) {
      return { valid: false, reason: "already_used" };
    }

    // Check if token has expired
    if (new Date(tokenData.expires_at) < new Date()) {
      return { valid: false, reason: "expired" };
    }

    return { valid: true };
  } catch (error) {
    console.error("Token validity check error:", error);
    return { valid: false, reason: "error" };
  }
}

/**
 * Reset password using admin client to directly update Supabase Auth
 */
export async function resetPasswordWithToken(
  token: string,
  newPassword: string,
) {
  const supabase = await createServerSupabaseClient();
  const adminSupabase = createAdminSupabaseClient();

  try {
    const normalizedToken = token.trim();

    // 1. Verify reset token validity
    const { data: tokenData, error: tokenError } = await supabase
      .from("password_reset_tokens")
      .select("*")
      .eq("token", normalizedToken)
      .eq("used", false)
      .single();

    if (tokenError || !tokenData) {
      return { error: "Invalid or expired reset token" };
    }

    if (new Date(tokenData.expires_at) < new Date()) {
      return { error: "Invalid or expired reset token" };
    }

    // 2. Find the user in Supabase Auth
    const { data: listData, error: listError } =
      await adminSupabase.auth.admin.listUsers();

    if (listError) {
      console.error("listUsers error:", listError);
      return { error: "Failed to find user account" };
    }

    const tokenEmail = String(tokenData.email || "")
      .trim()
      .toLowerCase();
    const authUser = listData.users.find(
      (u) => (u.email || "").trim().toLowerCase() === tokenEmail,
    );
    if (!authUser) {
      return { error: "User not found" };
    }

    // 3. Directly update the password in Supabase Auth
    const { error: updateError } =
      await adminSupabase.auth.admin.updateUserById(authUser.id, {
        password: newPassword,
      });

    if (updateError) {
      console.error("Auth password update error:", updateError);
      return { error: "Failed to reset password. Please try again." };
    }

    // 4. Mark reset token as used
    await supabase
      .from("password_reset_tokens")
      .update({ used: true })
      .eq("id", tokenData.id);

    return {
      success: true,
      message:
        "Password reset successfully. Please sign in with your new password.",
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("Password reset error:", errorMessage);
    return { error: "Failed to reset password. Please try again." };
  }
}
