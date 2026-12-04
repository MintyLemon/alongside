import { EventCard } from "@/components/event-card";
import { acceptFriend, declineFriend } from "@/lib/actions";
import { listFriendEdges, listMarks, listVisibleEvents, listVisibleTrips, peopleForScope } from "@/lib/data";
import { formatRange, formatWall, greeting, todayInZone } from "@/lib/dates";
import { nameList } from "@/lib/names";
import { openStretches, openWeekends, summarizeRange } from "@/lib/overlap";
import { requireUser } from "@/lib/session";
import Link from "next/link";

export const metadata = { title: "Home" };
export const instant = false;

export default async function HomePage() {
  const user = await requireUser();
  const today = todayInZone();
  const [edges, events, trips] = await Promise.all([
    listFriendEdges(user.id),
    listVisibleEvents(user.id),
    listVisibleTrips(user.id),
  ]);
  const incoming = edges.filter((edge) => edge.status === "pending" && edge.direction === "incoming");
  const upcoming = events.filter((event) => formatWall(new Date(event.endsAt), "yyyy-MM-dd") >= today);
  const tripCards = await Promise.all(
    trips.map(async (trip) => {
      const people = await peopleForScope(user.id, trip.hostId, trip.visibility, trip.groupIds);
      const marks = await listMarks(
        people.map((person) => person.id),
        trip.windowStart,
        trip.windowEnd,
      );
      const days = summarizeRange(
        people,
        marks.map((mark) => ({
          userId: mark.userId,
          day: mark.day,
          status: mark.status === "free" ? "free" : "busy",
        })),
        trip.windowStart,
        trip.windowEnd,
      );
      const going = trip.interests.filter((interest) => interest.status === "in").map((interest) => interest.name);
      return {
        trip,
        weekends: openWeekends(days).length,
        stretches: openStretches(days, 7).length,
        going,
      };
    }),
  );

  return (
    <div className="mx-auto grid max-w-3xl gap-8">
      <header>
        <p className="text-sm text-muted-foreground">{greeting()}</p>
        <h1 className="font-display text-5xl leading-none">{user.name.split(" ")[0]}.</h1>
        <p className="mt-3 max-w-lg text-muted-foreground">
          Plans your friends can actually see. Tag a circle when it shouldn&apos;t be everybody.
        </p>
      </header>
      {incoming.length > 0 ? (
        <section className="grid gap-2">
          {incoming.map((edge) => (
            <div key={edge.friendshipId} className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-accent px-4 py-3">
              <p className="text-sm">
                <span className="font-medium">{edge.person.name}</span> wants to be friends.
              </p>
              <div className="flex gap-2">
                <form action={acceptFriend}>
                  <input type="hidden" name="id" value={edge.friendshipId} />
                  <button type="submit" className="rounded-full bg-foreground px-3 py-1.5 text-sm text-background">
                    Accept
                  </button>
                </form>
                <form action={declineFriend}>
                  <input type="hidden" name="id" value={edge.friendshipId} />
                  <button type="submit" className="rounded-full px-3 py-1.5 text-sm">
                    Not now
                  </button>
                </form>
              </div>
            </div>
          ))}
        </section>
      ) : null}
      <section className="grid gap-3">
        <div className="flex items-end justify-between">
          <h2 className="font-display text-3xl">Coming up</h2>
          <Link href="/events/new" className="text-sm text-primary">
            Add a plan
          </Link>
        </div>
        {upcoming.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-border px-4 py-8 text-sm text-muted-foreground">
            Nothing on the calendar yet. Post where you&apos;ll be, or mark the days you&apos;re already booked so a
            trip is easier to find.
          </p>
        ) : (
          upcoming.map((event) => <EventCard key={event.id} event={event} viewerId={user.id} today={today} />)
        )}
      </section>
      <section className="grid gap-3">
        <div className="flex items-end justify-between">
          <h2 className="font-display text-3xl">Trips taking shape</h2>
          <Link href="/trips/new" className="text-sm text-primary">
            Post a window
          </Link>
        </div>
        {tripCards.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-border px-4 py-8 text-sm text-muted-foreground">
            No trip windows yet. A rough range is enough — friends mark interest, then you look for the free stretch.
          </p>
        ) : (
          tripCards.map(({ trip, weekends, stretches, going }) => (
            <Link key={trip.id} href={`/trips/${trip.id}`} className="rounded-3xl border border-border bg-card p-4 hover:bg-paper-deep/40">
              <p className="text-sm text-muted-foreground">
                {trip.hostId === user.id ? "You posted this" : trip.hostName}
                {trip.destination ? ` · ${trip.destination}` : ""}
              </p>
              <h3 className="mt-1 font-display text-2xl">{trip.title}</h3>
              <p className="mt-1 text-sm">{formatRange(trip.windowStart, trip.windowEnd)}</p>
              <p className="mt-2 text-sm text-muted-foreground">
                {weekends} open weekend{weekends === 1 ? "" : "s"} · {stretches} stretch
                {stretches === 1 ? "" : "es"} of a week or more
                {going.length > 0 ? ` · ${nameList(going)} ${going.length === 1 ? "is" : "are"} in` : ""}
              </p>
            </Link>
          ))
        )}
      </section>
    </div>
  );
}
