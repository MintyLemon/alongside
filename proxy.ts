import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import { INVITE_COOKIE, INVITE_COOKIE_MAX_AGE, inviteTokenFromPath } from "./lib/invite";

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
  const inviteToken = inviteTokenFromPath(pathname);
  const isProtected = protectedPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  if (!isProtected && !inviteToken) return NextResponse.next();
  if (isProtected && !getSessionCookie(request)) {
    const url = new URL("/sign-in", request.url);
    return NextResponse.redirect(url);
  }
  const requestHeaders = new Headers(request.headers);
  if (isProtected) requestHeaders.set("x-pathname", pathname);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  if (inviteToken) {
    response.cookies.set(INVITE_COOKIE, inviteToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: INVITE_COOKIE_MAX_AGE,
    });
  }
  return response;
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
    "/invite/:token",
  ],
};
