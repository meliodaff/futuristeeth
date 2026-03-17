"use server";

import { cache } from "react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export async function loginWithEmail(email: string, password: string) {
  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { error: error.message };
  }

  const { data: sessionData } = await supabase.auth.getSession();

  console.log(sessionData);

  if (!data.user) {
    return { error: "Authentication failed" };
  }

  // Get user role from custom claims or database
  const { data: userData, error: userError } = await supabase
    .from("users")
    .select("role")
    .eq("user_id", data.user.id)
    .single();

  if (userError) {
    return { error: "Failed to fetch user data" };
  }

  // Return success with redirect URL instead of calling redirect()
  const role = userData?.role || "patient";
  let redirectUrl = "/patient/dashboard";

  if (role === "doctor") {
    redirectUrl = "/doctor/home";
  } else if (role === "receptionist") {
    redirectUrl = "/receptionist/dashboard";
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
