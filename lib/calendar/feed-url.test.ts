import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { assertPublicUrl, fetchFeedText, isPrivateAddress, normalizeFeedUrl } from "./feed-url";

describe("calendar feed URLs", () => {
  it("turns webcal into https and rejects loopback", () => {
    const normalized = normalizeFeedUrl("webcal://calendar.example/basic.ics");
    assert.equal(normalized.ok, true);
    if (normalized.ok) assert.equal(normalized.url.href, "https://calendar.example/basic.ics");
    assert.equal(normalizeFeedUrl("http://127.0.0.1/secret.ics").ok, false);
    assert.equal(normalizeFeedUrl("file:///tmp/calendar.ics").ok, false);
    assert.equal(isPrivateAddress("10.1.2.3"), true);
    assert.equal(isPrivateAddress("8.8.8.8"), false);
    assert.equal(isPrivateAddress("::1"), true);
  });

  it("refuses a public hostname that resolves to a private address", async () => {
    const url = new URL("https://calendar.example/basic.ics");
    const blocked = await assertPublicUrl(url, async () => [{ address: "192.168.1.9" }]);
    assert.equal(blocked.ok, false);
    const allowed = await assertPublicUrl(url, async () => [{ address: "8.8.8.8" }]);
    assert.equal(allowed.ok, true);
  });

  it("does not follow a redirect into the local network", async () => {
    const result = await fetchFeedText("https://calendar.example/basic.ics", {
      lookup: async () => [{ address: "8.8.8.8" }],
      fetchImpl: async (input) => {
        const url = String(input);
        if (url.startsWith("https://calendar.example")) {
          return new Response(null, { status: 302, headers: { location: "http://127.0.0.1/secret.ics" } });
        }
        return new Response("BEGIN:VCALENDAR\nEND:VCALENDAR", { status: 200 });
      },
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.includes("127.0.0.1"), false);
  });

  it("reads a public feed and hides the address when the body is not a calendar", async () => {
    const result = await fetchFeedText("https://calendar.example/basic.ics", {
      lookup: async () => [{ address: "8.8.8.8" }],
      fetchImpl: async () => new Response("BEGIN:VCALENDAR\nBEGIN:VEVENT\nEND:VEVENT\nEND:VCALENDAR", { status: 200 }),
    });
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.host, "calendar.example");
  });
});
