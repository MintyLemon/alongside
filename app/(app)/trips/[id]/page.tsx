import { ConfirmSubmit } from "@/components/confirm-submit";
import { InterestControls } from "@/components/rsvp-controls";
import { OverlapPanel } from "@/components/overlap-panel";
import { Button } from "@/components/ui/button";
import { deleteTrip } from "@/lib/actions";
import { formatRange } from "@/lib/dates";
import { getVisibleTrip, listMarks, peopleForScope } from "@/lib/data";
import { nameList } from "@/lib/names";
import { openStretches, openWeekends, summarizeRange } from "@/lib/overlap";
import { requireUser } from "@/lib/session";
import { readWindow } from "@/lib/window";
import Link from "next/link";
import { notFound } from "next/navigation";

export const metadata = { title: "Trip" };
export const instant = false;

export default async function TripPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const trip = await getVisibleTrip(user.id, id);
  if (!trip) notFound();
  const search = await searchParams;
  const window = readWindow(search, { from: trip.windowStart, to: trip.windowEnd });
  const people = await peopleForScope(user.id, trip.hostId, trip.visibility, trip.groupIds);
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
  const mine = trip.interests.find((interest) => interest.userId === user.id);
  const going = trip.interests.filter((interest) => interest.status === "in");
  const interested = trip.interests.filter((interest) => interest.status === "interested");
  const passing = trip.interests.filter((interest) => interest.status === "pass");

  return (
    <div className="mx-auto grid max-w-4xl gap-8">
      <header>
        <p className="text-sm text-muted-foreground">
          {trip.hostId === user.id ? "You posted this" : trip.hostName}
          {trip.destination ? ` · ${trip.destination}` : ""}
          {trip.groupNames.length > 0 ? ` · ${trip.groupNames.join(", ")}` : " · All friends"}
        </p>
        <h1 className="mt-2 font-display text-5xl leading-none">{trip.title}</h1>
        <p className="mt-3 text-lg">{formatRange(trip.windowStart, trip.windowEnd)}</p>
        {trip.description ? <p className="mt-3 max-w-xl leading-relaxed">{trip.description}</p> : null}
      </header>
      {trip.hostId === user.id ? (
        <div className="flex flex-wrap gap-3">
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href={`/trips/${trip.id}/edit`} />}
            className="h-9 bg-card"
          >
            Edit
          </Button>
          <ConfirmSubmit
            action={deleteTrip}
            id={trip.id}
            label="Delete trip"
            message="Delete this trip window?"
          />
        </div>
      ) : (
        <InterestControls tripId={trip.id} current={mine?.status ?? null} />
      )}
      <section className="grid gap-3 sm:grid-cols-3">
        <Pile title="In" names={going.map((person) => person.name)} />
        <Pile title="Interested" names={interested.map((person) => person.name)} />
        <Pile title="Can't this time" names={passing.map((person) => person.name)} />
      </section>
      <section className="grid gap-3">
        <div>
          <h2 className="font-display text-3xl">When this circle is free</h2>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            Comparing {nameList(people.map((person) => person.name)) || "just you"}. Booked days come from what each
            person marked. Unmarked days are simply unknown.
          </p>
        </div>
        <OverlapPanel
          people={people}
          from={window.from}
          to={window.to}
          minDays={window.minDays}
          month={window.month}
          basePath={`/trips/${trip.id}`}
          today={window.today}
          days={days}
          weekends={openWeekends(days)}
          stretches={openStretches(days, window.minDays)}
        />
      </section>
    </div>
  );
}

function Pile({ title, names }: { title: string; names: string[] }) {
  return (
    <div className="rounded-3xl bg-card px-4 py-3">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</p>
      <p className="mt-2 text-sm">{names.length > 0 ? names.join(", ") : "No one yet"}</p>
    </div>
  );
}
