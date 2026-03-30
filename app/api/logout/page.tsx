import { createServerSupabaseClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";

export default async function LogoutPage() {
  // 1. Sign out server-side
  const supabase = await createServerSupabaseClient();
  await supabase.auth.signOut();

  // 2. Delete all sb- cookies server-side
  const cookieStore = await cookies();
  cookieStore.getAll().forEach(({ name }) => {
    if (name.startsWith("sb-")) {
      cookieStore.delete(name);
    }
  });

  // 3. Return HTML that immediately redirects — no middleware involvement
  return (
    <html>
      <head>
        <meta httpEquiv="refresh" content="0;url=/login" />
        <script dangerouslySetInnerHTML={{
          __html: `
            // Clear any remaining browser storage
            try { localStorage.clear(); sessionStorage.clear(); } catch(e) {}
            window.location.replace('/login');
          `
        }} />
      </head>
      <body>
        <p>Logging out...</p>
      </body>
    </html>
  );
}