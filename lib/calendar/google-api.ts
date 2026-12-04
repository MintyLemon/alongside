import { allDayInterval, asBusy, type BusyInterval, overlaps } from "./intervals";
import { addDays } from "../dates";
import type { OwnerEvent } from "./parse-ics";

export type GoogleCalendarInfo = {
  id: string;
  summary: string;
  primary: boolean;
};

export type GoogleRead =
  | { ok: true; calendars: GoogleCalendarInfo[]; busy: BusyInterval[]; events: OwnerEvent[] }
  | { ok: false; reconnect: boolean };

type FetchLike = typeof fetch;

export function scopesGranted(scope: string | null | undefined) {
  const parts = new Set((scope ?? "").split(/[\s,]+/).map((part) => part.trim()).filter(Boolean));
  const broad = parts.has("https://www.googleapis.com/auth/calendar.readonly") || parts.has("https://www.googleapis.com/auth/calendar");
  const events = broad || parts.has("https://www.googleapis.com/auth/calendar.events.readonly");
  const busy = broad || events || parts.has("https://www.googleapis.com/auth/calendar.freebusy");
  const list = broad || parts.has("https://www.googleapis.com/auth/calendar.calendarlist.readonly") || parts.has("https://www.googleapis.com/auth/calendar.calendarlist");
  return { events, busy, list, any: events || busy };
}

export async function refreshGoogleAccessToken(
  input: { clientId: string; clientSecret: string; refreshToken: string; fetchImpl?: FetchLike },
): Promise<{ ok: true; accessToken: string; expiresIn: number; refreshToken?: string } | { ok: false; reconnect: boolean }> {
  try {
    const response = await (input.fetchImpl ?? fetch)("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: input.clientId,
        client_secret: input.clientSecret,
        refresh_token: input.refreshToken,
        grant_type: "refresh_token",
      }),
      signal: AbortSignal.timeout(8000),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const code = readError(payload);
      return { ok: false, reconnect: code === "invalid_grant" || response.status === 401 };
    }
    const accessToken = readString(payload, "access_token");
    const expiresIn = readNumber(payload, "expires_in") ?? 3600;
    const refreshToken = readString(payload, "refresh_token") ?? undefined;
    if (!accessToken) return { ok: false, reconnect: true };
    return { ok: true, accessToken, expiresIn, refreshToken };
  } catch {
    return { ok: false, reconnect: false };
  }
}

export async function readGoogleCalendar(input: {
  accessToken: string;
  calendarIds: string[];
  busy: { start: Date; end: Date };
  events: { start: Date; end: Date };
  fetchImpl?: FetchLike;
}): Promise<GoogleRead> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const listed = await getJson("https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=250", input.accessToken, fetchImpl);
  if (!listed.ok) return listed;
  const calendars = calendarsFromList(listed.body);
  let pageToken = readString(listed.body, "nextPageToken");
  let pages = 0;
  while (pageToken && pages < 4) {
    pages += 1;
    const next = await getJson(
      `https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=250&pageToken=${encodeURIComponent(pageToken)}`,
      input.accessToken,
      fetchImpl,
    );
    if (!next.ok) break;
    calendars.push(...calendarsFromList(next.body));
    pageToken = readString(next.body, "nextPageToken");
  }
  const ids = input.calendarIds.length > 0 ? input.calendarIds : ["primary"];
  const freeBusy = await postJson(
    "https://www.googleapis.com/calendar/v3/freeBusy",
    input.accessToken,
    {
      timeMin: input.busy.start.toISOString(),
      timeMax: input.busy.end.toISOString(),
      items: ids.map((id) => ({ id })),
    },
    fetchImpl,
  );
  if (!freeBusy.ok) return freeBusy;
  const events: OwnerEvent[] = [];
  for (const calendarId of ids) {
    const listedEvents = await listEvents(calendarId, input.events, input.accessToken, fetchImpl);
    if (!listedEvents.ok) return listedEvents;
    events.push(...listedEvents.events);
    if (events.length >= 500) break;
  }
  return {
    ok: true,
    calendars: dedupeCalendars(calendars),
    busy: busyFromFreeBusy(freeBusy.body),
    events: events.slice(0, 500),
  };
}

export function busyFromFreeBusy(body: unknown): BusyInterval[] {
  const calendars = readRecord(body, "calendars");
  const intervals: BusyInterval[] = [];
  for (const calendar of Object.values(calendars ?? {})) {
    const busy = readArray(calendar, "busy");
    for (const block of busy) {
      const start = readDate(block, "start");
      const end = readDate(block, "end");
      if (!start || !end || end <= start) continue;
      intervals.push({ startsAt: start, endsAt: end });
    }
  }
  return asBusy(intervals);
}

