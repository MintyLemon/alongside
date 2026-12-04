import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { daysInMonthGrid, monthNavLabel } from "./dates";

describe("month navigation labels", () => {
  it("drops the year when the target stays in the year on screen", () => {
    assert.equal(monthNavLabel("2026-11", "2026-12"), "November");
  });

  it("includes the year when the target crosses into another year", () => {
    assert.equal(monthNavLabel("2027-01", "2026-12"), "January 2027");
    assert.equal(monthNavLabel("2026-12", "2027-01"), "December 2026");
  });
});

describe("month grid", () => {
  it("lines December 2026 up with Tuesday the 1st and Friday the 4th", () => {
    const cells = daysInMonthGrid("2026-12");
    assert.equal(cells.length % 7, 0);
    assert.deepEqual(cells.slice(0, 7), [
      null,
      null,
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
    ]);
    assert.equal(cells.at(-3), "2026-12-31");
    assert.equal(cells.at(-2), null);
    assert.equal(cells.at(-1), null);
  });
});
