import { and, asc, eq, gt, inArray, lt } from "drizzle-orm";
import { headers } from "next/headers";
import { auth } from "../auth";
import { boundsForDays, blocksToBusyDays, horizon, overlaps } from "./intervals";
import { BUSY_HORIZON_DAYS, EVENT_HORIZON_DAYS, SYNC_RETRY_MS, SYNC_STALE_MS } from "./constants";
import { decryptFeedUrl, encryptFeedUrl } from "./crypto";
import { fetchFeedText, normalizeFeedUrl } from "./feed-url";
import { readGoogleCalendar, refreshGoogleAccessToken, revokeGoogleToken, scopesGranted } from "./google-api";
import { googleCredentials } from "../google";
import { getDb } from "../db";
import { parseIcs, type OwnerEvent } from "./parse-ics";
import {
  account,
  calendarBusyBlocks,
  calendarConnections,
  calendarEventCache,
  events as plans,
  googleCalendars,
} from "../schema";

const jobs = new Map<string, Promise<void>>();

export async function refreshCalendarsIfStale(userIds: string[]) {
  const unique = [...new Set(userIds)];
  await Promise.all(unique.map((userId) => enqueue(userId, () => syncUser(userId, { force: false })).catch(() => undefined)));
}

export async function calendarBusyDays(userIds: string[], from: string, to: string) {
  if (userIds.length === 0 || !from || !to) return [];
  const bounds = boundsForDays(from, to);
  const blocks = await getDb()
    .select({
      userId: calendarBusyBlocks.userId,
      startsAt: calendarBusyBlocks.startsAt,
      endsAt: calendarBusyBlocks.endsAt,
    })
    .from(calendarBusyBlocks)
    .where(
      and(
        inArray(calendarBusyBlocks.userId, userIds),
        lt(calendarBusyBlocks.startsAt, bounds.end),
        gt(calendarBusyBlocks.endsAt, bounds.start),
      ),
    );
  return blocksToBusyDays(blocks, from, to);
}

export async function adoptGoogleLink(userId: string) {
  const row = await googleAccount(userId);
  if (!row) return { ok: false as const, error: "Google didn't stay connected. Try again." };
  if (!scopesGranted(row.scope).any) {
    return { ok: false as const, error: "Google didn't grant calendar access. Try again and allow it." };
  }
  if (!row.refreshToken) {
    return { ok: false as const, error: "Google didn't grant offline access. Reconnect and allow calendar access." };
  }
  await upsertConnection(userId, "google", { status: "active", syncError: null });
  await enqueue(userId, () => syncUser(userId, { force: true, providers: ["google"] }));
  return { ok: true as const };
}

export async function saveIcsLink(userId: string, rawUrl: string) {
  const normalized = normalizeFeedUrl(rawUrl);
  if (!normalized.ok) return normalized;
  let ciphertext: string;
  try {
    ciphertext = encryptFeedUrl(normalized.url.toString());
  } catch {
    return { ok: false as const, error: "Calendar links can't be saved until the server secret is set." };
  }
  await upsertConnection(userId, "ics", {
    status: "active",
    feedCiphertext: ciphertext,
    feedHost: normalized.url.hostname,
    syncError: null,
  });
  await enqueue(userId, () => syncUser(userId, { force: true, providers: ["ics"] }));
  const saved = await connection(userId, "ics");
  if (saved?.syncError) return { ok: false as const, error: saved.syncError };
  return { ok: true as const };
}

export async function disconnectCalendar(userId: string, provider: "google" | "ics") {
  if (provider === "google") await revokeGoogle(userId);
  const db = getDb();
  await db.delete(calendarBusyBlocks).where(and(eq(calendarBusyBlocks.userId, userId), eq(calendarBusyBlocks.provider, provider)));
  await db.delete(calendarEventCache).where(and(eq(calendarEventCache.userId, userId), eq(calendarEventCache.provider, provider)));
  if (provider === "google") await db.delete(googleCalendars).where(eq(googleCalendars.userId, userId));
  await db.delete(calendarConnections).where(and(eq(calendarConnections.userId, userId), eq(calendarConnections.provider, provider)));
}

