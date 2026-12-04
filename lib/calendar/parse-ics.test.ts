import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseIcs } from "./parse-ics";

const fixture = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Alongside//Test//EN
BEGIN:VEVENT
UID:weekly@test
SUMMARY:Standup
LOCATION:Kitchen
DTSTART:20261207T150000Z
DTEND:20261207T153000Z
RRULE:FREQ=WEEKLY;COUNT=3
TRANSP:OPAQUE
END:VEVENT
BEGIN:VEVENT
UID:clear@test
SUMMARY:Focus block
DTSTART:20261208T150000Z
DTEND:20261208T160000Z
TRANSP:TRANSPARENT
END:VEVENT
BEGIN:VEVENT
UID:holiday@test
SUMMARY:Day off
DTSTART;VALUE=DATE:20261225
DTEND;VALUE=DATE:20261226
END:VEVENT
BEGIN:VEVENT
UID:cancelled@test
SUMMARY:Nope
STATUS:CANCELLED
DTSTART:20261209T150000Z
DTEND:20261209T160000Z
END:VEVENT
BEGIN:VFREEBUSY
UID:busy-only@test
FREEBUSY;FBTYPE=BUSY:20261210T150000Z/20261210T160000Z
FREEBUSY;FBTYPE=FREE:20261211T150000Z/20261211T160000Z
END:VFREEBUSY
END:VCALENDAR
`;

describe("parse ICS", () => {
  const window = { start: new Date("2026-12-01T00:00:00.000Z"), end: new Date("2027-06-01T00:00:00.000Z") };

  it("keeps real events, expands a weekly rule, and drops cancelled or transparent ones", () => {
    const parsed = parseIcs(fixture, window);
    const titles = parsed.events.map((event) => event.title).sort();
    assert.deepEqual(titles, ["Day off", "Standup", "Standup", "Standup"]);
    const standup = parsed.events.find((event) => event.externalId.startsWith("weekly@test"));
    assert.equal(standup?.location, "Kitchen");
    assert.equal(parsed.events.some((event) => event.title === "Focus block"), false);
    assert.equal(parsed.events.some((event) => event.title === "Nope"), false);
  });

  it("stores busy time without titles, including a free/busy component", () => {
    const parsed = parseIcs(fixture, window);
    const encoded = JSON.stringify(parsed.busy);
    assert.equal(encoded.includes("Standup"), false);
    assert.equal(encoded.includes("Kitchen"), false);
    assert.equal(encoded.includes("Day off"), false);
    assert.equal(encoded.includes("title"), false);
    assert.equal(parsed.busy.length, 5);
    assert.ok(parsed.busy.every((interval) => interval.endsAt > interval.startsAt));
  });
});
