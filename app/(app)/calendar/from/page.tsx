import { loadOwnerCalendar } from "@/lib/calendar/sync";
import { formatWall, toDateTimeLocal } from "@/lib/dates";
import { requireUser } from "@/lib/session";
import Link from "next/link";

export const metadata = { title: "From your calendar" };
export const instant = false;

export default async function FromCalendarPage() {
  const user = await requireUser();
  const calendar = await loadOwnerCalendar(user.id);
  const reconnect = calendar.connections.some((connection) => connection.status === "needs_reconnect");
  const connected = calendar.connections.length > 0;

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <header>
        <p className="text-sm text-muted-foreground">
          <Link href="/calendar" className="text-primary">
            Calendar
          </Link>
        </p>
        <h1 className="mt-2 font-display text-5xl leading-none">From your calendar.</h1>
        <p className="mt-3 max-w-xl text-muted-foreground">
          The next 60 days from a calendar you connected. Share as a plan when you want friends to see it. Nothing
          here is shared on its own.
        </p>
      </header>
      {reconnect ? (
        <p className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
          A calendar needs to be connected again.{" "}
          <Link href="/settings" className="underline">
            Reconnect in Settings
          </Link>
          .
        </p>
      ) : null}
      {!connected ? (
        <p className="rounded-3xl border border-dashed border-border px-4 py-8 text-sm text-muted-foreground">
          Connect Google Calendar, or paste an Apple or Outlook link, in{" "}
          <Link href="/settings" className="text-primary">
            Settings
          </Link>
          .
        </p>
      ) : calendar.events.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing coming up on the calendars you included.</p>
      ) : (
        <ul className="grid gap-3">
          {calendar.events.map((event) => (
            <li key={event.source} className="rounded-3xl border border-border bg-card px-4 py-3">
              <p className="text-sm text-muted-foreground">{whenLabel(event.startsAt, event.endsAt, event.allDay)}</p>
              <p className="font-display text-2xl">{event.title}</p>
              {event.location ? <p className="text-sm">{event.location}</p> : null}
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {event.sharedEventId ? (
                  <Link href={`/events/${event.sharedEventId}`} className="text-sm text-primary">
                    Already shared
                  </Link>
                ) : (
                  <span className="text-sm text-muted-foreground">Not shared</span>
                )}
                <Link
                  href={shareHref(event)}
                  className="rounded-full bg-foreground px-3 py-1.5 text-sm text-background"
                >
                  Share as plan
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function whenLabel(startsAt: Date, endsAt: Date, allDay: boolean) {
  if (allDay) {
    const last = new Date(endsAt.getTime() - 60 * 1000);
    const start = formatWall(startsAt, "EEE, MMM d");
    const end = formatWall(last, "EEE, MMM d");
    return start === end ? `${start} · All day` : `${start} – ${end} · All day`;
  }
  return `${formatWall(startsAt, "EEE, MMM d · h:mm a")} – ${formatWall(endsAt, "h:mm a")}`;
}

function shareHref(event: {
  title: string;
  location: string | null;
  startsAt: Date;
  endsAt: Date;
  allDay: boolean;
  source: string;
}) {
  const startsAt = event.allDay ? `${toDateTimeLocal(event.startsAt).slice(0, 10)}T09:00` : toDateTimeLocal(event.startsAt);
  const endSource = event.allDay ? new Date(event.endsAt.getTime() - 60 * 1000) : event.endsAt;
  const endsAt = event.allDay ? `${toDateTimeLocal(endSource).slice(0, 10)}T17:00` : toDateTimeLocal(event.endsAt);
  const params = new URLSearchParams({
    title: event.title.slice(0, 120),
    startsAt,
    endsAt,
    location: event.location ?? "",
    source: event.source,
  });
  return `/events/new?${params.toString()}`;
}
