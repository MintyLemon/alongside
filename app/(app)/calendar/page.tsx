import { daysInMonthGrid, formatWall, isValidMonth, monthLabel, monthNavLabel, shiftMonth, todayInZone } from "@/lib/dates";
import { listVisibleEvents } from "@/lib/data";
import { requireUser } from "@/lib/session";
import Link from "next/link";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export const metadata = { title: "Calendar" };
export const instant = false;

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const search = await searchParams;
  const today = todayInZone();
  const requested = typeof search.month === "string" ? search.month : "";
  const month = isValidMonth(requested) ? requested : today.slice(0, 7);
  const selected = typeof search.day === "string" ? search.day : "";
  const events = await listVisibleEvents(user.id);
  const inMonth = events.filter((event) => formatWall(new Date(event.startsAt), "yyyy-MM") === month);
  const shown = selected ? inMonth.filter((event) => formatWall(new Date(event.startsAt), "yyyy-MM-dd") === selected) : inMonth;
  const byDay = new Map<string, number>();
  for (const event of inMonth) {
    const day = formatWall(new Date(event.startsAt), "yyyy-MM-dd");
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
  }
  const cells = daysInMonthGrid(month);
  const previous = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  const currentMonth = today.slice(0, 7);
  const viewingCurrentMonth = month === currentMonth;

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Eastern time</p>
          <h1 className="font-display text-4xl leading-none sm:text-5xl">{monthLabel(month)}</h1>
          <Link href="/calendar/from" className="mt-2 inline-block text-sm text-primary">
            From your calendar
          </Link>
        </div>
        <nav className="flex items-center gap-2 text-sm" aria-label="Months">
          <Link
            className="inline-flex h-10 min-w-10 items-center justify-center gap-1 rounded-full border border-border bg-card px-2.5 sm:px-3"
            href={`/calendar?month=${previous}`}
            aria-label={`Previous month: ${monthLabel(previous)}`}
          >
            <span aria-hidden="true">‹</span>
            <span className="hidden sm:inline">{monthNavLabel(previous, month)}</span>
          </Link>
          {viewingCurrentMonth ? null : (
            <Link
              className="rounded-full px-2 py-1.5 text-muted-foreground hover:text-foreground"
              href={`/calendar?month=${currentMonth}`}
              aria-label={`This month: ${monthLabel(currentMonth)}`}
            >
              Today
            </Link>
          )}
          <Link
            className="inline-flex h-10 min-w-10 items-center justify-center gap-1 rounded-full border border-border bg-card px-2.5 sm:px-3"
            href={`/calendar?month=${next}`}
            aria-label={`Next month: ${monthLabel(next)}`}
          >
            <span className="hidden sm:inline">{monthNavLabel(next, month)}</span>
            <span aria-hidden="true">›</span>
          </Link>
        </nav>
      </header>
      <div className="rounded-3xl border border-border bg-card p-2 sm:p-3">
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS.map((label) => (
            <div key={label} className="py-1 text-center text-[0.7rem] text-muted-foreground">
              {label}
            </div>
          ))}
          {cells.map((date, index) =>
            date ? (
              <Link
                key={date}
                href={`/calendar?month=${month}&day=${date}`}
                aria-current={date === today ? "date" : undefined}
                className={`flex min-h-16 flex-col items-center gap-1 rounded-2xl px-0.5 py-1.5 text-center text-sm hover:bg-paper-deep ${selected === date ? "bg-primary text-primary-foreground" : ""}`}
              >
                <span
                  className={`flex size-7 shrink-0 items-center justify-center rounded-full ${date === today ? "ring-2 ring-foreground ring-inset" : ""}`}
                >
                  {Number(date.slice(-2))}
                </span>
                {byDay.get(date) ? (
                  <span
                    className={`max-w-full px-0.5 text-[0.65rem] leading-tight ${selected === date ? "text-primary-foreground" : "text-primary"}`}
                  >
                    {byDay.get(date)} {byDay.get(date) === 1 ? "plan" : "plans"}
                  </span>
                ) : null}
              </Link>
            ) : (
              <div key={`empty-${index}`} className="min-h-16" aria-hidden="true" />
            ),
          )}
        </div>
      </div>
      <section className="grid gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-3xl">{selected ? "That day" : "This month"}</h2>
          {selected ? (
            <Link href={`/calendar?month=${month}`} className="text-sm text-primary">
              Show the month
            </Link>
          ) : null}
        </div>
        {shown.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing visible to you here.</p>
        ) : (
          shown.map((event) => (
            <Link key={event.id} href={`/events/${event.id}`} className="rounded-3xl border border-border bg-card px-4 py-3">
              <p className="text-sm text-muted-foreground">
                {formatWall(new Date(event.startsAt), "EEE, MMM d · h:mm a")} ·{" "}
                {event.hostId === user.id ? "You" : event.hostName}
              </p>
              <p className="font-display text-2xl">{event.title}</p>
              {event.location ? <p className="text-sm">{event.location}</p> : null}
            </Link>
          ))
        )}
      </section>
    </div>
  );
}
