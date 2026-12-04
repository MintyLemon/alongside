import "server-only";

import { and, eq, isNull, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "./db";
import {
  decideInvite,
  emailInviteExpiry,
  emailInvitePlan,
  isInviteExpired,
  isInviteToken,
} from "./invite";
import { friendships, invites, user } from "./schema";
import { generateInviteToken } from "./tokens";

export type FulfillResult = {
  names: string[];
  blocked: boolean;
  invalid: boolean;
  expired: boolean;
  self: boolean;
};

export type InviteView =
  | { status: "invalid" }
  | { status: "expired"; inviterName: string }
  | {
      status: "open";
      token: string;
      inviterId: string;
      inviterName: string;
      email: string | null;
      viewer: "signed_out" | "self" | "friends" | "blocked" | "ready";
    };

type InviteRow = typeof invites.$inferSelect;

function normalizedEmail(email: string) {
  return email.trim().toLowerCase();
}

function sameEmail(inviteEmail: string | null, email: string) {
  return !!inviteEmail && inviteEmail.toLowerCase() === normalizedEmail(email);
}

async function findFriendship(leftId: string, rightId: string) {
  const rows = await getDb()
    .select()
    .from(friendships)
    .where(
      or(
        and(eq(friendships.requesterId, leftId), eq(friendships.addresseeId, rightId)),
        and(eq(friendships.requesterId, rightId), eq(friendships.addresseeId, leftId)),
      ),
    );
  return rows[0] ?? null;
}

async function inviterName(inviterId: string) {
  const [row] = await getDb()
    .select({ name: user.name })
    .from(user)
    .where(eq(user.id, inviterId))
    .limit(1);
  return row?.name ?? null;
}

/**
 * Creates the single accepted friendship row the rest of the app already uses.
 * That row is visible from both sides. A block is left alone.
 */
async function connectPair(inviterId: string, inviteeId: string) {
  if (inviterId === inviteeId) return { outcome: "self" as const, inviterName: "" };
  const name = await inviterName(inviterId);
  if (!name) return { outcome: "missing" as const, inviterName: "" };
  const existing = await findFriendship(inviterId, inviteeId);
  const decision = decideInvite(existing);
  if (decision === "blocked") return { outcome: "blocked" as const, inviterName: name };
  if (decision === "already") return { outcome: "already" as const, inviterName: name };
  const db = getDb();
  if (!existing) {
    await db.insert(friendships).values({
      id: crypto.randomUUID(),
      requesterId: inviterId,
      addresseeId: inviteeId,
      status: "accepted",
    });
  } else {
    await db
      .update(friendships)
      .set({ status: "accepted", blockedBy: null })
      .where(eq(friendships.id, existing.id));
  }
  refreshInviteViews();
  return { outcome: "connected" as const, inviterName: name };
}

function refreshInviteViews() {
  try {
    revalidatePath("/friends");
    revalidatePath("/home");
    revalidatePath("/calendar");
  } catch {
    // Next only allows revalidation during a request. The rows are already saved.
  }
}

async function markInviteAccepted(inviteId: string, userId: string) {
  await getDb()
    .update(invites)
    .set({ acceptedAt: new Date(), acceptedBy: userId })
    .where(and(eq(invites.id, inviteId), isNull(invites.acceptedAt)));
}

export async function ensureOpenInvite(inviterId: string) {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(invites)
    .where(and(eq(invites.inviterId, inviterId), isNull(invites.email)))
    .limit(1);
  if (existing) return existing;
  const created: InviteRow = {
    id: crypto.randomUUID(),
    inviterId,
    email: null,
    token: generateInviteToken(),
    expiresAt: null,
    acceptedAt: null,
    acceptedBy: null,
    createdAt: new Date(),
  };
  try {
    await db.insert(invites).values(created);
    return created;
  } catch (error) {
    const [again] = await db
      .select()
      .from(invites)
      .where(and(eq(invites.inviterId, inviterId), isNull(invites.email)))
      .limit(1);
    if (again) return again;
    throw error;
  }
}

export async function regenerateOpenInvite(inviterId: string) {
  const current = await ensureOpenInvite(inviterId);
  const token = generateInviteToken();
  await getDb().update(invites).set({ token }).where(eq(invites.id, current.id));
  refreshInviteViews();
  return token;
}

export async function listPendingEmailInvites(inviterId: string) {
  const rows = await getDb()
    .select()
    .from(invites)
    .where(and(eq(invites.inviterId, inviterId), sql`${invites.email} is not null`, isNull(invites.acceptedAt)));
  const now = new Date();
  return rows
    .filter((row) => row.email && !isInviteExpired(row.expiresAt, now))
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export async function createOrReuseEmailInvite(inviterId: string, email: string) {
  const normalized = normalizedEmail(email);
  const db = getDb();
  const [existing] = await db
    .select()
    .from(invites)
    .where(and(eq(invites.inviterId, inviterId), sql`lower(${invites.email}) = ${normalized}`))
    .limit(1);
  const now = new Date();
  const plan = emailInvitePlan(existing ?? null, now);
  if (plan === "reuse" && existing) return existing;
  if (plan === "refresh" && existing) {
    const expiresAt = emailInviteExpiry(now);
    await db.update(invites).set({ expiresAt }).where(eq(invites.id, existing.id));
    return { ...existing, expiresAt };
  }
  if (plan === "reset" && existing) {
    const token = generateInviteToken();
    const expiresAt = emailInviteExpiry(now);
    await db
      .update(invites)
      .set({ token, expiresAt, acceptedAt: null, acceptedBy: null, email: normalized })
      .where(eq(invites.id, existing.id));
    return { ...existing, token, expiresAt, acceptedAt: null, acceptedBy: null, email: normalized };
  }
  const created: InviteRow = {
    id: crypto.randomUUID(),
    inviterId,
    email: normalized,
    token: generateInviteToken(),
    expiresAt: emailInviteExpiry(now),
    acceptedAt: null,
    acceptedBy: null,
    createdAt: now,
  };
  try {
    await db.insert(invites).values(created);
    return created;
  } catch (error) {
    const [again] = await db
      .select()
      .from(invites)
      .where(and(eq(invites.inviterId, inviterId), sql`lower(${invites.email}) = ${normalized}`))
      .limit(1);
    if (again && !again.acceptedAt && !isInviteExpired(again.expiresAt, now)) return again;
    throw error;
  }
}

export async function cancelEmailInvite(inviterId: string, inviteId: string) {
  await getDb()
    .delete(invites)
    .where(
      and(
        eq(invites.id, inviteId),
        eq(invites.inviterId, inviterId),
        sql`${invites.email} is not null`,
        isNull(invites.acceptedAt),
      ),
    );
  refreshInviteViews();
}

export async function describeInvite(token: string, viewerId: string | null): Promise<InviteView> {
  if (!isInviteToken(token)) return { status: "invalid" };
  const [invite] = await getDb().select().from(invites).where(eq(invites.token, token)).limit(1);
  if (!invite) return { status: "invalid" };
  const name = await inviterName(invite.inviterId);
  if (!name) return { status: "invalid" };
  if (isInviteExpired(invite.expiresAt, new Date())) return { status: "expired", inviterName: name };
  let viewer: Extract<InviteView, { status: "open" }>["viewer"] = "signed_out";
  if (viewerId) {
    if (viewerId === invite.inviterId) viewer = "self";
    else {
      const existing = await findFriendship(invite.inviterId, viewerId);
      const decision = decideInvite(existing);
      viewer = decision === "blocked" ? "blocked" : decision === "already" ? "friends" : "ready";
    }
  }
  return {
    status: "open",
    token: invite.token,
    inviterId: invite.inviterId,
    inviterName: name,
    email: invite.email,
    viewer,
  };
}

function remember(names: string[], name: string) {
  if (!names.includes(name)) names.push(name);
}

// A second fulfill in the same sign-up (the auth hook, then the action) should
// still report who was just connected. A later sign-in should not.
const RECENT_ACCEPT_MS = 60 * 1000;

function recentlyAccepted(acceptedAt: Date | null) {
  if (!acceptedAt) return false;
  return Date.now() - acceptedAt.getTime() < RECENT_ACCEPT_MS;
}

export async function fulfillInvites(input: {
  userId: string;
  email: string;
  token?: string | null;
}): Promise<FulfillResult> {
  const names: string[] = [];
  const result: FulfillResult = { names, blocked: false, invalid: false, expired: false, self: false };
  const email = normalizedEmail(input.email);
  const token = input.token && isInviteToken(input.token) ? input.token : null;

  if (input.token && !token) result.invalid = true;

  if (token) {
    const [invite] = await getDb().select().from(invites).where(eq(invites.token, token)).limit(1);
    if (!invite) result.invalid = true;
    else if (isInviteExpired(invite.expiresAt, new Date())) result.expired = true;
    else if (invite.inviterId === input.userId) result.self = true;
    else {
      const connected = await connectPair(invite.inviterId, input.userId);
      if (connected.outcome === "blocked") result.blocked = true;
      if (connected.outcome === "connected" || connected.outcome === "already") {
        remember(names, connected.inviterName);
        if (sameEmail(invite.email, email)) await markInviteAccepted(invite.id, input.userId);
      }
    }
  }

  if (email) {
    const rows = await getDb()
      .select()
      .from(invites)
      .where(sql`lower(${invites.email}) = ${email}`);
    const now = new Date();
    for (const invite of rows) {
      if (isInviteExpired(invite.expiresAt, now)) continue;
      if (invite.inviterId === input.userId) continue;
      if (invite.acceptedAt && invite.acceptedBy === input.userId) {
        if (recentlyAccepted(invite.acceptedAt)) {
          const name = await inviterName(invite.inviterId);
          if (name) remember(names, name);
        }
        continue;
      }
      if (invite.acceptedAt && invite.acceptedBy) continue;
      const connected = await connectPair(invite.inviterId, input.userId);
      if (connected.outcome === "blocked") {
        result.blocked = true;
        continue;
      }
      if (connected.outcome === "connected" || connected.outcome === "already") {
        remember(names, connected.inviterName);
        await markInviteAccepted(invite.id, input.userId);
      }
    }
  }

  return result;
}
