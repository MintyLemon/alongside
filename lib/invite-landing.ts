import "server-only";

import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { INVITE_COOKIE, isInviteToken, resolveAppOrigin } from "./invite";
import { fulfillInvites } from "./invites";
import { nameList } from "./names";
import { getCurrentUser } from "./session";

export async function inviteLanding(tokenFromPath: string | null) {
  const headerList = await headers();
  const origin = resolveAppOrigin({
    betterAuthUrl: process.env.BETTER_AUTH_URL,
    forwardedHost: headerList.get("x-forwarded-host"),
    host: headerList.get("host"),
    forwardedProto: headerList.get("x-forwarded-proto"),
  });
  const cookieToken = (await cookies()).get(INVITE_COOKIE)?.value ?? "";
  const token =
    tokenFromPath && isInviteToken(tokenFromPath)
      ? tokenFromPath
      : isInviteToken(cookieToken)
        ? cookieToken
        : null;
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.redirect(new URL(token ? `/invite/${token}` : "/sign-in", origin));
  }
  const result = await fulfillInvites({ userId: user.id, email: user.email, token });
  const path =
    result.names.length > 0
      ? `/friends?connected=${encodeURIComponent(nameList(result.names))}`
      : result.self
        ? "/friends"
        : token && (result.invalid || result.expired || result.blocked)
          ? `/invite/${token}`
          : "/home";
  const response = NextResponse.redirect(new URL(path, origin));
  response.cookies.set(INVITE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
