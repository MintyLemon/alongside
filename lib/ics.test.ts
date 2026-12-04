import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCalendar } from "./ics";

describe("ics", () => {
  it("publishes a timed event and escapes punctuation", () => {
    const calendar = buildCalendar("Alongside · Victor", [
      {
        id: "nets",
        title: "Nets vs Raptors",
        description: "Come join me, aisle if we can\nBuy together",
        location: "Barclays Center, Brooklyn",
        startsAt: new Date("2027-01-24T00:30:00.000Z"),
        endsAt: new Date("2027-01-24T03:30:00.000Z"),
      },
    ]);
    assert.match(calendar, /BEGIN:VCALENDAR/);
    assert.match(calendar, /SUMMARY:Nets vs Raptors/);
    assert.match(calendar, /DESCRIPTION:Come join me\\, aisle if we can\\nBuy together/);
    assert.match(calendar, /LOCATION:Barclays Center\\, Brooklyn/);
    assert.match(calendar, /UID:nets@alongside/);
    assert.match(calendar, /DTSTART:20270124T003000Z/);
    assert.match(calendar, /END:VCALENDAR/);
  });

  it("writes trip windows as all-day events with an exclusive end", () => {
    const calendar = buildCalendar("Alongside", [
      {
        id: "japan",
        title: "Trip window: Japan",
        description: "Rough dates",
        startsAt: new Date("2027-06-01T00:00:00.000Z"),
        endsAt: new Date("2027-09-01T00:00:00.000Z"),
        allDay: true,
        allDayStart: "2027-06-01",
        allDayEndExclusive: "2027-09-01",
      },
    ]);
    assert.match(calendar, /DTSTART;VALUE=DATE:20270601/);
    assert.match(calendar, /DTEND;VALUE=DATE:20270901/);
  });
});
