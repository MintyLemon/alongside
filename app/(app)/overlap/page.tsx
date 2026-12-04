import { OverlapPanel } from "@/components/overlap-panel";
import { addDays, nextSummerRange } from "@/lib/dates";
import { acceptedFriendIds, listMarks, listPeople } from "@/lib/data";
import { nameList } from "@/lib/names";
import { openStretches, openWeekends, summarizeRange } from "@/lib/overlap";
import { requireUser } from "@/lib/session";
import { readWindow } from "@/lib/window";
import Link from "next/link";

export const metadata = { title: "When everyone's free" };
export const instant = false;

export default async function OverlapPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const search = await searchParams;
  const summer = nextSummerRange();
  const window = readWindow(search, { from: summer.from, to: summer.to });
  const friendIds = await acceptedFriendIds(user.id);
  const people = await listPeople([user.id, ...friendIds]);
  const marks = await listMarks(
    people.map((person) => person.id),
    window.from,
    window.to,
  );
  const days = summarizeRange(
    people,
    marks.map((mark) => ({
      userId: mark.userId,
      day: mark.day,
      status: mark.status === "free" ? "free" : "busy",
    })),
    window.from,
    window.to,
  );
  const soon = { from: window.today, to: addDays(window.today, 90) };

  return (
    <div className="mx-auto grid max-w-4xl gap-6">
      <header>
        <h1 className="font-display text-5xl leading-none">When everyone&apos;s free.</h1>
        <p className="mt-3 max-w-xl text-muted-foreground">
          This is every friend you&apos;ve approved
          {people.length > 1 ? `: ${nameList(people.map((person) => person.name))}` : ""}. For a trip, open the circle
          you tagged — a work friend shouldn&apos;t block Japan.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          <Link className="rounded-full bg-foreground px-3 py-1.5 text-background" href={`/overlap?from=${summer.from}&to=${summer.to}&min=7&month=${summer.from.slice(0, 7)}`}>
            {summer.label}
          </Link>
          <Link className="rounded-full border border-border bg-card px-3 py-1.5" href={`/overlap?from=${soon.from}&to=${soon.to}&min=2&month=${soon.from.slice(0, 7)}`}>
            Next 90 days
          </Link>
        </div>
      </header>
      {people.length < 2 ? (
        <p className="rounded-3xl border border-dashed border-border px-4 py-8 text-sm text-muted-foreground">
          Add a friend first. Overlap needs at least two people who have said yes to each other.
        </p>
      ) : (
        <OverlapPanel
          people={people}
          from={window.from}
          to={window.to}
          minDays={window.minDays}
          month={window.month}
          basePath="/overlap"
          today={window.today}
          days={days}
          weekends={openWeekends(days)}
          stretches={openStretches(days, window.minDays)}
        />
      )}
    </div>
  );
}
