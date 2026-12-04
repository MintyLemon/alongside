import { addDays, eachDay, isValidDate, isValidMonth, todayInZone } from "./dates";

export function readWindow(
  search: Record<string, string | string[] | undefined>,
  fallback?: { from: string; to: string },
) {
  const today = todayInZone();
  const base = fallback ?? { from: today, to: addDays(today, 90) };
  const one = (key: string) => {
    const value = search[key];
    return Array.isArray(value) ? value[0] : value;
  };
  const from = one("from") && isValidDate(one("from")!) ? one("from")! : base.from;
  let to = one("to") && isValidDate(one("to")!) ? one("to")! : base.to;
  if (to < from) to = from;
  if (eachDay(from, to).length > 400) to = addDays(from, 399);
  const minRaw = Number(one("min") ?? "7");
  const minDays = Number.isFinite(minRaw) ? Math.min(21, Math.max(2, Math.round(minRaw))) : 7;
  const requestedMonth = one("month");
  const month = requestedMonth && isValidMonth(requestedMonth) ? requestedMonth : from.slice(0, 7);
  return { from, to, minDays, month, today };
}