export async function saveGoogleSelection(userId: string, calendarIds: string[]) {
  const db = getDb();
  const rows = await db.select().from(googleCalendars).where(eq(googleCalendars.userId, userId));
  const allowed = new Set(rows.map((row) => row.calendarId));
  const chosen = [...new Set(calendarIds.filter((id) => allowed.has(id)))];
  if (chosen.length === 0) return { ok: false as const, error: "Pick at least one calendar." };
  for (const row of rows) {
    await db
      .update(googleCalendars)
      .set({ selected: chosen.includes(row.calendarId) })
      .where(and(eq(googleCalendars.userId, userId), eq(googleCalendars.calendarId, row.calendarId)));
  }
  await enqueue(userId, () => syncUser(userId, { force: true, providers: ["google"] }));
  const saved = await connection(userId, "google");
  if (saved?.status === "needs_reconnect") return { ok: false as const, error: "Reconnect Google Calendar." };
  if (saved?.syncError) return { ok: false as const, error: saved.syncError };
  return { ok: true as const };
}

export async function calendarSettings(userId: string) {
  await refreshCalendarsIfStale([userId]);
  const db = getDb();
  const [connections, calendars] = await Promise.all([
    db
      .select({
        provider: calendarConnections.provider,
        status: calendarConnections.status,
        feedHost: calendarConnections.feedHost,
        syncedAt: calendarConnections.syncedAt,
        syncError: calendarConnections.syncError,
      })
      .from(calendarConnections)
      .where(eq(calendarConnections.userId, userId)),
    db
      .select({
        calendarId: googleCalendars.calendarId,
        summary: googleCalendars.summary,
        primary: googleCalendars.primary,
        selected: googleCalendars.selected,
      })
      .from(googleCalendars)
      .where(eq(googleCalendars.userId, userId))
      .orderBy(asc(googleCalendars.summary)),
  ]);
  return {
    google: connections.find((row) => row.provider === "google") ?? null,
    ics: connections.find((row) => row.provider === "ics") ?? null,
    calendars,
  };
}

export async function loadOwnerCalendar(userId: string) {
  await refreshCalendarsIfStale([userId]);
  const db = getDb();
  const now = new Date();
  const until = horizon(now, EVENT_HORIZON_DAYS).end;
  const [connections, rows] = await Promise.all([
    db
      .select({
        provider: calendarConnections.provider,
        status: calendarConnections.status,
        syncError: calendarConnections.syncError,
        syncedAt: calendarConnections.syncedAt,
      })
      .from(calendarConnections)
      .where(eq(calendarConnections.userId, userId)),
    db
      .select({
        provider: calendarEventCache.provider,
        externalId: calendarEventCache.externalId,
        title: calendarEventCache.title,
        location: calendarEventCache.location,
        startsAt: calendarEventCache.startsAt,
        endsAt: calendarEventCache.endsAt,
        allDay: calendarEventCache.allDay,
      })
      .from(calendarEventCache)
      .where(and(eq(calendarEventCache.userId, userId), gt(calendarEventCache.endsAt, now), lt(calendarEventCache.startsAt, until)))
      .orderBy(asc(calendarEventCache.startsAt)),
  ]);
  const keys = rows.map((row) => sourceKey(row.provider, row.externalId));
  const shared = new Map<string, string>();
  if (keys.length > 0) {
    const linked = await db
      .select({ id: plans.id, calendarSourceKey: plans.calendarSourceKey, startsAt: plans.startsAt })
      .from(plans)
      .where(and(eq(plans.hostId, userId), inArray(plans.calendarSourceKey, keys)))
      .orderBy(asc(plans.startsAt));
    for (const plan of linked) {
      if (plan.calendarSourceKey && !shared.has(plan.calendarSourceKey)) shared.set(plan.calendarSourceKey, plan.id);
    }
  }
  return {
    connections,
    events: rows.map((row) => ({
      ...row,
      source: sourceKey(row.provider, row.externalId),
      sharedEventId: shared.get(sourceKey(row.provider, row.externalId)) ?? null,
    })),
  };
}

