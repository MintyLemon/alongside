import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fetchFeedText } from "./feed-url";
import { parseIcs } from "./parse-ics";

const PUBLIC_HOLIDAYS = "https://calendar.google.com/calendar/ical/en.usa%23holiday%40group.v.calendar.google.com/public/basic.ics";

describe("public ICS feed", () => {
  it("fetches the US holiday calendar and turns events into busy time without titles", { timeout: 20000 }, async () => {
    const fetched = await fetchFeedText(PUBLIC_HOLIDAYS);
    assert.equal(fetched.ok, true, fetched.ok ? "" : fetched.error);
    if (!fetched.ok) return;
    const window = { start: new Date("2020-01-01T00:00:00.000Z"), end: new Date("2030-01-01T00:00:00.000Z") };
    // Google publishes this holiday calendar as transparent, so it must not block anyone.
    const asPublished = parseIcs(fetched.text, window);
    assert.equal(asPublished.events.length, 0);
    assert.equal(asPublished.busy.length, 0);
    // The same feed, with one holiday marked opaque, is what a normal personal calendar looks like.
    const opaque = fetched.text.replace("TRANSP:TRANSPARENT", "TRANSP:OPAQUE");
    const parsed = parseIcs(opaque, window);
    assert.ok(parsed.events.length > 0);
    assert.match(parsed.events[0]?.title ?? "", /Martin Luther King/);
    const busy = JSON.stringify(parsed.busy);
    assert.ok(parsed.busy.length > 0);
    assert.equal(busy.includes("Martin"), false);
    assert.equal(busy.includes("title"), false);
    for (const event of parsed.events) {
      assert.equal(busy.includes(event.title), false);
    }
  });
});
