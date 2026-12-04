export const INVITE_COOKIE = "alongside_invite";
export const INVITE_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;
export const INVITE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,80}$/;

export function isInviteToken(value: string) {
  return TOKEN_PATTERN.test(value);
}

export function inviteTokenFromPath(pathname: string) {
  const match = /^\/invite\/([A-Za-z0-9_-]{32,80})$/.exec(pathname);
  return match?.[1] ?? null;
}

export function inviteTokenFromQuery(value: string | string[] | undefined) {
  const token = Array.isArray(value) ? value[0] : value;
  if (!token || !isInviteToken(token)) return null;
  return token;
}

export function emailInviteExpiry(now: Date) {
  return new Date(now.getTime() + INVITE_TTL_MS);
}

/** A null expiry is the personal link, which lasts until it is regenerated. */
export function isInviteExpired(expiresAt: Date | null, now: Date) {
  if (!expiresAt) return false;
  return expiresAt.getTime() <= now.getTime();
}

export type EmailInvitePlan = "create" | "reuse" | "refresh" | "reset";

export function emailInvitePlan(
  existing: { acceptedAt: Date | null; expiresAt: Date | null } | null,
  now: Date,
): EmailInvitePlan {
  if (!existing) return "create";
  if (existing.acceptedAt) return "reset";
  if (isInviteExpired(existing.expiresAt, now)) return "refresh";
  return "reuse";
}

export type InviteDecision = "connect" | "already" | "blocked";

/**
 * One accepted friendship row is what both people see. A block on that row
 * wins over an invite, including a block recorded in either direction.
 */
export function decideInvite(existing: { status: string } | null): InviteDecision {
  if (!existing) return "connect";
  if (existing.status === "blocked") return "blocked";
  if (existing.status === "accepted") return "already";
  return "connect";
}

export function inviteUrl(origin: string, token: string) {
  return `${origin.replace(/\/$/, "")}/invite/${token}`;
}

export function resolveAppOrigin(input: {
  betterAuthUrl?: string | null;
  forwardedHost?: string | null;
  host?: string | null;
  forwardedProto?: string | null;
}) {
  const base = (input.betterAuthUrl ?? "").trim().replace(/\/$/, "");
  const rawHost = (input.forwardedHost || input.host || "").split(",")[0]?.trim() ?? "";
  if (rawHost && isAllowedAppHost(rawHost, base)) {
    const hostname = rawHost.split(":")[0]?.toLowerCase() ?? "";
    const forwardedProto = (input.forwardedProto ?? "").split(",")[0]?.trim() ?? "";
    const proto =
      forwardedProto || (hostname === "localhost" || hostname === "127.0.0.1" ? "http" : "https");
    return `${proto}://${rawHost}`;
  }
  if (base) return base;
  return "http://127.0.0.1:43123";
}

function isAllowedAppHost(host: string, betterAuthUrl: string) {
  const hostname = host.split(":")[0]?.toLowerCase() ?? "";
  if (!hostname || hostname.includes("/") || hostname.includes(" ")) return false;
  if (hostname === "localhost" || hostname === "127.0.0.1") return true;
  if (hostname === "vercel.app" || hostname.endsWith(".vercel.app")) return true;
  if (!betterAuthUrl) return false;
  try {
    const parsed = new URL(betterAuthUrl);
    return parsed.host === host || parsed.hostname.toLowerCase() === hostname;
  } catch {
    return false;
  }
}