async function syncUser(userId: string, options: { force: boolean; providers?: Array<"google" | "ics"> }) {
  const rows = await getDb().select().from(calendarConnections).where(eq(calendarConnections.userId, userId));
  for (const row of rows) {
    if (row.provider !== "google" && row.provider !== "ics") continue;
    if (options.providers && !options.providers.includes(row.provider)) continue;
    if (!options.force && !due(row)) continue;
    if (row.provider === "google") await syncGoogle(userId);
    else await syncIcs(userId, row.feedCiphertext);
  }
}

function due(row: { status: string; syncedAt: Date | null; attemptedAt: Date | null; syncError: string | null }) {
  if (row.status === "needs_reconnect") return false;
  const now = Date.now();
  if (row.syncedAt && now - row.syncedAt.getTime() < SYNC_STALE_MS) return false;
  if (row.syncError && row.attemptedAt && now - row.attemptedAt.getTime() < SYNC_RETRY_MS) return false;
  return true;
}

async function syncGoogle(userId: string) {
  const token = await googleAccessToken(userId);
  if (!token.ok) {
    if (token.reconnect) await markReconnect(userId, "google");
    else await markAttempt(userId, "google", "Couldn't refresh Google Calendar.");
    return;
  }
  const now = new Date();
  const busyWindow = horizon(now, BUSY_HORIZON_DAYS);
  const eventWindow = horizon(now, EVENT_HORIZON_DAYS);
  const stored = await selectedIds(userId);
  const requested = stored.length > 0 ? stored : ["primary"];
  const read = await readGoogleCalendar({
    accessToken: token.token,
    calendarIds: requested,
    busy: busyWindow,
    events: eventWindow,
  });
  if (!read.ok) {
    if (read.reconnect) await markReconnect(userId, "google");
    else await markAttempt(userId, "google", "Couldn't refresh Google Calendar.");
    return;
  }
  await mergeCalendars(userId, read.calendars);
  const chosen = await selectedIds(userId);
  const fetchIds = chosen.length > 0 ? chosen : requested;
  let busy = read.busy;
  let events = read.events;
  if (!sameIds(fetchIds, requested)) {
    const again = await readGoogleCalendar({
      accessToken: token.token,
      calendarIds: fetchIds,
      busy: busyWindow,
      events: eventWindow,
    });
    if (!again.ok) {
      if (again.reconnect) await markReconnect(userId, "google");
      else await markAttempt(userId, "google", "Couldn't refresh Google Calendar.");
      return;
    }
    busy = again.busy;
    events = again.events;
  }
  await replaceCache(userId, "google", busy, events.filter((event) => overlaps(event.startsAt, event.endsAt, eventWindow.start, eventWindow.end)));
}

async function syncIcs(userId: string, ciphertext: string | null) {
  if (!ciphertext) {
    await markAttempt(userId, "ics", "Couldn't read the saved calendar link.");
    return;
  }
  let url = "";
  try {
    url = decryptFeedUrl(ciphertext);
  } catch {
    await markAttempt(userId, "ics", "Couldn't read the saved calendar link.");
    return;
  }
  const fetched = await fetchFeedText(url);
  if (!fetched.ok) {
    await markAttempt(userId, "ics", fetched.error);
    return;
  }
  const now = new Date();
  const busyWindow = horizon(now, BUSY_HORIZON_DAYS);
  const eventWindow = horizon(now, EVENT_HORIZON_DAYS);
  let parsed: ReturnType<typeof parseIcs>;
  try {
    parsed = parseIcs(fetched.text, busyWindow);
  } catch {
    await markAttempt(userId, "ics", "Couldn't read that calendar.");
    return;
  }
  const events = parsed.events.filter((event) => overlaps(event.startsAt, event.endsAt, eventWindow.start, eventWindow.end));
  await replaceCache(userId, "ics", parsed.busy, events);
}

