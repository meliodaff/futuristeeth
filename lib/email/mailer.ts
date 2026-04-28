import nodemailer from "nodemailer";

// Create transporter with improved configuration
const createTransporter = () => {
  const gmailUser = process.env.GMAIL_USER;
  const gmailPassword = process.env.GMAIL_PASSWORD;

  if (!gmailUser || !gmailPassword) {
    console.error("❌ Gmail credentials not configured in .env.local");
    console.error("   Missing:", {
      GMAIL_USER: !gmailUser ? "❌ NOT SET" : "✓ SET",
      GMAIL_PASSWORD: !gmailPassword ? "❌ NOT SET" : "✓ SET",
    });
  }

  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: gmailUser,
      // Remove spaces from app password (Gmail app passwords have spaces for readability)
      pass: gmailPassword?.replace(/\s+/g, "") || "",
    },
  });
};

// Initialize transporter
const transporter = createTransporter();

/**
 * Sends OTP email to patient
 */
export async function sendOtpEmail(
  recipientEmail: string,
  otpCode: string,
  expiryMinutes: number = 60,
) {
  try {
    // Validate environment variables
    if (!process.env.GMAIL_USER || !process.env.GMAIL_PASSWORD) {
      throw new Error(
        "Email service not configured. Please set GMAIL_USER and GMAIL_PASSWORD in .env.local",
      );
    }

    const mailOptions = {
      from: `Futuristeeth <${process.env.GMAIL_USER}>`,
      to: recipientEmail,
      subject: "Your Futuristeeth OTP Code - Patient Signup",
      html: `
        <!DOCTYPE html>
        <html lang="en">
          <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
              body {
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                background-color: #f5f5f5;
                margin: 0;
                padding: 20px;
              }
              .container {
                max-width: 600px;
                margin: 0 auto;
                background-color: white;
                border-radius: 12px;
                overflow: hidden;
                box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
              }
              .header {
                background: linear-gradient(135deg, #0d6b6b 0%, #14b8a6 100%);
                color: white;
                padding: 30px;
                text-align: center;
              }
              .header h1 {
                margin: 0;
                font-size: 28px;
                font-weight: bold;
              }
              .header p {
                margin: 5px 0 0 0;
                opacity: 0.9;
                font-size: 14px;
              }
              .content {
                padding: 40px 30px;
              }
              .greeting {
                font-size: 16px;
                color: #333;
                margin-bottom: 20px;
              }
              .otp-section {
                padding: 25px;
                text-align: center;
                margin: 30px 0;
              }
              .otp-label {
                font-size: 12px;
                color: black;
                font-weight: 600;
                text-transform: uppercase;
                letter-spacing: 1px;
                margin-bottom: 10px;
              }
              .otp-code {
                font-size: 48px;
                font-weight: bold;
                color: black;
                font-family: 'Courier New', monospace;
                letter-spacing: 8px;
                margin: 0;
                padding: 15px;
                display: inline-block;
              }
              .expiry {
                font-size: 14px;
                color: #333;
                margin-top: 15px;
              }
              .instructions {
                background-color: #fef3c7;
                border-left: 4px solid #f59e0b;
                padding: 15px;
                border-radius: 4px;
                margin: 25px 0;
                font-size: 14px;
                color: #333;
              }
              .instructions ol {
                margin: 10px 0;
                padding-left: 20px;
              }
              .instructions li {
                margin: 5px 0;
              }
              .security-note {
                font-size: 12px;
                color: #666;
                background-color: #f9fafb;
                padding: 15px;
                border-radius: 4px;
                margin-top: 25px;
              }
              .security-note ul {
                margin: 10px 0;
                padding-left: 20px;
              }
              .security-note li {
                margin: 5px 0;
              }
              .footer {
                background-color: #f9fafb;
                padding: 20px 30px;
                text-align: center;
                font-size: 12px;
                color: #666;
                border-top: 1px solid #e5e7eb;
              }
              .footer p {
                margin: 5px 0;
              }
              a {
                color: #10b981;
                text-decoration: none;
              }
              a:hover {
                text-decoration: underline;
              }
            </style>
          </head>
          <body>
            <div class="container">
              <!-- Header -->
              <div class="header">
                <h1>🦷 Futuristeeth</h1>
                <p>Your Smile, Our Priority</p>
              </div>

              <!-- Content -->
              <div class="content">
                <p class="greeting">
                  Welcome to Futuristeeth! 👋
                </p>

                <p>
                  Thank you for signing up. To complete your account creation, please use the OTP code below:
                </p>

                <!-- OTP Section -->
                <div class="otp-section">
                  <div class="otp-label">Your One-Time Password</div>
                  <p class="otp-code">${otpCode}</p>
                  <p class="expiry">
                    ⏱️ This code expires in <strong>${expiryMinutes} minutes</strong>
                  </p>
                </div>

                <!-- Instructions -->
                <div class="instructions">
                  <strong>📋 How to use this code:</strong>
                  <ol>
                    <li>Return to the signup page</li>
                    <li>Enter the 6-digit code above</li>
                    <li>Click "Verify" to complete signup</li>
                  </ol>
                </div>

                <!-- Security Note -->
                <div class="security-note">
                  <strong>🔒 Security Reminder:</strong> 
                  <ul>
                    <li>Never share this OTP with anyone</li>
                    <li>Futuristeeth staff will never ask for your OTP</li>
                    <li>If you didn't request this code, please ignore this email</li>
                  </ul>
                </div>

                <p style="margin-top: 25px; font-size: 14px; color: #666;">
                  Questions? Visit our <a href="https://futuristeeth.com/help">Help Center</a> or contact us at <a href="mailto:support@futuristeeth.com">support@futuristeeth.com</a>
                </p>
              </div>

              <!-- Footer -->
              <div class="footer">
                <p><strong>Futuristeeth Dental Clinic</strong></p>
                <p>© 2026 Futuristeeth. All rights reserved.</p>
                <p>
                  <a href="#">Privacy Policy</a> | 
                  <a href="#">Terms of Service</a>
                </p>
              </div>
            </div>
          </body>
        </html>
      `,
      text: `
Your Futuristeeth OTP Code: ${otpCode}

This code expires in ${expiryMinutes} minutes.

How to use:
1. Return to the signup page
2. Enter the 6-digit code above
3. Click "Verify" to complete signup

SECURITY REMINDER:
- Never share this OTP with anyone
- Futuristeeth staff will never ask for your OTP
- If you didn't request this code, please ignore this email

Questions? Contact support@futuristeeth.com
      `,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log("✅ OTP email sent successfully:", info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("❌ Failed to send OTP email:", errorMessage);

    // Provide helpful error messages
    if (errorMessage.includes("404")) {
      return {
        success: false,
        error:
          "Gmail SMTP service error. Please check your email configuration.",
      };
    } else if (
      errorMessage.includes("authentication") ||
      errorMessage.includes("credentials") ||
      errorMessage.includes("invalid")
    ) {
      return {
        success: false,
        error:
          "Invalid Gmail credentials. Please verify GMAIL_USER and GMAIL_PASSWORD in .env.local",
      };
    } else if (errorMessage.includes("not configured")) {
      return {
        success: false,
        error: "Email service not configured. Please set Gmail credentials.",
      };
    } else {
      return {
        success: false,
        error: "Failed to send email. Please try again in a moment.",
      };
    }
  }
}

/**
 * Test email configuration
 */
export async function testEmailConnection() {
  try {
    if (!process.env.GMAIL_USER || !process.env.GMAIL_PASSWORD) {
      return {
        success: false,
        error: "Gmail credentials not set in .env.local",
        details: {
          GMAIL_USER: process.env.GMAIL_USER ? "✓ SET" : "❌ NOT SET",
          GMAIL_PASSWORD: process.env.GMAIL_PASSWORD ? "✓ SET" : "❌ NOT SET",
        },
      };
    }

    await transporter.verify();
    console.log("✅ Email service is configured correctly");
    return {
      success: true,
      message: "Email service is working",
      email: process.env.GMAIL_USER,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("❌ Email service configuration failed:", errorMessage);

    return {
      success: false,
      error: "Email service configuration failed",
      details: errorMessage,
    };
  }
}

/**
 * Sends password reset email
 */
export async function sendPasswordResetEmail(
  recipientEmail: string,
  resetLink: string,
) {
  try {
    // Validate environment variables
    if (!process.env.GMAIL_USER || !process.env.GMAIL_PASSWORD) {
      throw new Error(
        "Email service not configured. Please set GMAIL_USER and GMAIL_PASSWORD in .env.local",
      );
    }

    const mailOptions = {
      from: `Futuristeeth <${process.env.GMAIL_USER}>`,
      to: recipientEmail,
      subject: "Reset Your Futuristeeth Password",
      html: `
        <!DOCTYPE html>
        <html lang="en">
          <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
              body {
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                background-color: #f5f5f5;
                margin: 0;
                padding: 20px;
              }
              .container {
                max-width: 600px;
                margin: 0 auto;
                background-color: white;
                border-radius: 12px;
                overflow: hidden;
                box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
              }
              .header {
                background: linear-gradient(135deg, #0d6b6b 0%, #14b8a6 100%);
                color: white;
                padding: 30px;
                text-align: center;
              }
              .header h1 {
                margin: 0;
                font-size: 28px;
                font-weight: bold;
              }
              .header p {
                margin: 5px 0 0 0;
                opacity: 0.9;
                font-size: 14px;
              }
              .content {
                padding: 40px 30px;
              }
              .greeting {
                font-size: 16px;
                color: #333;
                margin-bottom: 20px;
              }
              .reset-button {
                display: inline-block;
                background-color: #14b8a6;
                color: white !important;
                padding: 14px 32px;
                border-radius: 8px;
                text-decoration: none !important;
                font-weight: 600;
                margin: 30px 0;
                text-align: center;
              }
              .reset-button:hover {
                background-color: #0d6b6b;
                color: white !important;
              }
              .instructions {
                background-color: #fef3c7;
                border-left: 4px solid #f59e0b;
                padding: 15px;
                border-radius: 4px;
                margin: 25px 0;
                font-size: 14px;
                color: #333;
              }
              .security-note {
                font-size: 12px;
                color: #666;
                background-color: #f9fafb;
                padding: 15px;
                border-radius: 4px;
                margin-top: 25px;
              }
              .security-note ul {
                margin: 10px 0;
                padding-left: 20px;
              }
              .security-note li {
                margin: 5px 0;
              }
              .footer {
                background-color: #f9fafb;
                padding: 20px 30px;
                text-align: center;
                font-size: 12px;
                color: #666;
                border-top: 1px solid #e5e7eb;
              }
              .footer p {
                margin: 5px 0;
              }
              .alt-link {
                word-break: break-all;
                color: #14b8a6;
                font-size: 12px;
                margin-top: 15px;
              }
            </style>
          </head>
          <body>
            <div class="container">
              <!-- Header -->
              <div class="header">
                <h1>🦷 Futuristeeth</h1>
                <p>Your Smile, Our Priority</p>
              </div>

              <!-- Content -->
              <div class="content">
                <p class="greeting">
                  Password Reset Request
                </p>

                <p>
                  We received a request to reset your Futuristeeth account password. If you didn't make this request, you can safely ignore this email.
                </p>

                <!-- Reset Button -->
                <div style="text-align: center;">
                  <a href="${resetLink}" class="reset-button">Reset Your Password</a>
                </div>

                <p style="text-align: center; font-size: 12px; color: #666;">
                  Or copy and paste this link in your browser:
                </p>
                <p class="alt-link">
                  ${resetLink}
                </p>

                <!-- Instructions -->
                <div class="instructions">
                  <strong>⏱️ Important:</strong> This link will expire in 1 hour for security reasons. If the link doesn't work, you can request a new password reset email.
                </div>

                <!-- Security Note -->
                <div class="security-note">
                  <strong>🔒 Security Tips:</strong>
                  <ul>
                    <li>Never share this password reset link with anyone</li>
                    <li>Futuristeeth staff will never ask for your password</li>
                    <li>Always verify the URL matches futuristeeth.com before entering your password</li>
                  </ul>
                </div>
              </div>

              <!-- Footer -->
              <div class="footer">
                <p>© 2026 Futuristeeth. All rights reserved.</p>
                <p>This is an automated email. Please do not reply to this message.</p>
                <p>For support, please visit <a href="https://futuristeeth.com/support">futuristeeth.com/support</a></p>
              </div>
            </div>
          </body>
        </html>
      `,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log("✅ Password reset email sent successfully:", info.response);

    return {
      success: true,
      message: "Password reset email sent",
      messageId: info.messageId,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("❌ Failed to send password reset email:", errorMessage);

    return {
      success: false,
      error: "Failed to send password reset email. Please try again later.",
      details: errorMessage,
    };
  }
}

function formatAppointmentDate(dateValue?: string | null) {
  const raw = String(dateValue || "").trim();
  if (!raw) return "";

  const date = new Date(`${raw}T00:00:00`);
  if (Number.isNaN(date.getTime())) return raw;

  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatAppointmentTime(timeValue?: string | null) {
  const raw = String(timeValue || "").trim();
  if (!raw) return "";

  const parsed = raw.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!parsed) return raw;

  const hour = Number(parsed[1]);
  const minute = Number(parsed[2]);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return raw;

  const suffix = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 || 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

function formatStatusLabel(status?: string | null) {
  return String(status || "")
    .replace(/[_-]+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export async function sendAppointmentStatusEmail(input: {
  recipientEmail: string;
  patientName?: string | null;
  appointmentDisplayId?: string | null;
  appointmentId?: string | null;
  previousStatus?: string | null;
  nextStatus: string;
  cancellationReason?: string | null;
  rescheduleReason?: string | null;
  appointmentDate?: string | null;
  appointmentTime?: string | null;
  appointmentType?: string | null;
  doctorName?: string | null;
}) {
  try {
    if (!process.env.GMAIL_USER || !process.env.GMAIL_PASSWORD) {
      throw new Error(
        "Email service not configured. Please set GMAIL_USER and GMAIL_PASSWORD in .env.local",
      );
    }

    const recipientEmail = String(input.recipientEmail || "").trim();
    if (!recipientEmail) {
      return { success: false, error: "Recipient email is required." };
    }

    const reference =
      String(input.appointmentDisplayId || "").trim() ||
      String(input.appointmentId || "").trim().slice(0, 8) ||
      "appointment";
    const patientName = String(input.patientName || "").trim() || "Patient";
    const nextStatusLabel = formatStatusLabel(input.nextStatus) || "Updated";
    const previousStatusLabel = formatStatusLabel(input.previousStatus);
    const appointmentDate = formatAppointmentDate(input.appointmentDate);
    const appointmentTime = formatAppointmentTime(input.appointmentTime);
    const appointmentType = formatStatusLabel(input.appointmentType);
    const cancellationReason = String(input.cancellationReason || "").trim();
    const rescheduleReason = String(input.rescheduleReason || "").trim();
    const doctorName = String(input.doctorName || "").trim();

    const normalizedNextStatus = String(input.nextStatus || "")
      .trim()
      .toLowerCase();

    const statusTitle =
      normalizedNextStatus === "confirmed"
        ? "Good news - your appointment is confirmed"
        : normalizedNextStatus === "cancelled"
          ? "Your appointment has been cancelled"
          : normalizedNextStatus === "re_scheduled"
            ? "Your appointment has been rescheduled"
            : normalizedNextStatus === "completed"
              ? "Your appointment is marked as completed"
              : normalizedNextStatus === "no_show"
                ? "Your appointment is marked as missed"
                : normalizedNextStatus === "pending"
                  ? "Your appointment is pending confirmation"
                  : normalizedNextStatus === "in_progress"
                    ? "Your appointment is now in progress"
                    : "There is an update to your appointment";

    const subject = `Futuristeeth: Appointment Update (${nextStatusLabel})`;
    const statusLine = previousStatusLabel
      ? `Status update: ${previousStatusLabel} -> ${nextStatusLabel}.`
      : `Current status: ${nextStatusLabel}.`;

    const nextStepMessage =
      normalizedNextStatus === "confirmed"
        ? "You are all set for your visit. Please arrive a few minutes early so we can assist you right away."
        : normalizedNextStatus === "cancelled"
          ? "If you still need this visit, you can book a new appointment anytime or contact the clinic for help."
          : normalizedNextStatus === "re_scheduled"
            ? "Please check your new schedule below. If this time does not work for you, contact the clinic and we will assist you."
            : normalizedNextStatus === "completed"
              ? "Thank you for visiting Futuristeeth. We are happy to have cared for your smile today."
              : normalizedNextStatus === "no_show"
                ? "If you still need treatment, please book a new appointment and we will be glad to help."
                : normalizedNextStatus === "pending"
                  ? "Your request has been received. We will notify you again once your appointment is confirmed."
                  : "Please review the details below. If something looks incorrect, contact the clinic and we will help you update it.";

    const detailRows = [
      { label: "Status", value: nextStatusLabel },
      appointmentDate ? { label: "Date", value: appointmentDate } : null,
      appointmentTime ? { label: "Time", value: appointmentTime } : null,
      appointmentType ? { label: "Service", value: appointmentType } : null,
      normalizedNextStatus === "cancelled" && cancellationReason
        ? { label: "Reason", value: cancellationReason }
        : null,
      normalizedNextStatus === "re_scheduled" && rescheduleReason
        ? { label: "Reason", value: rescheduleReason }
        : null,
      doctorName ? { label: "Doctor", value: doctorName } : null,
      { label: "Ref ID", value: reference },
    ].filter(Boolean) as { label: string; value: string }[];

    const mailOptions = {
      from: `Futuristeeth <${process.env.GMAIL_USER}>`,
      to: recipientEmail,
      subject,
      html: `
        <!DOCTYPE html>
        <html lang="en">
          <head>
            <meta charset="UTF-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1.0" />
            <style>
              body {
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                background-color: #f9fafb;
                margin: 0;
                padding: 20px;
                color: #1f2937;
              }
              .container {
                max-width: 600px;
                margin: 0 auto;
                background-color: #ffffff;
                border-radius: 12px;
                overflow: hidden;
                box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05);
              }
              .header {
                background: linear-gradient(135deg, #0f766e 0%, #14b8a6 100%);
                color: #ffffff;
                padding: 32px 28px;
                text-align: center;
              }
              .header-icon {
                font-size: 32px;
                margin-bottom: 12px;
              }
              .header h1 {
                margin: 0;
                font-size: 26px;
                font-weight: 700;
                letter-spacing: -0.025em;
              }
              .header p {
                margin: 8px 0 0;
                font-size: 15px;
                opacity: 0.9;
                font-weight: 500;
                text-transform: uppercase;
                letter-spacing: 0.05em;
              }
              .content {
                padding: 36px 32px;
              }
              .greeting {
                font-size: 18px;
                margin: 0 0 16px;
                color: #111827;
              }
              .title {
                font-size: 22px;
                font-weight: 700;
                color: #111827;
                margin: 0 0 12px;
              }
              .message {
                font-size: 16px;
                line-height: 1.6;
                color: #4b5563;
                margin: 0 0 24px;
              }
              .details-card {
                background-color: #f8fafc;
                border: 1px solid #e2e8f0;
                border-radius: 12px;
                padding: 20px 24px;
                margin-bottom: 24px;
              }
              .detail-row {
                display: flex;
                margin-bottom: 12px;
                font-size: 15px;
              }
              .detail-row:last-child {
                margin-bottom: 0;
              }
              .detail-label {
                font-weight: 600;
                color: #475569;
                width: 130px;
                flex-shrink: 0;
              }
              .detail-value {
                color: #0f172a;
                font-weight: 500;
              }
              .closing {
                font-size: 16px;
                color: #4b5563;
                margin: 0 0 8px;
              }
              .signature {
                font-weight: 600;
                color: #111827;
                font-size: 16px;
                margin: 0;
              }
              .footer {
                background-color: #f1f5f9;
                padding: 24px 32px;
                text-align: center;
                border-top: 1px solid #e2e8f0;
              }
              .footer-text {
                font-size: 13px;
                color: #64748b;
                margin: 0 0 8px;
                line-height: 1.5;
              }
              .footer-links {
                font-size: 13px;
              }
              .footer-links a {
                color: #0f766e;
                text-decoration: none;
                font-weight: 500;
              }
              .footer-links a:hover {
                text-decoration: underline;
              }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <div class="header-icon">🔄</div>
                <h1>Futuristeeth</h1>
                <p>Update on Your Appointment</p>
              </div>
              <div class="content">
                <p class="greeting">Hi ${patientName},</p>
                <p class="title">${statusTitle}</p>
                <p class="message">${statusLine}<br/>${nextStepMessage}</p>
                
                <div class="details-card">
                  ${detailRows.map((row) => `
                    <div class="detail-row">
                      <div class="detail-label">${row.label}</div>
                      <div class="detail-value">${row.value}</div>
                    </div>
                  `).join("")}
                </div>
                
                <p class="closing">Need help? Contact the clinic and we will gladly assist you.</p>
                <p class="signature">Warm regards,<br/>The Futuristeeth Team</p>
              </div>
              <div class="footer">
                <p class="footer-text">Questions? Contact us at <a href="mailto:support@futuristeeth.com" style="color: #0f766e;">support@futuristeeth.com</a></p>
                <p class="footer-text">© 2026 Futuristeeth Dental Clinic. All rights reserved.</p>
                <div class="footer-links">
                  <a href="#">Help Center</a> &nbsp;•&nbsp; <a href="#">My Account</a>
                </div>
              </div>
            </div>
          </body>
        </html>
      `,
      text: [
        `Hi ${patientName},`,
        "",
        statusTitle,
        "",
        statusLine,
        "",
        nextStepMessage,
        "",
        ...detailRows.map((r) => `${r.label}: ${r.value}`),
        "",
        "Need help? Contact the clinic and we will gladly assist you.",
      ].join("\n"),
    };

    const info = await transporter.sendMail(mailOptions);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return {
      success: false,
      error: "Failed to send appointment status email.",
      details: errorMessage,
    };
  }
}

export async function sendAppointmentReminderEmail(input: {
  recipientEmail: string;
  patientName?: string | null;
  appointmentDisplayId?: string | null;
  appointmentId?: string | null;
  appointmentDate?: string | null;
  appointmentTime?: string | null;
  appointmentType?: string | null;
  doctorName?: string | null;
}) {
  try {
    if (!process.env.GMAIL_USER || !process.env.GMAIL_PASSWORD) {
      throw new Error(
        "Email service not configured. Please set GMAIL_USER and GMAIL_PASSWORD in .env.local",
      );
    }

    const recipientEmail = String(input.recipientEmail || "").trim();
    if (!recipientEmail) {
      return { success: false, error: "Recipient email is required." };
    }

    const reference =
      String(input.appointmentDisplayId || "").trim() ||
      String(input.appointmentId || "").trim().slice(0, 8) ||
      "appointment";
    const patientName = String(input.patientName || "").trim() || "Patient";
    const appointmentDate = formatAppointmentDate(input.appointmentDate);
    const appointmentTime = formatAppointmentTime(input.appointmentTime);
    const appointmentType = formatStatusLabel(input.appointmentType);
    const doctorName = String(input.doctorName || "").trim();

    const detailRows = [
      appointmentDate ? `Date: ${appointmentDate}` : "",
      appointmentTime ? `Time: ${appointmentTime}` : "",
      appointmentType ? `Type: ${appointmentType}` : "",
      doctorName ? `Doctor: ${doctorName}` : "",
      `Appointment ID: ${reference}`,
    ].filter(Boolean);

    const mailOptions = {
      from: `Futuristeeth <${process.env.GMAIL_USER}>`,
      to: recipientEmail,
      subject: "Futuristeeth: Appointment Reminder for Today",
      html: `
        <!DOCTYPE html>
        <html lang="en">
          <head>
            <meta charset="UTF-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1.0" />
            <style>
              body {
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                background-color: #f9fafb;
                margin: 0;
                padding: 20px;
                color: #1f2937;
              }
              .container {
                max-width: 600px;
                margin: 0 auto;
                background-color: #ffffff;
                border-radius: 12px;
                overflow: hidden;
                box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05);
              }
              .header {
                background: linear-gradient(135deg, #0f766e 0%, #14b8a6 100%);
                color: #ffffff;
                padding: 32px 28px;
                text-align: center;
              }
              .header-icon {
                font-size: 32px;
                margin-bottom: 12px;
              }
              .header h1 {
                margin: 0;
                font-size: 26px;
                font-weight: 700;
                letter-spacing: -0.025em;
              }
              .header p {
                margin: 8px 0 0;
                font-size: 15px;
                opacity: 0.9;
                font-weight: 500;
                text-transform: uppercase;
                letter-spacing: 0.05em;
              }
              .content {
                padding: 36px 32px;
              }
              .greeting {
                font-size: 18px;
                margin: 0 0 16px;
                color: #111827;
              }
              .title {
                font-size: 22px;
                font-weight: 700;
                color: #111827;
                margin: 0 0 12px;
              }
              .message {
                font-size: 16px;
                line-height: 1.6;
                color: #4b5563;
                margin: 0 0 24px;
              }
              .details-card {
                background-color: #f8fafc;
                border: 1px solid #e2e8f0;
                border-radius: 12px;
                padding: 20px 24px;
                margin-bottom: 24px;
              }
              .detail-row {
                display: flex;
                margin-bottom: 12px;
                font-size: 15px;
              }
              .detail-row:last-child {
                margin-bottom: 0;
              }
              .detail-label {
                font-weight: 600;
                color: #475569;
                width: 130px;
                flex-shrink: 0;
              }
              .detail-value {
                color: #0f172a;
                font-weight: 500;
              }
              .alert-box {
                background-color: #fffbeb;
                border-left: 4px solid #f59e0b;
                padding: 16px 20px;
                border-radius: 0 8px 8px 0;
                font-size: 14px;
                line-height: 1.5;
                color: #92400e;
                margin-bottom: 32px;
              }
              .closing {
                font-size: 16px;
                color: #4b5563;
                margin: 0 0 8px;
              }
              .signature {
                font-weight: 600;
                color: #111827;
                font-size: 16px;
                margin: 0;
              }
              .footer {
                background-color: #f1f5f9;
                padding: 24px 32px;
                text-align: center;
                border-top: 1px solid #e2e8f0;
              }
              .footer-text {
                font-size: 13px;
                color: #64748b;
                margin: 0 0 8px;
                line-height: 1.5;
              }
              .footer-links {
                font-size: 13px;
              }
              .footer-links a {
                color: #0f766e;
                text-decoration: none;
                font-weight: 500;
              }
              .footer-links a:hover {
                text-decoration: underline;
              }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <div class="header-icon">📅</div>
                <h1>Futuristeeth</h1>
                <p>Appointment Reminder</p>
              </div>
              <div class="content">
                <p class="greeting">Hi ${patientName},</p>
                <p class="title">We're seeing you today!</p>
                <p class="message">This is a friendly reminder for your upcoming dental appointment. Here are your visit details:</p>
                
                <div class="details-card">
                  ${appointmentDate ? `<div class="detail-row"><div class="detail-label">Date</div><div class="detail-value">${appointmentDate}</div></div>` : ""}
                  ${appointmentTime ? `<div class="detail-row"><div class="detail-label">Time</div><div class="detail-value">${appointmentTime}</div></div>` : ""}
                  ${appointmentType ? `<div class="detail-row"><div class="detail-label">Service</div><div class="detail-value">${appointmentType}</div></div>` : ""}
                  ${doctorName ? `<div class="detail-row"><div class="detail-label">Doctor</div><div class="detail-value">${doctorName}</div></div>` : ""}
                  <div class="detail-row"><div class="detail-label">Ref ID</div><div class="detail-value">${reference}</div></div>
                </div>
                
                <div class="alert-box">
                  <strong>Preparation Note:</strong> Please aim to arrive 5–10 minutes early. If anything comes up and you need to reschedule, kindly contact the clinic as soon as possible.
                </div>
                
                <p class="closing">We look forward to taking care of your smile.</p>
                <p class="signature">Warm regards,<br/>The Futuristeeth Team</p>
              </div>
              <div class="footer">
                <p class="footer-text">Questions? Contact us at <a href="mailto:support@futuristeeth.com" style="color: #0f766e;">support@futuristeeth.com</a></p>
                <p class="footer-text">© 2026 Futuristeeth Dental Clinic. All rights reserved.</p>
                <div class="footer-links">
                  <a href="#">Help Center</a> &nbsp;•&nbsp; <a href="#">My Account</a>
                </div>
              </div>
            </div>
          </body>
        </html>
      `,
      text: [
        `Hi ${patientName},`,
        "",
        "We're seeing you today!",
        "",
        "This is a friendly reminder for your upcoming dental appointment. Here are your visit details:",
        "",
        ...detailRows,
        "",
        "Please aim to arrive 5-10 minutes early. If anything comes up and you need to reschedule, kindly contact the clinic as soon as possible.",
        "",
        "We look forward to taking care of your smile.",
        "",
        "Warm regards,",
        "The Futuristeeth Team",
      ].join("\n"),
    };

    const info = await transporter.sendMail(mailOptions);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return {
      success: false,
      error: "Failed to send appointment reminder email.",
      details: errorMessage,
    };
  }
}
