import { addDays, eachDay, weekdayUTC } from "./dates";

export type AvailabilityStatus = "busy" | "free";

export type PersonRef = {
  id: string;
  name: string;
};

export type Mark = {
  userId: string;
  day: string;
  status: AvailabilityStatus;
};

export type DayKind = "all-free" | "open" | "conflict";

export type DaySummary = {
  day: string;
  kind: DayKind;
  busy: PersonRef[];
  free: PersonRef[];
  unknown: PersonRef[];
};

export type WeekendOpening = {
  start: string;
  end: string;
  kind: "all-free" | "open";
};

export type Stretch = {
  start: string;
  end: string;
  days: number;
  kind: "all-free" | "open" | "mixed";
};

export function summarizeRange(people: PersonRef[], marks: Mark[], start: string, end: string) {
  const byUserDay = new Map<string, AvailabilityStatus>();
  for (const mark of marks) {
    byUserDay.set(`${mark.userId}:${mark.day}`, mark.status);
  }
  return eachDay(start, end).map((day) => {
    const busy: PersonRef[] = [];
    const free: PersonRef[] = [];
    const unknown: PersonRef[] = [];
    for (const person of people) {
      const status = byUserDay.get(`${person.id}:${day}`);
      if (status === "busy") busy.push(person);
      else if (status === "free") free.push(person);
      else unknown.push(person);
    }
    let kind: DayKind = "open";
    if (busy.length > 0) kind = "conflict";
    else if (people.length > 0 && free.length === people.length) kind = "all-free";
    return { day, kind, busy, free, unknown };
  });
}

export function openWeekends(days: DaySummary[]): WeekendOpening[] {
  const byDay = new Map(days.map((day) => [day.day, day]));
  const weekends: WeekendOpening[] = [];
  for (const day of days) {
    if (weekdayUTC(day.day) !== 6) continue;
    const sunday = byDay.get(addDays(day.day, 1));
    if (!sunday) continue;
    if (day.kind === "conflict" || sunday.kind === "conflict") continue;
    weekends.push({
      start: day.day,
      end: sunday.day,
      kind: day.kind === "all-free" && sunday.kind === "all-free" ? "all-free" : "open",
    });
  }
  return weekends;
}

export function openStretches(days: DaySummary[], minDays: number): Stretch[] {
  const stretches: Stretch[] = [];
  let run: DaySummary[] = [];
  const flush = () => {
    if (run.length >= minDays && run.length > 0) {
      const allFree = run.every((day) => day.kind === "all-free");
      const anyFree = run.some((day) => day.kind === "all-free");
      stretches.push({
        start: run[0].day,
        end: run[run.length - 1].day,
        days: run.length,
        kind: allFree ? "all-free" : anyFree ? "mixed" : "open",
      });
    }
    run = [];
  };
  for (const day of days) {
    if (day.kind === "conflict") flush();
    else run.push(day);
  }
  flush();
  return stretches;
}

export function groupMarks(
  marks: { day: string; status: AvailabilityStatus; note: string | null }[],
) {
  const sorted = [...marks].sort((a, b) => a.day.localeCompare(b.day));
  const groups: {
    start: string;
    end: string;
    status: AvailabilityStatus;
    note: string | null;
    days: string[];
  }[] = [];
  for (const mark of sorted) {
    const last = groups.at(-1);
    if (
      last &&
      last.status === mark.status &&
      (last.note ?? "") === (mark.note ?? "") &&
      addDays(last.end, 1) === mark.day
    ) {
      last.end = mark.day;
      last.days.push(mark.day);
    } else {
      groups.push({
        start: mark.day,
        end: mark.day,
        status: mark.status,
        note: mark.note,
        days: [mark.day],
      });
    }
  }
  return groups;
}
