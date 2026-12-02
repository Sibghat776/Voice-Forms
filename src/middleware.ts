import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/config";
import { verifySessionSignature } from "@/lib/edge-session";

/**
 * Fast cryptographic gate for the admin area. It validates the signed session
 * cookie (not merely its existence) on every request. The protected layout then
 * performs the authoritative database check, including revocation and idle
 * timeout, so a deleted session is rejected even with a valid signature.
 */
export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const isLogin = pathname === "/admin/login";
  const cookie = req.cookies.get(SESSION_COOKIE)?.value;
  const signed = await verifySessionSignature(cookie);

  if (isLogin) {
    if (signed) {
      return NextResponse.redirect(new URL("/admin", req.url));
    }
    return NextResponse.next();
  }

  if (!signed) {
    const login = new URL("/admin/login", req.url);
    login.searchParams.set("next", pathname + search);
    return NextResponse.redirect(login);
  }

  const response = NextResponse.next();
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
