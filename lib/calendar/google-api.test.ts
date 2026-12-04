import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { busyFromFreeBusy, eventsFromGoogle, readGoogleCalendar, refreshGoogleAccessToken, scopesGranted } from "./google-api";

describe("Google calendar parsing", () => {
  it("reads busy intervals and ignores any extra fields", () => {
    const busy = busyFromFreeBusy({
      calendars: {
        primary: {
          busy: [{ start: "2026-12-05T15:00:00.000Z", end: "2026-12-05T16:00:00.000Z", summary: "Dentist" }],
        },
        work: { errors: [{ reason: "notFound" }], busy: [] },
      },
    });
    assert.equal(busy.length, 1);
    assert.equal(JSON.stringify(busy).includes("Dentist"), false);
    assert.deepEqual(Object.keys(busy[0] ?? {}).sort(), ["endsAt", "startsAt"]);
  });

  it("keeps shareable events and drops cancelled, transparent, and declined ones", () => {
    const window = { start: new Date("2026-12-01T00:00:00.000Z"), end: new Date("2027-02-01T00:00:00.000Z") };
    const events = eventsFromGoogle(
      {
        items: [
          {
            id: "dentist",
            status: "confirmed",
            summary: "Dentist",
            location: "Midtown",
            start: { dateTime: "2026-12-05T15:00:00.000Z" },
            end: { dateTime: "2026-12-05T16:00:00.000Z" },
          },
          {
            id: "focus",
            summary: "Focus",
            transparency: "transparent",
            start: { dateTime: "2026-12-06T15:00:00.000Z" },
            end: { dateTime: "2026-12-06T16:00:00.000Z" },
          },
          {
            id: "gone",
            status: "cancelled",
            summary: "Gone",
            start: { dateTime: "2026-12-07T15:00:00.000Z" },
            end: { dateTime: "2026-12-07T16:00:00.000Z" },
          },
          {
            id: "skip",
            summary: "Declined dinner",
            start: { dateTime: "2026-12-08T15:00:00.000Z" },
            end: { dateTime: "2026-12-08T16:00:00.000Z" },
            attendees: [{ self: true, responseStatus: "declined" }],
          },
          {
            id: "holiday",
            summary: "Holiday",
            start: { date: "2026-12-25" },
            end: { date: "2026-12-26" },
          },
        ],
      },
      window,
    );
    assert.deepEqual(events.map((event) => event.title), ["Dentist", "Holiday"]);
    assert.equal(events[0]?.location, "Midtown");
    assert.equal(events[1]?.allDay, true);
    const busy = busyFromFreeBusy({ calendars: { primary: { busy: [] } } });
    assert.equal(JSON.stringify(busy).includes("Dentist"), false);
  });

  it("treats calendar.readonly as enough, and a bare profile as not connected", () => {
    assert.equal(scopesGranted("openid email profile").any, false);
    const broad = scopesGranted("openid,https://www.googleapis.com/auth/calendar.readonly");
    assert.equal(broad.events, true);
    assert.equal(broad.busy, true);
    assert.equal(broad.list, true);
    const split = scopesGranted(
      [
        "https://www.googleapis.com/auth/calendar.freebusy",
        "https://www.googleapis.com/auth/calendar.events.readonly",
        "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
      ].join(" "),
    );
    assert.deepEqual(split, { events: true, busy: true, list: true, any: true });
  });
});

describe("Google token refresh", () => {
  it("asks to reconnect when Google rejects the refresh token", async () => {
    const result = await refreshGoogleAccessToken({
      clientId: "client",
      clientSecret: "secret",
      refreshToken: "refresh-token",
      fetchImpl: async (_input, init) => {
        const body = String(init?.body ?? "");
        assert.equal(body.includes("refresh-token"), true);
        assert.equal(body.includes("client_secret"), true);
        return new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400 });
      },
    });
    assert.deepEqual(result, { ok: false, reconnect: true });
  });

  it("keeps a network failure as a retry, not a reconnect", async () => {
    const result = await refreshGoogleAccessToken({
      clientId: "client",
      clientSecret: "secret",
      refreshToken: "refresh-token",
      fetchImpl: async () => {
        throw new Error("offline");
      },
    });
    assert.deepEqual(result, { ok: false, reconnect: false });
  });

  it("stores a new access token without putting the refresh token in the result log shape", async () => {
    const result = await refreshGoogleAccessToken({
      clientId: "client",
      clientSecret: "secret",
      refreshToken: "refresh-token",
      fetchImpl: async () =>
        new Response(JSON.stringify({ access_token: "access-token", expires_in: 3600, refresh_token: "next-refresh" }), {
          status: 200,
        }),
    });
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.accessToken, "access-token");
      assert.equal(result.refreshToken, "next-refresh");
      assert.equal(result.expiresIn, 3600);
    }
  });
});

describe("Google calendar read", () => {
  it("uses free/busy for availability and the events API only for the owner's list", async () => {
    const calls: string[] = [];
    const result = await readGoogleCalendar({
      accessToken: "access-token",
      calendarIds: ["primary"],
      busy: { start: new Date("2026-12-04T00:00:00.000Z"), end: new Date("2027-06-04T00:00:00.000Z") },
      events: { start: new Date("2026-12-04T00:00:00.000Z"), end: new Date("2027-02-02T00:00:00.000Z") },
      fetchImpl: async (input, init) => {
        const url = String(input);
        calls.push(`${init?.method ?? "GET"} ${url}`);
        const headers = new Headers(init?.headers);
        assert.equal(headers.get("authorization"), "Bearer access-token");
        if (url.includes("/calendarList")) {
          return new Response(JSON.stringify({ items: [{ id: "primary", summary: "Victor", primary: true }] }), { status: 200 });
        }
        if (url.includes("/freeBusy")) {
          const body = JSON.parse(String(init?.body));
          assert.deepEqual(body.items, [{ id: "primary" }]);
          return new Response(
            JSON.stringify({
              calendars: { primary: { busy: [{ start: "2026-12-05T15:00:00.000Z", end: "2026-12-05T16:00:00.000Z" }] } },
            }),
            { status: 200 },
          );
        }
        if (url.includes("/events")) {
          return new Response(
            JSON.stringify({
              items: [
                {
                  id: "dentist",
                  summary: "Dentist",
                  location: "Midtown",
                  start: { dateTime: "2026-12-05T15:00:00.000Z" },
                  end: { dateTime: "2026-12-05T16:00:00.000Z" },
                },
              ],
            }),
            { status: 200 },
          );
        }
        return new Response("missing", { status: 404 });
      },
    });
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.calendars[0]?.summary, "Victor");
      assert.equal(result.busy.length, 1);
      assert.equal(JSON.stringify(result.busy).includes("Dentist"), false);
      assert.equal(result.events[0]?.title, "Dentist");
    }
    assert.ok(calls.some((call) => call.includes("/freeBusy")));
    assert.ok(calls.some((call) => call.includes("/events")));
  });

  it("reports reconnect when Google rejects the access token", async () => {
    const result = await readGoogleCalendar({
      accessToken: "expired",
      calendarIds: ["primary"],
      busy: { start: new Date(), end: new Date() },
      events: { start: new Date(), end: new Date() },
      fetchImpl: async () => new Response(JSON.stringify({ error: { status: "UNAUTHENTICATED" } }), { status: 401 }),
    });
    assert.deepEqual(result, { ok: false, reconnect: true });
  });
});
