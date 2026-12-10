import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

/**
 * Turns anonymous visitors away from /admin before a page renders.
 *
 * This is a redirect for humans, NOT the security boundary — it only checks
 * that the cookie holds a valid signature. Every admin page and mutation
 * independently calls requireAdmin(), which hits the database. Never rely on
 * this file alone to protect anything.
 *
 * Next 16 renamed the `middleware` convention to `proxy`.
 */
export async function proxy(request: NextRequest) {
  const session = await verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value,
  );

  const { pathname, search } = request.nextUrl;
  const isLoginPage = pathname === "/admin/login";

  if (!session && !isLoginPage) {
    const url = new URL("/admin/login", request.url);
    // Send them back where they were headed once they sign in.
    url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }

  if (session && isLoginPage) {
    return NextResponse.redirect(new URL("/admin", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
