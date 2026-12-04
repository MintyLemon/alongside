import { daysInMonthGrid, formatWall, isValidMonth, monthLabel, shiftMonth, todayInZone } from "@/lib/dates";
import { listVisibleEvents } from "@/lib/data";
import { requireUser } from "@/lib/session";
import Link from "next/link";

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

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Eastern time</p>
          <h1 className="font-display text-5xl leading-none">{monthLabel(month)}</h1>
        </div>
        <div className="flex gap-2 text-sm">
          <Link className="rounded-full border border-border bg-card px-3 py-1.5" href={`/calendar?month=${shiftMonth(month, -1)}`}>
            Prev
          </Link>
          <Link className="rounded-full border border-border bg-card px-3 py-1.5" href={`/calendar?month=${today.slice(0, 7)}`}>
            Today
          </Link>
          <Link className="rounded-full border border-border bg-card px-3 py-1.5" href={`/calendar?month=${shiftMonth(month, 1)}`}>
            Next
          </Link>
        </div>
      </header>
      <div className="rounded-3xl border border-border bg-card p-3">
        <div className="grid grid-cols-7 gap-1 text-center text-[0.7rem] text-muted-foreground">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label) => (
            <div key={label} className="py-1">
              {label}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((date, index) =>
            date ? (
              <Link
                key={date}
                href={`/calendar?month=${month}&day=${date}`}
                className={`flex min-h-16 flex-col rounded-2xl px-1.5 py-1 text-left text-sm hover:bg-paper-deep ${date === today ? "ring-2 ring-foreground" : ""} ${selected === date ? "bg-primary text-primary-foreground" : ""}`}
              >
                <span>{Number(date.slice(-2))}</span>
                {byDay.get(date) ? (
                  <span className={`mt-auto text-[0.65rem] ${selected === date ? "text-primary-foreground" : "text-primary"}`}>
                    {byDay.get(date)} {byDay.get(date) === 1 ? "plan" : "plans"}
                  </span>
                ) : null}
              </Link>
            ) : (
              <div key={`empty-${index}`} />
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
