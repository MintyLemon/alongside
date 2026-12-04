import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { openStretches, openWeekends, summarizeRange, type PersonRef } from "./overlap";

const people: PersonRef[] = [
  { id: "v", name: "Victor" },
  { id: "z", name: "Ziyue" },
  { id: "k", name: "Kieran" },
];

describe("overlap", () => {
  it("marks a day all-free only when every person is explicitly free", () => {
    const days = summarizeRange(
      people,
      [
        { userId: "v", day: "2027-06-05", status: "free" },
        { userId: "z", day: "2027-06-05", status: "free" },
        { userId: "k", day: "2027-06-05", status: "free" },
        { userId: "v", day: "2027-06-06", status: "free" },
        { userId: "z", day: "2027-06-06", status: "free" },
      ],
      "2027-06-05",
      "2027-06-06",
    );
    assert.equal(days[0]?.kind, "all-free");
    assert.equal(days[1]?.kind, "open");
    assert.deepEqual(
      days[1]?.unknown.map((person) => person.name),
      ["Kieran"],
    );
  });

  it("treats any booking as a conflict and names who is busy", () => {
    const days = summarizeRange(
      people,
      [{ userId: "k", day: "2027-06-12", status: "busy" }],
      "2027-06-12",
      "2027-06-12",
    );
    assert.equal(days[0]?.kind, "conflict");
    assert.deepEqual(
      days[0]?.busy.map((person) => person.name),
      ["Kieran"],
    );
  });

  it("keeps a weekend only when both Saturday and Sunday are clear", () => {
    const days = summarizeRange(
      people,
      [
        { userId: "v", day: "2027-06-05", status: "free" },
        { userId: "z", day: "2027-06-05", status: "free" },
        { userId: "k", day: "2027-06-05", status: "free" },
        { userId: "v", day: "2027-06-06", status: "free" },
        { userId: "z", day: "2027-06-06", status: "free" },
        { userId: "k", day: "2027-06-06", status: "free" },
        { userId: "k", day: "2027-06-13", status: "busy" },
      ],
      "2027-06-05",
      "2027-06-13",
    );
    const weekends = openWeekends(days);
    assert.deepEqual(
      weekends.map((weekend) => weekend.start),
      ["2027-06-05"],
    );
    assert.equal(weekends[0]?.kind, "all-free");
  });

  it("splits stretches around a booked day", () => {
    const days = summarizeRange(
      [{ id: "v", name: "Victor" }],
      [
        { userId: "v", day: "2027-07-03", status: "busy" },
      ],
      "2027-07-01",
      "2027-07-06",
    );
    const stretches = openStretches(days, 2);
    assert.deepEqual(
      stretches.map((stretch) => [stretch.start, stretch.end, stretch.days]),
      [
        ["2027-07-01", "2027-07-02", 2],
        ["2027-07-04", "2027-07-06", 3],
      ],
    );
  });
});