async function replaceCache(
  userId: string,
  provider: "google" | "ics",
  busy: { startsAt: Date; endsAt: Date }[],
  events: OwnerEvent[],
) {
  const db = getDb();
  const now = new Date();
  await db.transaction(async (tx) => {
    await tx.delete(calendarBusyBlocks).where(and(eq(calendarBusyBlocks.userId, userId), eq(calendarBusyBlocks.provider, provider)));
    await tx.delete(calendarEventCache).where(and(eq(calendarEventCache.userId, userId), eq(calendarEventCache.provider, provider)));
    for (const chunk of chunks(busy.slice(0, 4000), 200)) {
      await tx.insert(calendarBusyBlocks).values(
        chunk.map((block) => ({
          id: crypto.randomUUID(),
          userId,
          provider,
          startsAt: block.startsAt,
          endsAt: block.endsAt,
        })),
      );
    }
    for (const chunk of chunks(dedupeEvents(events).slice(0, 500), 100)) {
      await tx.insert(calendarEventCache).values(
        chunk.map((event) => ({
          id: crypto.randomUUID(),
          userId,
          provider,
          externalId: event.externalId,
          title: event.title,
          location: event.location,
          startsAt: event.startsAt,
          endsAt: event.endsAt,
          allDay: event.allDay,
        })),
      );
    }
    await tx
      .update(calendarConnections)
      .set({ status: "active", syncedAt: now, attemptedAt: now, syncError: null, updatedAt: now })
      .where(and(eq(calendarConnections.userId, userId), eq(calendarConnections.provider, provider)));
  });
}

async function mergeCalendars(userId: string, calendars: { id: string; summary: string; primary: boolean }[]) {
  const db = getDb();
  const existing = await db.select().from(googleCalendars).where(eq(googleCalendars.userId, userId));
  const previous = new Map(existing.map((row) => [row.calendarId, row]));
  const incoming = calendars.length > 0 ? calendars : [{ id: "primary", summary: "Primary", primary: true }];
  const anySelected = existing.some((row) => row.selected);
  for (const calendar of incoming) {
    const prior = previous.get(calendar.id);
    const selected = prior ? prior.selected : !anySelected && (calendar.primary || calendar.id === "primary");
    if (prior) {
      await db
        .update(googleCalendars)
        .set({ summary: calendar.summary, primary: calendar.primary, selected })
        .where(and(eq(googleCalendars.userId, userId), eq(googleCalendars.calendarId, calendar.id)));
    } else {
      await db.insert(googleCalendars).values({
        userId,
        calendarId: calendar.id,
        summary: calendar.summary,
        primary: calendar.primary,
        selected,
      });
    }
  }
  const after = await db.select().from(googleCalendars).where(eq(googleCalendars.userId, userId));
  if (after.some((row) => row.selected) || after.length === 0) return;
  const fallback = after.find((row) => row.primary) ?? after[0];
  if (!fallback) return;
  await db
    .update(googleCalendars)
    .set({ selected: true })
    .where(and(eq(googleCalendars.userId, userId), eq(googleCalendars.calendarId, fallback.calendarId)));
}

async function googleAccessToken(userId: string): Promise<{ ok: true; token: string } | { ok: false; reconnect: boolean }> {
  const google = googleCredentials();
  if (!google) return { ok: false, reconnect: false };
  const row = await googleAccount(userId);
  if (!row) return { ok: false, reconnect: true };
  const stillValid = row.accessToken && row.accessTokenExpiresAt && row.accessTokenExpiresAt.getTime() > Date.now() + 60_000;
  if (stillValid && row.accessToken) return { ok: true, token: row.accessToken };
  if (!row.refreshToken) return { ok: false, reconnect: true };
  const refreshed = await refreshGoogleAccessToken({
    clientId: google.clientId,
    clientSecret: google.clientSecret,
    refreshToken: row.refreshToken,
  });
  if (!refreshed.ok) return { ok: false, reconnect: refreshed.reconnect };
  await getDb()
    .update(account)
    .set({
      accessToken: refreshed.accessToken,
      accessTokenExpiresAt: new Date(Date.now() + refreshed.expiresIn * 1000),
      ...(refreshed.refreshToken ? { refreshToken: refreshed.refreshToken } : {}),
      updatedAt: new Date(),
    })
    .where(eq(account.id, row.id));
  return { ok: true, token: refreshed.accessToken };
}