export function eventsFromGoogle(body: unknown, window: { start: Date; end: Date }): OwnerEvent[] {
  const items = readArray(body, "items");
  const events: OwnerEvent[] = [];
  for (const item of items) {
    if (readString(item, "status") === "cancelled") continue;
    if (readString(item, "transparency") === "transparent") continue;
    if (declined(item)) continue;
    const id = readString(item, "id");
    if (!id) continue;
    const startDate = readString(readRecord(item, "start"), "date");
    const endDate = readString(readRecord(item, "end"), "date");
    const startTime = readDate(readRecord(item, "start") ?? {}, "dateTime");
    const endTime = readDate(readRecord(item, "end") ?? {}, "dateTime");
    const allDay = Boolean(startDate);
    let startsAt = startTime;
    let endsAt = endTime;
    if (allDay && startDate) {
      const interval = allDayInterval(startDate, endDate && endDate > startDate ? endDate : addDays(startDate, 1));
      startsAt = interval.startsAt;
      endsAt = interval.endsAt;
    }
    if (!startsAt || !endsAt || endsAt <= startsAt) continue;
    if (!overlaps(startsAt, endsAt, window.start, window.end)) continue;
    const title = (readString(item, "summary") || "(No title)").slice(0, 300);
    const location = readString(item, "location");
    events.push({
      externalId: id.slice(0, 380),
      title,
      location: location ? location.slice(0, 160) : null,
      startsAt,
      endsAt,
      allDay,
    });
  }
  return events;
}

export async function revokeGoogleToken(accessToken: string, fetchImpl: FetchLike = fetch) {
  try {
    await fetchImpl("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: accessToken }),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    // Disconnect still removes the local copy when Google is unreachable.
  }
}

function calendarsFromList(body: unknown): GoogleCalendarInfo[] {
  return readArray(body, "items").flatMap((item) => {
    const id = readString(item, "id");
    if (!id) return [];
    return [{
      id,
      summary: (readString(item, "summary") || id).slice(0, 200),
      primary: readBoolean(item, "primary"),
    }];
  });
}

async function listEvents(
  calendarId: string,
  window: { start: Date; end: Date },
  accessToken: string,
  fetchImpl: FetchLike,
) {
  const events: OwnerEvent[] = [];
  let pageToken = "";
  for (let page = 0; page < 4; page += 1) {
    const params = new URLSearchParams({
      timeMin: window.start.toISOString(),
      timeMax: window.end.toISOString(),
      singleEvents: "true",
      orderBy: "startTime",
      maxResults: "250",
      showDeleted: "false",
    });
    if (pageToken) params.set("pageToken", pageToken);
    const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${params}`;
    const result = await getJson(url, accessToken, fetchImpl);
    if (!result.ok) {
      if (result.reconnect) return result;
      return { ok: true as const, events };
    }
    events.push(...eventsFromGoogle(result.body, window));
    pageToken = readString(result.body, "nextPageToken") ?? "";
    if (!pageToken) break;
  }
  return { ok: true as const, events };
}

async function getJson(url: string, accessToken: string, fetchImpl: FetchLike) {
  return requestJson(url, accessToken, { method: "GET" }, fetchImpl);
}

async function postJson(url: string, accessToken: string, body: unknown, fetchImpl: FetchLike) {
  return requestJson(
    url,
    accessToken,
    { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) },
    fetchImpl,
  );
}

async function requestJson(url: string, accessToken: string, init: RequestInit, fetchImpl: FetchLike): Promise<{ ok: true; body: unknown } | { ok: false; reconnect: boolean }> {
  try {
    const headers = new Headers(init.headers);
    headers.set("authorization", `Bearer ${accessToken}`);
    const response = await fetchImpl(url, { ...init, headers, signal: AbortSignal.timeout(8000) });
    const body = await response.json().catch(() => null);
    if (response.ok) return { ok: true, body };
    const code = readError(body);
    const reconnect = response.status === 401 || code === "invalid_grant" || code === "insufficientPermissions";
    return { ok: false, reconnect };
  } catch {
    return { ok: false, reconnect: false };
  }
}

function declined(item: Record<string, unknown>) {
  return readArray(item, "attendees").some((attendee) => readBoolean(attendee, "self") && readString(attendee, "responseStatus") === "declined");
}

function dedupeCalendars(calendars: GoogleCalendarInfo[]) {
  const seen = new Set<string>();
  return calendars.filter((calendar) => {
    if (seen.has(calendar.id)) return false;
    seen.add(calendar.id);
    return true;
  });
}

function readRecord(value: unknown, key: string) {
  if (!value || typeof value !== "object") return null;
  const record = (value as Record<string, unknown>)[key];
  if (!record || typeof record !== "object") return null;
  return record as Record<string, unknown>;
}

function readArray(value: unknown, key: string) {
  if (!value || typeof value !== "object") return [];
  const record = (value as Record<string, unknown>)[key];
  if (!Array.isArray(record)) return [];
  return record.filter((item): item is Record<string, unknown> => !!item && typeof item === "object");
}

function readString(value: unknown, key: string) {
  if (!value || typeof value !== "object") return null;
  const record = (value as Record<string, unknown>)[key];
  return typeof record === "string" && record.trim() ? record : null;
}

function readNumber(value: unknown, key: string) {
  if (!value || typeof value !== "object") return null;
  const record = (value as Record<string, unknown>)[key];
  return typeof record === "number" && Number.isFinite(record) ? record : null;
}

function readBoolean(value: unknown, key: string) {
  if (!value || typeof value !== "object") return false;
  return (value as Record<string, unknown>)[key] === true;
}

function readDate(value: unknown, key: string) {
  const raw = readString(value, key);
  if (!raw) return null;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

function readError(value: unknown) {
  if (!value || typeof value !== "object") return "";
  const direct = (value as Record<string, unknown>).error;
  if (typeof direct === "string") return direct;
  if (direct && typeof direct === "object") {
    const nested = (direct as Record<string, unknown>).status ?? (direct as Record<string, unknown>).message;
    if (typeof nested === "string") return nested;
  }
  return "";
}
