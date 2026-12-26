import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isPublicPath, isStaffEmail } from "@/lib/staff";

// Keeps staff signed in (refreshes the session cookie) and turns everyone else away from internal pages.
// Pages and API routes check again themselves (requirePageUser, requireUser).
export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (isPublicPath(pathname)) return NextResponse.next();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_SECRET_KEY;
  let response = NextResponse.next({ request });
  let email: unknown;

  // Without the settings nobody can be signed in, so everything internal stays closed.
  if (url && key) {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list, headers) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
        },
      },
    });
    const { data } = await supabase.auth.getClaims();
    email = data?.claims.email;
  }
  if (typeof email === "string" && isStaffEmail(email)) return response;

  if (pathname.startsWith("/api/")) {
    const message = "You're signed out. Reload the page and sign in again.";
    return NextResponse.json({ status: "error", error: message, message }, { status: 401 });
  }
  const login = new URL("/login", request.url);
  if (pathname !== "/") login.searchParams.set("next", pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|brand/|icon.svg|favicon.ico).*)"],
};
