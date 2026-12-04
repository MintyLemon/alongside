import { MarkRangeForm } from "@/components/extra-forms";
import { clearRange, cycleDay } from "@/lib/actions";
import { calendarBusyDays, refreshCalendarsIfStale } from "@/lib/calendar/sync";
import { daysInMonthGrid, formatRange, isValidMonth, monthLabel, shiftMonth, todayInZone } from "@/lib/dates";
import { listGroups, myMarks } from "@/lib/data";
import { groupMarks } from "@/lib/overlap";
import { requireUser } from "@/lib/session";
import Link from "next/link";

export const metadata = { title: "When you're free" };
export const instant = false;

export default async function AvailabilityPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const search = await searchParams;
  const today = todayInZone();
  const requested = typeof search.month === "string" ? search.month : "";
  const month = isValidMonth(requested) ? requested : today.slice(0, 7);
  const marks = await myMarks(user.id);
  const groups = await listGroups(user.id);
  const byDay = new Map(marks.map((mark) => [mark.day, mark]));
  const cells = daysInMonthGrid(month);
  const monthDays = cells.filter((date): date is string => Boolean(date));
  await refreshCalendarsIfStale([user.id]);
  const calendarBusy = new Set(
    monthDays.length === 0
      ? []
      : (await calendarBusyDays([user.id], monthDays[0] ?? month, monthDays.at(-1) ?? month)).map((mark) => mark.day),
  );
  const stretches = groupMarks(
    marks.map((mark) => ({
      day: mark.day,
      status: mark.status === "free" ? "free" : "busy",
      note: mark.note,
    })),
  );

  return (
    <div className="mx-auto grid max-w-3xl gap-8">
      <header>
        <h1 className="font-display text-5xl leading-none">Your dates.</h1>
        <p className="mt-3 max-w-xl text-muted-foreground">
          Mark days you&apos;re already booked, and days you know you&apos;re free. A connected calendar fills this in:
          any day with something on it shows as Calendar, and friends only see that you&apos;re busy. Click a day to
          cycle a manual mark: booked, free, then clear.
        </p>
      </header>
      <section className="flex flex-wrap gap-2">
        <Link href="/overlap" className="rounded-full bg-foreground px-4 py-2 text-sm text-background">
          When is everyone free?
        </Link>
        {groups.map((group) => (
          <Link key={group.id} href={`/groups/${group.id}`} className="rounded-full border border-border bg-card px-4 py-2 text-sm">
            {group.name}
          </Link>
        ))}
      </section>
      <section className="rounded-3xl border border-border bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-3xl">{monthLabel(month)}</h2>
          <div className="flex gap-2 text-sm">
            <Link className="rounded-full border border-border px-3 py-1" href={`/availability?month=${shiftMonth(month, -1)}`}>
              Prev
            </Link>
            <Link className="rounded-full border border-border px-3 py-1" href={`/availability?month=${shiftMonth(month, 1)}`}>
              Next
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[0.65rem] text-muted-foreground">
          {["S", "M", "T", "W", "T", "F", "S"].map((label, index) => (
            <div key={`${label}${index}`}>{label}</div>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {cells.map((date, index) => {
            if (!date) return <div key={`e-${index}`} className="h-14" />;
            const mark = byDay.get(date);
            const fromCalendar = calendarBusy.has(date) && mark?.status !== "busy";
            const tone =
              mark?.status === "busy" || fromCalendar
                ? "bg-busy/15 text-busy"
                : mark?.status === "free"
                  ? "bg-free/15 text-free"
                  : "bg-background";
            const label = mark?.status === "busy" ? "Booked" : fromCalendar ? "Calendar" : mark?.status === "free" ? "Free" : "Open";
            return (
              <form key={date} action={cycleDay}>
                <input type="hidden" name="day" value={date} />
                <button
                  type="submit"
                  aria-label={`${date}, ${label}. Click to change.`}
                  className={`flex h-14 w-full flex-col items-center justify-center rounded-xl text-xs ${tone} ${date === today ? "ring-2 ring-foreground" : ""}`}
                >
                  <span className="font-medium">{Number(date.slice(-2))}</span>
                  <span>{label === "Open" ? "" : label}</span>
                </button>
              </form>
            );
          })}
        </div>
      </section>
      <MarkRangeForm />
      <section>
        <h2 className="font-display text-3xl">What you&apos;ve marked</h2>
        {stretches.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">Nothing yet. A booked week is the most useful thing to add.</p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {stretches.map((stretch) => (
              <li key={`${stretch.start}-${stretch.status}-${stretch.note}`} className="flex items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3">
                <div>
                  <p className="font-medium">
                    {formatRange(stretch.start, stretch.end)} · {stretch.status === "busy" ? "Booked" : "Free"}
                  </p>
                  {stretch.note ? <p className="text-sm text-muted-foreground">{stretch.note}</p> : null}
                </div>
                <form action={clearRange}>
                  <input type="hidden" name="start" value={stretch.start} />
                  <input type="hidden" name="end" value={stretch.end} />
                  <button type="submit" className="text-sm text-muted-foreground hover:text-foreground">
                    Clear
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
