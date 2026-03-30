import { testEmailConnection } from "@/lib/email/mailer";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

/**
 * Test endpoint to verify OTP system configuration
 * GET /api/test-otp-setup
 */
export async function GET() {
  try {
    console.log("\n🔍 Testing OTP Setup Configuration...\n");

    // Test 1: Email Configuration
    console.log("1️⃣  Testing Email Service...");
    const emailTest = await testEmailConnection();

    if (!emailTest.success) {
      return NextResponse.json({
        success: false,
        step: "email_configuration",
        status: "❌ FAILED",
        details: emailTest,
        instructions: [
          "1. Go to https://myaccount.google.com",
          "2. Click Security in left menu",
          "3. Enable 2-Step Verification if not enabled",
          "4. Scroll to 'App passwords'",
          "5. Select 'Mail' and 'Windows Computer'",
          "6. Copy the 16-character password",
          "7. Add to .env.local: GMAIL_USER and GMAIL_PASSWORD",
        ],
      });
    }

    console.log("✅ Email service configured correctly\n");

    // Test 2: OTP Table Configuration
    console.log("2️⃣  Testing OTP Table in Supabase...");

    const supabase = await createServerSupabaseClient();

    const { data: otpData, error: otpError } = await supabase
      .from("otp_codes")
      .select("count(*)", { count: "exact", head: true });

    if (otpError) {
      console.error("❌ OTP table error:", otpError);

      return NextResponse.json({
        success: false,
        step: "otp_table_configuration",
        status: "❌ FAILED",
        error: otpError.message,
        instructions: [
          "1. Go to Supabase SQL Editor",
          "2. Copy the SQL from: sql/create_otp_codes_table.sql",
          "3. Paste and execute it in Supabase",
          "4. Wait for table creation to complete",
          "5. Refresh this page",
        ],
      });
    }

    console.log("✅ OTP table configured correctly\n");

    // All tests passed
    return NextResponse.json({
      success: true,
      status: "✅ ALL SYSTEMS GO!",
      checks: [
        {
          name: "Gmail Configuration",
          status: "✅ PASS",
          email: emailTest.email,
        },
        {
          name: "OTP Database Table",
          status: "✅ PASS",
          message: "otp_codes table is ready",
        },
      ],
      nextSteps: [
        "✓ Visit http://localhost:3000/signup",
        "✓ Fill in all required fields",
        "✓ Click 'Send OTP'",
        "✓ Check your email for the OTP code",
        "✓ Enter the 6-digit code to verify",
      ],
    });
  } catch (error) {
    console.error("❌ Setup test error:", error);

    return NextResponse.json({
      success: false,
      status: "❌ ERROR",
      error: error instanceof Error ? error.message : "Unknown error",
      debug: {
        timestamp: new Date().toISOString(),
        environment: {
          hasGmailUser: !!process.env.GMAIL_USER,
          hasGmailPassword: !!process.env.GMAIL_PASSWORD,
        },
      },
    });
  }
}
