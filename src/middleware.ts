import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { ACTIVITY_COOKIE, activityCookieOptions, activityFresh, sealActivity } from "@/lib/activity";
import { safeNext } from "@/lib/safe-next";
import { securityHeaders } from "@/lib/security-headers";
import { publicSupabaseEnv } from "@/lib/supabase/env";

export async function middleware(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const requestHeaders = new Headers(request.headers);
  const policy = securityHeaders(request.nextUrl.pathname, nonce).find((header) => header.key === "Content-Security-Policy-Report-Only");
  if (policy) requestHeaders.set(policy.key, policy.value);
  let response = NextResponse.next({ request: { headers: requestHeaders } });
  const env = publicSupabaseEnv();
  let user: { id: string } | null = null;

  if (env) {
    const supabase = createServerClient(env.url, env.anon, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request: { headers: requestHeaders } });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    });
    const { data } = await supabase.auth.getUser();
    user = data.user;
    const sealed = user ? await sealActivity() : "";
    if (user && (!sealed || !(await activityFresh(request.cookies.get(ACTIVITY_COOKIE)?.value)))) {
      await supabase.auth.signOut();
      user = null;
      response.cookies.set(ACTIVITY_COOKIE, "", { path: "/", maxAge: 0 });
    } else if (user && sealed) {
      response.cookies.set(ACTIVITY_COOKIE, sealed, activityCookieOptions());
    }
  }

  const url = request.nextUrl.clone();
  const host = request.headers.get("host")?.split(":")[0] || "";
  const adminHost = process.env.ADMIN_HOST || "";
  if (adminHost && host === adminHost && !url.pathname.startsWith("/admin") && !url.pathname.startsWith("/api")) {
    url.pathname = url.pathname === "/" ? "/admin" : `/admin${url.pathname}`;
  }

  const path = url.pathname;
  const isLogin =
    path === "/admin/login" || path.startsWith("/admin/redefinir-senha") || path.startsWith("/admin/auth/");
  const isAdmin = path === "/admin" || path.startsWith("/admin/");

  if (isAdmin && !isLogin && !user) {
    const login = request.nextUrl.clone();
    login.pathname = "/admin/login";
    login.search = `?next=${encodeURIComponent(safeNext(path + request.nextUrl.search))}`;
    return carry(NextResponse.redirect(login));
  }

  if (path === "/admin/login" && user) {
    const parsed = new URL(safeNext(request.nextUrl.searchParams.get("next")), "http://localhost");
    const dest = request.nextUrl.clone();
    dest.pathname = parsed.pathname;
    dest.search = parsed.search;
    return carry(NextResponse.redirect(dest));
  }

  if (url.pathname !== request.nextUrl.pathname) {
    return carry(NextResponse.rewrite(url));
  }
  return carry(response);

  function carry(next: NextResponse) {
    response.cookies.getAll().forEach((cookie) => next.cookies.set(cookie));
    for (const header of securityHeaders(path, nonce)) next.headers.set(header.key, header.value);
    return next;
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|sw\\.js|manifest\\.webmanifest|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico)$).*)"],
};
