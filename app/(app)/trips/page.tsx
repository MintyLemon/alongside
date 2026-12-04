import { formatRange } from "@/lib/dates";
import { listVisibleTrips } from "@/lib/data";
import { nameList } from "@/lib/names";
import { requireUser } from "@/lib/session";
import Link from "next/link";

export const metadata = { title: "Trips" };
export const instant = false;

export default async function TripsPage() {
  const user = await requireUser();
  const trips = await listVisibleTrips(user.id);
  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <header className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-5xl leading-none">Trips</h1>
          <p className="mt-3 max-w-lg text-muted-foreground">
            Post a rough window. Friends mark interest. Then you can see whether the dates actually line up.
          </p>
        </div>
        <Link href="/trips/new" className="rounded-full bg-foreground px-4 py-2 text-sm text-background">
          New trip
        </Link>
      </header>
      {trips.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-border px-4 py-8 text-sm text-muted-foreground">
          No windows yet. A destination and two dates are enough to start.
        </p>
      ) : (
        <ul className="grid gap-3">
          {trips.map((trip) => {
            const going = trip.interests.filter((interest) => interest.status === "in");
            const interested = trip.interests.filter((interest) => interest.status === "interested");
            return (
              <li key={trip.id}>
                <Link href={`/trips/${trip.id}`} className="block rounded-3xl border border-border bg-card p-4 hover:bg-paper-deep/40">
                  <p className="text-sm text-muted-foreground">
                    {trip.hostId === user.id ? "You" : trip.hostName}
                    {trip.destination ? ` · ${trip.destination}` : ""}
                    {trip.groupNames.length > 0 ? ` · ${trip.groupNames.join(", ")}` : " · All friends"}
                  </p>
                  <h2 className="mt-1 font-display text-3xl">{trip.title}</h2>
                  <p className="mt-1 text-sm">{formatRange(trip.windowStart, trip.windowEnd)}</p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {going.length > 0 ? `${nameList(going.map((person) => person.name))} in` : "Nobody is in yet"}
                    {interested.length > 0 ? ` · ${interested.length} interested` : ""}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
