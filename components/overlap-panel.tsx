import { Avatar } from "@/components/avatar";
import { Field, TextField } from "@/components/fields";
import { Button } from "@/components/ui/button";
import { daysInMonthGrid, formatMonthDay, formatPrettyDate, formatRange, monthLabel, shiftMonth } from "@/lib/dates";
import { firstName, nameList } from "@/lib/names";
import type { DaySummary, Stretch, WeekendOpening } from "@/lib/overlap";
import type { Person } from "@/lib/types";
import Link from "next/link";

function kindLabel(kind: "all-free" | "open" | "mixed" | "conflict") {
  if (kind === "all-free") return "Everyone marked free";
  if (kind === "open") return "No conflicts";
  if (kind === "mixed") return "Mostly clear";
  return "Booked";
}

function dayClass(kind: DaySummary["kind"] | "empty") {
  if (kind === "all-free") return "bg-free/15 text-free";
  if (kind === "open") return "bg-open text-foreground";
  if (kind === "conflict") return "bg-busy/10 text-busy";
  return "";
}

export function OverlapPanel({
  people,
  from,
  to,
  minDays,
  month,
  basePath,
  today,
  days,
  weekends,
  stretches,
}: {
  people: Person[];
  from: string;
  to: string;
  minDays: number;
  month: string;
  basePath: string;
  today: string;
  days: DaySummary[];
  weekends: WeekendOpening[];
  stretches: Stretch[];
}) {
  const byDay = new Map(days.map((day) => [day.day, day]));
  const hrefFor = (next: { from?: string; to?: string; min?: number; month?: string }) => {
    const params = new URLSearchParams({
      from: next.from ?? from,
      to: next.to ?? to,
      min: String(next.min ?? minDays),
      month: next.month ?? month,
    });
    return `${basePath}?${params.toString()}`;
  };
  const allFreeWeekends = weekends.filter((weekend) => weekend.kind === "all-free").length;
  const cells = daysInMonthGrid(month);

  return (
    <section className="grid gap-6">
      <div className="flex flex-wrap items-center gap-2">
        {people.map((person) => (
          <span key={person.id} className="inline-flex items-center gap-2 rounded-full bg-card py-1 pr-3 pl-1 text-sm">
            <Avatar name={person.name} className="size-7" />
            {person.name}
          </span>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat value={String(weekends.length)} label="Open weekends" />
        <Stat value={String(allFreeWeekends)} label="Everyone marked free" />
        <Stat value={String(stretches.length)} label={`Stretches of ${minDays}+ days`} />
      </div>
      <form method="get" className="grid gap-3 rounded-3xl border border-border bg-card p-4 sm:grid-cols-[1fr_1fr_8rem_auto] sm:items-end">
        <Field label="From">
          <TextField name="from" type="date" defaultValue={from} />
        </Field>
        <Field label="To">
          <TextField name="to" type="date" defaultValue={to} />
        </Field>
        <Field label="At least">
          <TextField name="min" type="number" min={2} max={21} defaultValue={minDays} />
        </Field>
        <input type="hidden" name="month" value={month} />
        <Button type="submit" className="h-10">
          Show
        </Button>
      </form>
      <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="grid gap-6">
          <div>
            <h3 className="font-display text-2xl">Long enough to go</h3>
            <ul className="mt-3 grid gap-2">
              {stretches.length === 0 ? (
                <li className="rounded-2xl bg-paper-deep px-4 py-3 text-sm text-muted-foreground">
                  No {minDays}-day stretch in this window is clear for everyone.
                </li>
              ) : (
                stretches.map((stretch) => (
                  <li key={`${stretch.start}-${stretch.end}`} className="rounded-2xl border border-border bg-card px-4 py-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="font-medium">{formatRange(stretch.start, stretch.end)}</p>
                      <p className="text-xs text-muted-foreground">{stretch.days} days</p>
                    </div>
                    <p className={`mt-1 text-sm ${stretch.kind === "all-free" ? "text-free" : "text-muted-foreground"}`}>
                      {kindLabel(stretch.kind)}
                    </p>
                  </li>
                ))
              )}
            </ul>
          </div>
          <div>
            <h3 className="font-display text-2xl">Open weekends</h3>
            <ul className="mt-3 grid gap-2">
              {weekends.length === 0 ? (
                <li className="rounded-2xl bg-paper-deep px-4 py-3 text-sm text-muted-foreground">
                  Every weekend in this window has someone booked.
                </li>
              ) : (
                weekends.map((weekend) => {
                  const saturday = byDay.get(weekend.start);
                  const sunday = byDay.get(weekend.end);
                  const busy = [...(saturday?.busy ?? []), ...(sunday?.busy ?? [])];
                  return (
                    <li key={weekend.start} className="rounded-2xl border border-border bg-card px-4 py-3">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="font-medium">{formatRange(weekend.start, weekend.end)}</p>
                        <p className={`text-xs ${weekend.kind === "all-free" ? "text-free" : "text-muted-foreground"}`}>
                          {kindLabel(weekend.kind)}
                        </p>
                      </div>
                      {busy.length > 0 ? (
                        <p className="mt-1 text-sm text-busy">Booked: {nameList([...new Set(busy.map((person) => person.name))])}</p>
                      ) : null}
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        </div>
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-2xl">{monthLabel(month)}</h3>
            <div className="flex gap-2 text-sm">
              <Link className="rounded-full border border-border px-3 py-1" href={hrefFor({ month: shiftMonth(month, -1) })}>
                Prev
              </Link>
              <Link className="rounded-full border border-border px-3 py-1" href={hrefFor({ month: shiftMonth(month, 1) })}>
                Next
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[0.65rem] text-muted-foreground">
            {["S", "M", "T", "W", "T", "F", "S"].map((label, index) => (
              <div key={`${label}-${index}`}>{label}</div>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {cells.map((date, index) => {
              if (!date) return <div key={`empty-${index}`} className="h-12" />;
              const summary = byDay.get(date);
              const kind = summary?.kind ?? "empty";
              const inRange = date >= from && date <= to;
              return (
                <div
                  key={date}
                  className={`flex h-12 flex-col items-center justify-center rounded-xl text-xs ${inRange ? dayClass(kind) : "text-muted-foreground/50"} ${date === today ? "ring-2 ring-foreground" : ""}`}
                  title={summary ? `${formatPrettyDate(date)} · ${kindLabel(summary.kind)}` : date}
                >
                  <span className="font-medium">{Number(date.slice(-2))}</span>
                  {summary?.kind === "conflict" && summary.busy[0] ? (
                    <span className="max-w-full truncate px-0.5 text-[0.6rem]">{firstName(summary.busy[0].name)}</span>
                  ) : null}
                </div>
              );
            })}
          </div>
          <ul className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
            <li className="inline-flex items-center gap-1">
              <span className="size-2.5 rounded-full bg-free" /> Everyone free
            </li>
            <li className="inline-flex items-center gap-1">
              <span className="size-2.5 rounded-full bg-open ring-1 ring-free/30" /> No conflicts
            </li>
            <li className="inline-flex items-center gap-1">
              <span className="size-2.5 rounded-full bg-busy" /> Someone booked
            </li>
          </ul>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            Unmarked days are not a yes. They mean nobody has logged a booking. A connected calendar counts as booked
            on any day it has something, and friends only see busy or free — never the event. A green day means every
            person in this circle marked themselves free and has nothing on a connected calendar. Shown for{" "}
            {formatMonthDay(from)} – {formatMonthDay(to)}.
          </p>
        </div>
      </div>
    </section>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-3xl bg-card px-4 py-3">
      <p className="font-display text-3xl leading-none">{value}</p>
      <p className="mt-1 text-sm text-muted-foreground">{label}</p>
    </div>
  );
}
