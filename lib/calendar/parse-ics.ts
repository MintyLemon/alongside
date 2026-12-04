import { formatInTimeZone } from "date-fns-tz";
import ical, { type CalendarResponse, type DateWithTimeZone, type ParameterValue, type VEvent, type VFreebusy } from "node-ical";
import { addDays, TIMEZONE } from "../dates";
import { allDayInterval, asBusy, type BusyInterval, overlaps } from "./intervals";

export type OwnerEvent = {
  externalId: string;
  title: string;
  location: string | null;
  startsAt: Date;
  endsAt: Date;
  allDay: boolean;
};

const MAX_EVENTS = 2000;

export function parseIcs(text: string, window: { start: Date; end: Date }) {
  const parsed = ical.parseICS(text);
  const events: OwnerEvent[] = [];
  for (const component of Object.values(parsed)) {
    if (!isEvent(component) || component.recurrenceid) continue;
    if (isCancelled(component) || isTransparent(component)) continue;
    if (component.rrule) {
      let instances: ReturnType<typeof ical.expandRecurringEvent> = [];
      try {
        instances = ical.expandRecurringEvent(component, {
          from: window.start,
          to: window.end,
          expandOngoing: true,
        });
      } catch {
        continue;
      }
      for (const instance of instances) {
        if (isCancelled(instance.event) || isTransparent(instance.event)) continue;
        const owner = toOwnerEvent(instance.event, instance.start, instance.end, instance.isFullDay, true);
        if (!owner || !overlaps(owner.startsAt, owner.endsAt, window.start, window.end)) continue;
        events.push(owner);
        if (events.length >= MAX_EVENTS) break;
      }
    } else {
      const owner = toOwnerEvent(component, component.start, component.end, isDateOnly(component), false);
      if (!owner || !overlaps(owner.startsAt, owner.endsAt, window.start, window.end)) continue;
      events.push(owner);
    }
    if (events.length >= MAX_EVENTS) break;
  }
  const busy = asBusy(events);
  for (const component of Object.values(parsed)) {
    if (!isFreeBusy(component)) continue;
    for (const period of component.freebusy ?? []) {
      if (period.type === "FREE") continue;
      const startsAt = toDate(period.start);
      const endsAt = toDate(period.end);
      if (!startsAt || !endsAt || endsAt <= startsAt) continue;
      if (!overlaps(startsAt, endsAt, window.start, window.end)) continue;
      busy.push({ startsAt, endsAt });
    }
  }
  return { events: dedupe(events), busy: dedupeBusy(busy) };
}

function toOwnerEvent(
  event: VEvent,
  startValue: DateWithTimeZone | undefined,
  endValue: DateWithTimeZone | undefined,
  allDay: boolean,
  recurring: boolean,
): OwnerEvent | null {
  const start = toDate(startValue);
  if (!start) return null;
  const end = toDate(endValue) ?? (allDay ? null : new Date(start.getTime() + 60 * 60 * 1000));
  let startsAt = start;
  let endsAt = end;
  if (allDay) {
    const startDay = localDay(start);
    const endDay = end ? localDay(end) : addDays(startDay, 1);
    const interval = allDayInterval(startDay, endDay <= startDay ? addDays(startDay, 1) : endDay);
    startsAt = interval.startsAt;
    endsAt = interval.endsAt;
  }
  if (!endsAt || endsAt <= startsAt) return null;
  const uid = event.uid || "event";
  const externalId = recurring ? `${uid}:${formatInTimeZone(startsAt, TIMEZONE, "yyyy-MM-dd'T'HH:mm")}` : uid;
  const title = propertyText(event.summary).trim() || "(No title)";
  const location = propertyText(event.location).trim();
  return {
    externalId: externalId.slice(0, 380),
    title: title.slice(0, 300),
    location: location ? location.slice(0, 160) : null,
    startsAt,
    endsAt,
    allDay,
  };
}

function isEvent(value: CalendarResponse[string]): value is VEvent {
  return !!value && typeof value === "object" && "type" in value && value.type === "VEVENT";
}

function isFreeBusy(value: CalendarResponse[string]): value is VFreebusy {
  return !!value && typeof value === "object" && "type" in value && value.type === "VFREEBUSY";
}

function isCancelled(event: { status?: string | null }) {
  return event.status?.toUpperCase() === "CANCELLED";
}

function isTransparent(event: { transparency?: string | null }) {
  return event.transparency?.toUpperCase() === "TRANSPARENT";
}

function isDateOnly(event: VEvent) {
  return event.datetype === "date";
}

function toDate(value: Date | undefined) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

function localDay(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function propertyText(value: ParameterValue | undefined) {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object" && "val" in value && typeof value.val === "string") return value.val;
  return "";
}

function dedupe(events: OwnerEvent[]) {
  const seen = new Set<string>();
  return events.filter((event) => {
    if (seen.has(event.externalId)) return false;
    seen.add(event.externalId);
    return true;
  });
}

function dedupeBusy(busy: BusyInterval[]) {
  const seen = new Set<string>();
  return busy.filter((interval) => {
    const key = `${interval.startsAt.toISOString()}:${interval.endsAt.toISOString()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