async function revokeGoogle(userId: string) {
  const token = await googleAccessToken(userId);
  if (token.ok) await revokeGoogleToken(token.token);
  const db = getDb();
  const accounts = await db
    .select({ id: account.id, providerId: account.providerId })
    .from(account)
    .where(eq(account.userId, userId));
  const google = accounts.find((row) => row.providerId === "google");
  if (!google) return;
  const hasOther = accounts.some((row) => row.providerId !== "google");
  if (hasOther) {
    try {
      await auth.api.unlinkAccount({
        body: { accountId: google.id },
        headers: await headers(),
      });
      return;
    } catch {
      // The Google login is still their account. Drop the tokens below.
    }
  }
  await db
    .update(account)
    .set({
      accessToken: null,
      refreshToken: null,
      idToken: null,
      accessTokenExpiresAt: null,
      refreshTokenExpiresAt: null,
      scope: null,
      updatedAt: new Date(),
    })
    .where(eq(account.id, google.id));
}

async function googleAccount(userId: string) {
  const [row] = await getDb()
    .select({
      id: account.id,
      scope: account.scope,
      accessToken: account.accessToken,
      refreshToken: account.refreshToken,
      accessTokenExpiresAt: account.accessTokenExpiresAt,
    })
    .from(account)
    .where(and(eq(account.userId, userId), eq(account.providerId, "google")))
    .limit(1);
  return row ?? null;
}

async function selectedIds(userId: string) {
  const rows = await getDb()
    .select({ calendarId: googleCalendars.calendarId })
    .from(googleCalendars)
    .where(and(eq(googleCalendars.userId, userId), eq(googleCalendars.selected, true)));
  return rows.map((row) => row.calendarId);
}

async function connection(userId: string, provider: "google" | "ics") {
  const [row] = await getDb()
    .select({
      status: calendarConnections.status,
      syncError: calendarConnections.syncError,
    })
    .from(calendarConnections)
    .where(and(eq(calendarConnections.userId, userId), eq(calendarConnections.provider, provider)))
    .limit(1);
  return row ?? null;
}

async function upsertConnection(
  userId: string,
  provider: "google" | "ics",
  patch: { status: string; syncError: string | null; feedCiphertext?: string; feedHost?: string },
) {
  const db = getDb();
  const now = new Date();
  const [existing] = await db
    .select({ id: calendarConnections.id })
    .from(calendarConnections)
    .where(and(eq(calendarConnections.userId, userId), eq(calendarConnections.provider, provider)))
    .limit(1);
  if (existing) {
    await db.update(calendarConnections).set({ ...patch, updatedAt: now }).where(eq(calendarConnections.id, existing.id));
    return;
  }
  await db.insert(calendarConnections).values({
    id: crypto.randomUUID(),
    userId,
    provider,
    ...patch,
  });
}

async function markReconnect(userId: string, provider: "google" | "ics") {
  await getDb()
    .update(calendarConnections)
    .set({
      status: "needs_reconnect",
      syncError: provider === "google" ? "Reconnect Google Calendar." : "That calendar link stopped working.",
      attemptedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(and(eq(calendarConnections.userId, userId), eq(calendarConnections.provider, provider)));
}

async function markAttempt(userId: string, provider: "google" | "ics", message: string) {
  await getDb()
    .update(calendarConnections)
    .set({
      syncError: message.slice(0, 200),
      attemptedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(and(eq(calendarConnections.userId, userId), eq(calendarConnections.provider, provider)));
}

function enqueue(userId: string, run: () => Promise<void>) {
  const previous = jobs.get(userId) ?? Promise.resolve();
  const job = previous
    .catch(() => undefined)
    .then(run)
    .finally(() => {
      if (jobs.get(userId) === job) jobs.delete(userId);
    });
  jobs.set(userId, job);
  return job;
}

function sameIds(left: string[], right: string[]) {
  if (left.length !== right.length) return false;
  const wanted = new Set(right);
  return left.every((id) => wanted.has(id));
}

function sourceKey(provider: string, externalId: string) {
  return `${provider}:${externalId}`;
}

function dedupeEvents(events: OwnerEvent[]) {
  const seen = new Set<string>();
  return events.filter((event) => {
    if (seen.has(event.externalId)) return false;
    seen.add(event.externalId);
    return true;
  });
}

function chunks<T>(items: T[], size: number) {
  const groups: T[][] = [];
  for (let index = 0; index < items.length; index += size) groups.push(items.slice(index, index + size));
  return groups;
}
