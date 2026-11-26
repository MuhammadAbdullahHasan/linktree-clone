import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth-cookie";
import { LEGACY_HOSTS, PRIMARY_URL } from "@/lib/config";

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Printed QR codes and NFC cards point at the old vercel.app address. Send page visits to the
  // main domain with the same path, so /username keeps working. API calls (Control Room, tracking)
  // stay where they are: a redirect would drop their Authorization header.
  const host = (request.headers.get("host") ?? "").toLowerCase();
  if (LEGACY_HOSTS.includes(host) && !pathname.startsWith("/api/")) {
    return NextResponse.redirect(`${PRIMARY_URL}${pathname}${search}`, 308);
  }

  // Fast redirect when there's no session cookie at all. Pages still verify the session against the database.
  if ((pathname.startsWith("/dashboard") || pathname === "/onboarding") && !request.cookies.has(SESSION_COOKIE)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/|favicon.ico).*)"],
};
