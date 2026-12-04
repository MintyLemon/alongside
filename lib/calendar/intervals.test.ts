import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { blocksToBusyDays, daysTouched, mergeAvailability } from "./intervals";

describe("calendar days", () => {
  it("marks both Eastern dates when a block crosses midnight", () => {
    const start = new Date("2026-12-05T04:30:00.000Z");
    const end = new Date("2026-12-05T06:30:00.000Z");
    assert.deepEqual(daysTouched(start, end), ["2026-12-04", "2026-12-05"]);
  });

  it("does not include the next day when a block ends at midnight", () => {
    const start = new Date("2026-12-05T05:00:00.000Z");
    const end = new Date("2026-12-06T05:00:00.000Z");
    assert.deepEqual(daysTouched(start, end), ["2026-12-05"]);
  });

  it("lets a connected calendar override a manual free mark and keeps unknown days off the list", () => {
    const merged = mergeAvailability(
      [
        { userId: "v", day: "2026-12-05", status: "free", note: "hopeful" },
        { userId: "v", day: "2026-12-06", status: "busy", note: "trip" },
      ],
      [
        { userId: "v", day: "2026-12-05" },
        { userId: "z", day: "2026-12-05" },
      ],
    );
    const byKey = new Map(merged.map((mark) => [`${mark.userId}:${mark.day}`, mark]));
    assert.equal(byKey.get("v:2026-12-05")?.status, "busy");
    assert.equal(byKey.get("v:2026-12-05")?.note, "hopeful");
    assert.equal(byKey.get("v:2026-12-06")?.status, "busy");
    assert.equal(byKey.get("z:2026-12-05")?.status, "busy");
    assert.equal(byKey.get("z:2026-12-05")?.note, null);
    assert.equal(byKey.has("z:2026-12-07"), false);
    assert.equal(JSON.stringify(merged).includes("title"), false);
  });

  it("clips busy blocks to the requested days", () => {
    const days = blocksToBusyDays(
      [{ userId: "v", startsAt: new Date("2026-12-01T15:00:00.000Z"), endsAt: new Date("2026-12-01T16:00:00.000Z") }],
      "2026-12-02",
      "2026-12-08",
    );
    assert.deepEqual(days, []);
  });
});
