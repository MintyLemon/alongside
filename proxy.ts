import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

const protectedPrefixes = [
  "/home",
  "/calendar",
  "/availability",
  "/overlap",
  "/friends",
  "/settings",
  "/events",
  "/trips",
  "/groups",
];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtected = protectedPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  if (!isProtected) return NextResponse.next();
  if (!getSessionCookie(request)) {
    const url = new URL("/sign-in", request.url);
    return NextResponse.redirect(url);
  }
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: [
    "/home",
    "/calendar/:path*",
    "/calendar",
    "/availability/:path*",
    "/availability",
    "/overlap/:path*",
    "/overlap",
    "/friends/:path*",
    "/friends",
    "/settings/:path*",
    "/settings",
    "/events/:path*",
    "/trips/:path*",
    "/trips",
    "/groups/:path*",
    "/groups",
  ],
};
