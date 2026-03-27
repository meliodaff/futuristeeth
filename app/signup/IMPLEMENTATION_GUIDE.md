# Patient Signup with OTP Implementation Guide

## Setup Instructions

### 1. Install Dependencies ✅
```bash
npm install nodemailer @types/nodemailer
```

### 2. Configure Gmail SMTP

Add the following to your `.env.local` file:

```env
# Gmail SMTP Configuration for OTP Email Sending
GMAIL_USER=your-email@gmail.com
GMAIL_PASSWORD=your-app-specific-password
```

### 3. Get Gmail App-Specific Password

**Steps:**
1. Go to [Google Account Settings](https://myaccount.google.com)
2. Click **Security** in the left menu
3. Enable **2-Step Verification** if not already enabled
4. Scroll down to **App passwords** section
5. Select **Mail** and **Windows Computer**
6. Google will generate a 16-character app-specific password
7. Copy it to `.env.local` as `GMAIL_PASSWORD`

> ⚠️ **Important:** Never use your regular Gmail password. Always use the app-specific password for security.

### 4. Create the OTP Table in Supabase

Run this SQL in your Supabase SQL Editor:

```sql
-- Copy the entire content from sql/create_otp_codes_table.sql
-- Then paste and execute it in Supabase SQL Editor
```

### 5. Start Development Server

```bash
npm run dev
```

Visit `http://localhost:3000/signup` to test the signup flow.

---

## File Structure

```
futuristeeth/
├── app/
│   ├── actions/
│   │   └── signup.ts              # Server actions for OTP & account creation
│   └── signup/
│       ├── page.tsx               # Main signup page
│       └── _components/
│           └── SignupForm.tsx      # Multi-step signup form component
├── lib/
│   └── email/
│       └── mailer.ts              # Email service with Nodemailer
└── sql/
    └── create_otp_codes_table.sql  # OTP table schema
```

---

## How It Works

### Signup Flow
1. **Step 1: Patient Details** — User fills in all required information
2. **Step 2: OTP Verification** — User receives OTP via email, enters 6-digit code
3. **Step 3: Account Created** — User account created in Supabase Auth, users table, and patients table

### OTP Features
- ✅ 6-digit random code generation
- ✅ 1-hour expiry (3600 seconds)
- ✅ Email delivery via Gmail SMTP
- ✅ Brute-force protection (max 3 failed attempts)
- ✅ 30-second resend cooldown
- ✅ Automatic cleanup if email fails
- ✅ User & patient records linked via `user_id` FK

### Security Features
- 🔒 Passwords must contain uppercase, lowercase, and numbers
- 🔒 OTP stored in database with expiry timestamp
- 🔒 Failed attempts tracked to prevent brute-force
- 🔒 Email verification before account creation
- 🔒 Duplicate email prevention
- 🔒 Professional email template with security warnings

---

## Testing

### Test Email Sending (Optional)

Create a test file `test-email.ts`:

```typescript
import { sendOtpEmail, testEmailConnection } from "@/lib/email/mailer";

async function runTest() {
  console.log("Testing email configuration...");
  const test = await testEmailConnection();
  console.log(test);

  console.log("\nSending test OTP...");
  const result = await sendOtpEmail("your-email@example.com", "123456", 60);
  console.log(result);
}

runTest();
```

Run with:
```bash
npx ts-node test-email.ts
```

### Manual Testing

1. Go to `http://localhost:3000/signup`
2. Fill in all required fields
3. Click "Send OTP"
4. Check your email inbox (including spam folder)
5. Enter the 6-digit OTP code
6. Verify success → redirects to login

---

## Troubleshooting

### "Failed to send OTP email"
- ✅ Check `.env.local` has `GMAIL_USER` and `GMAIL_PASSWORD`
- ✅ Verify Gmail credentials are correct
- ✅ Check if 2FA is enabled on Gmail account
- ✅ Verify app-specific password is used (not regular password)

### "Invalid OTP format" 
- ✅ Ensure OTP is exactly 6 digits
- ✅ No special characters allowed

### "OTP expired"
- ✅ OTP is valid for 60 minutes only
- ✅ Press "Resend OTP" to get a new code

### "Too many failed attempts"
- ✅ Max 3 wrong attempts per OTP
- ✅ Request a new OTP if locked out

### Email not received
- ✅ Check spam/promotions folder
- ✅ Verify email address is correct
- ✅ Check server logs for email send errors

---

## Database Schema

### otp_codes Table
```sql
CREATE TABLE otp_codes (
  otp_id UUID PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  code VARCHAR(6) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE,
  expires_at TIMESTAMP WITH TIME ZONE,
  is_used BOOLEAN DEFAULT FALSE,
  attempt_count INTEGER DEFAULT 0
);
```

### users & patients (Linked)
- `users.user_id` → PK
- `patients.user_id` → FK to users.user_id
- Ensures 1:1 relationship between user and patient

---

## Environment Variables Checklist

```env
# Required for OTP email functionality
GMAIL_USER=your-email@gmail.com
GMAIL_PASSWORD=your-app-specific-password

# Already configured (from Supabase setup)
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
```

---

## Next Steps

After signup is working:

1. **Email Verification Link** — Send confirmation link instead of OTP (optional)
2. **SMS OTP** — Add SMS delivery option (requires Twilio/AWS SNS)
3. **OTP Cleanup Job** — Auto-delete expired OTP records
4. **Analytics** — Track signup metrics
5. **Rate Limiting** — Limit signup attempts per IP
6. **Email Templates** — Customize email design

---

## Support

For issues or questions:
- Check browser console for error messages
- Check server logs (`npm run dev` terminal)
- Verify `.env.local` configuration
- Check Supabase logs for database errors

