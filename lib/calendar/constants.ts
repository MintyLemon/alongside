export const FREEBUSY_SCOPE = "https://www.googleapis.com/auth/calendar.freebusy";
export const EVENTS_READONLY_SCOPE = "https://www.googleapis.com/auth/calendar.events.readonly";
export const CALENDAR_LIST_SCOPE = "https://www.googleapis.com/auth/calendar.calendarlist.readonly";

/** Incremental scopes requested by "Connect Google Calendar", not by sign-in. */
export const GOOGLE_CALENDAR_SCOPES = [FREEBUSY_SCOPE, EVENTS_READONLY_SCOPE, CALENDAR_LIST_SCOPE] as const;

export const BUSY_HORIZON_DAYS = 183;
export const EVENT_HORIZON_DAYS = 60;
export const SYNC_STALE_MS = 60 * 60 * 1000;
export const SYNC_RETRY_MS = 5 * 60 * 1000;

export const BROAD_READ_SCOPES = [
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/calendar",
] as const;
