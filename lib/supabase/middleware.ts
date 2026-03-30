import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Skip middleware for logout page
  if (pathname.startsWith("/logout")) {
    return NextResponse.next();
  }

  let response = NextResponse.next({
    request: { headers: request.headers },
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "",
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

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // 1. Unauthenticated — redirect protected routes to login
  if (
    !user &&
    (pathname.startsWith("/doctor") ||
      pathname.startsWith("/receptionist") ||
      pathname.startsWith("/patient"))
  ) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // 2. Authenticated — role-based access
  if (user) {
    const { data: userData } = await supabase
      .from("users")
      .select("role")
      .eq("user_id", user.id)
      .single();

    const role = userData?.role;

    if (role === "doctor" && !pathname.startsWith("/doctor")) {
      if (
        pathname.startsWith("/receptionist") ||
        pathname.startsWith("/patient")
      )
        return NextResponse.redirect(new URL("/doctor/home", request.url));
    }

    if (role === "receptionist" && !pathname.startsWith("/receptionist")) {
      if (pathname.startsWith("/doctor") || pathname.startsWith("/patient")) {
        return NextResponse.redirect(
          new URL("/receptionist/home", request.url),
        );
      }
    }

    if (role === "patient" && !pathname.startsWith("/patient")) {
      if (
        pathname.startsWith("/doctor") ||
        pathname.startsWith("/receptionist")
      ) {
        return NextResponse.redirect(new URL("/patient/home", request.url));
      }
    }

    // Authenticated user visiting /login — redirect to their dashboard
    if (pathname === "/login") {
      if (role === "doctor") {
        return NextResponse.redirect(new URL("/doctor/home", request.url));
      } else if (role === "receptionist") {
        return NextResponse.redirect(
          new URL("/receptionist/home", request.url),
        );
      } else if (role === "patient") {
        return NextResponse.redirect(new URL("/patient/home", request.url));
      }
    }
  }

  return response;
}
