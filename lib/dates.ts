import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

export const TIMEZONE = "America/New_York";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export function parseISODate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function formatISODate(date: Date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(iso: string, amount: number) {
  const date = parseISODate(iso);
  date.setUTCDate(date.getUTCDate() + amount);
  return formatISODate(date);
}

export function eachDay(start: string, end: string) {
  if (!start || !end || end < start) return [];
  const days: string[] = [];
  for (let day = start; day <= end; day = addDays(day, 1)) {
    days.push(day);
    if (days.length > 800) break;
  }
  return days;
}

export function weekdayUTC(iso: string) {
  return parseISODate(iso).getUTCDay();
}

export function todayInZone(now = new Date()) {
  return formatInTimeZone(now, TIMEZONE, "yyyy-MM-dd");
}

export function shiftMonth(month: string, delta: number) {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  return `${MONTHS_LONG[monthNumber - 1]} ${year}`;
}

/** Month name for prev/next controls. The year is included only when it differs from the month on screen. */
export function monthNavLabel(month: string, relativeTo: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const [relativeYear] = relativeTo.split("-").map(Number);
  const name = MONTHS_LONG[monthNumber - 1];
  return year === relativeYear ? name : `${name} ${year}`;
}

export function daysInMonthGrid(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const count = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const cells: (string | null)[] = [];
  const lead = weekdayUTC(`${month}-01`);
  for (let index = 0; index < lead; index += 1) cells.push(null);
  for (let day = 1; day <= count; day += 1) {
    cells.push(`${month}-${String(day).padStart(2, "0")}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function nextSummerRange(now = new Date()) {
  const today = todayInZone(now);
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const summerYear = month >= 9 ? year + 1 : year;
  return {
    from: `${summerYear}-06-01`,
    to: `${summerYear}-08-31`,
    label: `Summer ${summerYear}`,
  };
}

export function formatPrettyDate(iso: string) {
  const date = parseISODate(iso);
  return `${WEEKDAYS[date.getUTCDay()]}, ${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}`;
}

export function formatMonthDay(iso: string) {
  const date = parseISODate(iso);
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}`;
}

export function formatRange(start: string, end: string) {
  if (start === end) return formatPrettyDate(start);
  const left = parseISODate(start);
  const right = parseISODate(end);
  const sameMonth =
    left.getUTCMonth() === right.getUTCMonth() && left.getUTCFullYear() === right.getUTCFullYear();
  if (sameMonth) {
    return `${MONTHS[left.getUTCMonth()]} ${left.getUTCDate()}–${right.getUTCDate()}`;
  }
  return `${formatMonthDay(start)} – ${formatMonthDay(end)}`;
}

export function formatWall(date: Date, pattern: string) {
  return formatInTimeZone(date, TIMEZONE, pattern);
}

export function parseWallTime(value: string) {
  if (!value) return null;
  const normalized = value.length === 16 ? `${value}:00` : value;
  const date = fromZonedTime(normalized, TIMEZONE);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

export function toDateTimeLocal(date: Date) {
  return formatInTimeZone(date, TIMEZONE, "yyyy-MM-dd'T'HH:mm");
}

export function greeting(now = new Date()) {
  const hour = Number(formatInTimeZone(now, TIMEZONE, "H"));
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function isValidDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parseISODate(value).getTime());
}

export function isValidMonth(value: string) {
  return /^\d{4}-\d{2}$/.test(value);
}
