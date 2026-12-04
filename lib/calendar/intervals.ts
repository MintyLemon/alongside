import { fromZonedTime, formatInTimeZone } from "date-fns-tz";
import { addDays, eachDay, TIMEZONE } from "../dates";

export type BusyInterval = {
  startsAt: Date;
  endsAt: Date;
};

export type DayMark = {
  userId: string;
  day: string;
  status: "busy" | "free";
  note: string | null;
};

export function horizon(now: Date, days: number) {
  return { start: now, end: new Date(now.getTime() + days * 24 * 60 * 60 * 1000) };
}

export function overlaps(start: Date, end: Date, windowStart: Date, windowEnd: Date) {
  return start < windowEnd && end > windowStart;
}

/** Calendar dates in Eastern time touched by a half-open interval. */
export function daysTouched(start: Date, end: Date) {
  if (!(start instanceof Date) || !(end instanceof Date)) return [];
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) return [];
  const last = new Date(end.getTime() - 1);
  const firstDay = formatInTimeZone(start, TIMEZONE, "yyyy-MM-dd");
  const lastDay = formatInTimeZone(last, TIMEZONE, "yyyy-MM-dd");
  return eachDay(firstDay, lastDay);
}

export function boundsForDays(from: string, to: string) {
  return {
    start: fromZonedTime(`${from}T00:00:00`, TIMEZONE),
    end: fromZonedTime(`${addDays(to, 1)}T00:00:00`, TIMEZONE),
  };
}

export function allDayInterval(startDate: string, endDateExclusive: string): BusyInterval {
  return {
    startsAt: fromZonedTime(`${startDate}T00:00:00`, TIMEZONE),
    endsAt: fromZonedTime(`${endDateExclusive}T00:00:00`, TIMEZONE),
  };
}

export function blocksToBusyDays(
  blocks: { userId: string; startsAt: Date; endsAt: Date }[],
  from: string,
  to: string,
) {
  const seen = new Set<string>();
  const days: { userId: string; day: string }[] = [];
  for (const block of blocks) {
    for (const day of daysTouched(block.startsAt, block.endsAt)) {
      if (day < from || day > to) continue;
      const key = `${block.userId}:${day}`;
      if (seen.has(key)) continue;
      seen.add(key);
      days.push({ userId: block.userId, day });
    }
  }
  return days;
}

/**
 * Calendar busy wins over a manual "free" mark. A day with neither stays unknown,
 * which the overlap view already treats as "not a yes".
 */
export function mergeAvailability(
  manual: DayMark[],
  calendarBusy: { userId: string; day: string }[],
): DayMark[] {
  const byKey = new Map<string, DayMark>();
  for (const mark of manual) {
    byKey.set(`${mark.userId}:${mark.day}`, {
      userId: mark.userId,
      day: mark.day,
      status: mark.status === "free" ? "free" : "busy",
      note: mark.note,
    });
  }
  for (const busy of calendarBusy) {
    const key = `${busy.userId}:${busy.day}`;
    const existing = byKey.get(key);
    if (existing) existing.status = "busy";
    else byKey.set(key, { userId: busy.userId, day: busy.day, status: "busy", note: null });
  }
  return [...byKey.values()];
}

/** Drop everything except the interval. Busy rows must not carry a title. */
export function asBusy(events: { startsAt: Date; endsAt: Date }[]): BusyInterval[] {
  return events
    .filter((event) => event.endsAt > event.startsAt)
    .map((event) => ({ startsAt: event.startsAt, endsAt: event.endsAt }));
}
