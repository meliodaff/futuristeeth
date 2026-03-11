# Supabase Setup Instructions

## Step 1: Create Supabase Account & Project

1. Go to [supabase.com](https://supabase.com)
2. Create an account and a new project
3. Collect your credentials:
   - **Project URL**: Found in Settings → API
   - **Anon Key**: Found in Settings → API (under `anon` public key)
   - **Service Role Key**: Found in Settings → API (under `service_role` secret key)

## Step 2: Add Credentials to `.env.local`

Create or update `.env.local` in your project root with:

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

## Step 3: Set Up Database Tables

1. In Supabase Dashboard, go to SQL Editor
2. Copy and paste the contents of `migrations/001_create_users_table.sql`
3. Click "Run" to create the users table

## Step 4: Enable Authentication

1. In Supabase Dashboard, go to Authentication → Providers
2. Enable Email/Password authentication (should be default)
3. Go to Authentication → Settings
4. Configure:
   - Site URL: `http://localhost:3000` (for development)
   - Redirect URLs: `http://localhost:3000/auth/callback`

## Step 5: Install Dependencies

```bash
npm install @supabase/supabase-js @supabase/ssr
```

## Step 6: Create Test Users

In Supabase Dashboard → Authentication → Users, create test users:

1. **Doctor Account**
   - Email: `dr.reyes@dentacare.ph`
   - Password: `demo123`
   - Then manually insert into `users` table with role: `doctor`

2. **Receptionist Account**
   - Email: `receptionist@dentacare.ph`
   - Password: `demo123`
   - Then manually insert into `users` table with role: `receptionist`

3. **Patient Account**
   - Email: `maria.santos@email.com`
   - Password: `demo123`
   - Then manually insert into `users` table with role: `patient`

Or run this SQL in the SQL Editor:

```sql
-- Insert test users after creating them in Auth
INSERT INTO public.users (id, email, role) VALUES
  ('doctor-uid-here', 'dr.reyes@dentacare.ph', 'doctor'),
  ('receptionist-uid-here', 'receptionist@dentacare.ph', 'receptionist'),
  ('patient-uid-here', 'maria.santos@email.com', 'patient');
```

## Step 7: Start Development Server

```bash
npm run dev
```

## Features Implemented

✅ Supabase Authentication (Email/Password)
✅ HTTPOnly Cookies (secure, no XSS access)
✅ Role-based redirects (doctor/receptionist/patient)
✅ Server-side authentication with middleware  
✅ Session management
✅ Auto-redirect for unauthenticated users
✅ Logout functionality

## Testing

- Visit `http://localhost:3000/login`
- Use one of the test user credentials
- User will be redirected to their role-specific dashboard
- Session stored in HTTPOnly cookies
