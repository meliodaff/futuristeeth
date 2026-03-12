import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "https://zmvbqvpkxwcyslewnalq.supabase.co",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InptdmJxdnBreHdjeXNsZXduYWxxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMxNTIxODAsImV4cCI6MjA4ODcyODE4MH0.U20IDaRPmC3R_njmX9H2OvDl1AM24BmgQVhi7S8rY1A",
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(
          cookiesToSet: Array<{
            name: string;
            value: string;
            options: CookieOptions;
          }>,
        ) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            response.cookies.set(name, value, {
              ...options,
              httpOnly: true,
              secure: process.env.NODE_ENV === "production",
              sameSite: "lax",
            });
          });
        },
      },
    },
  );

  // Refresh session if needed
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Redirect unauthenticated users to login (optional - add protected routes as needed)
  if (
    (!user && request.nextUrl.pathname.startsWith("/doctor")) ||
    (!user && request.nextUrl.pathname.startsWith("/receptionist")) ||
    (!user && request.nextUrl.pathname.startsWith("/patient"))
  ) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return response;
}
