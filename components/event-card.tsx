import { RsvpControls } from "@/components/rsvp-controls";
import { formatPrettyDate, formatWall } from "@/lib/dates";
import { nameList } from "@/lib/names";
import type { EventItem } from "@/lib/types";
import Link from "next/link";

export function EventCard({ event, viewerId, today }: { event: EventItem; viewerId: string; today: string }) {
  const starts = new Date(event.startsAt);
  const ends = new Date(event.endsAt);
  const mine = event.rsvps.find((rsvp) => rsvp.userId === viewerId);
  const going = event.rsvps.filter((rsvp) => rsvp.status === "in").map((rsvp) => rsvp.name);
  const interested = event.rsvps.filter((rsvp) => rsvp.status === "interested").map((rsvp) => rsvp.name);
  const sameDay = formatWall(starts, "yyyy-MM-dd") === formatWall(ends, "yyyy-MM-dd");
  const when = sameDay
    ? `${formatWall(starts, "EEE, MMM d · h:mm a")} – ${formatWall(ends, "h:mm a")}`
    : `${formatWall(starts, "EEE, MMM d · h:mm a")} – ${formatWall(ends, "MMM d · h:mm a")}`;
  const deadlineOpen = event.rsvpDeadline ? event.rsvpDeadline >= today : false;

  return (
    <article className="grid grid-cols-[4.5rem_1fr] gap-4 rounded-3xl border border-border bg-card p-4 sm:grid-cols-[5rem_1fr]">
      <div className="flex flex-col items-center rounded-2xl bg-paper-deep px-2 py-3 text-center">
        <span className="text-[0.68rem] font-semibold tracking-wide text-primary uppercase">
          {formatWall(starts, "MMM")}
        </span>
        <span className="font-display text-3xl leading-none">{formatWall(starts, "d")}</span>
        <span className="mt-1 text-[0.68rem] text-muted-foreground">{formatWall(starts, "EEE")}</span>
      </div>
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">
          {event.hostId === viewerId ? "You're hosting" : event.hostName}
          {event.groupNames.length > 0 ? ` · ${event.groupNames.join(", ")}` : " · All friends"}
        </p>
        <h2 className="mt-1 font-display text-2xl leading-tight">
          <Link href={`/events/${event.id}`} className="hover:text-primary">
            {event.title}
          </Link>
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{when}</p>
        {event.location ? <p className="text-sm">{event.location}</p> : null}
        {event.joinNote ? (
          <p className="mt-3 border-l-2 border-primary pl-3 text-sm leading-relaxed">{event.joinNote}</p>
        ) : null}
        {event.rsvpDeadline ? (
          <p className={`mt-2 text-sm ${deadlineOpen ? "text-primary" : "text-muted-foreground"}`}>
            {deadlineOpen ? `Buy together by ${formatPrettyDate(event.rsvpDeadline)}` : "The buy-by date has passed"}
          </p>
        ) : null}
        {going.length > 0 || interested.length > 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            {going.length > 0 ? `${nameList(going)} ${going.length === 1 ? "is" : "are"} in` : null}
            {going.length > 0 && interested.length > 0 ? " · " : null}
            {interested.length > 0
              ? `${nameList(interested)} ${interested.length === 1 ? "is" : "are"} interested`
              : null}
          </p>
        ) : null}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {event.hostId === viewerId ? null : (
            <RsvpControls eventId={event.id} current={mine?.status ?? null} />
          )}
          <Link href={`/events/${event.id}`} className="text-sm text-muted-foreground hover:text-foreground">
            {event.commentCount > 0 ? `${event.commentCount} in the thread` : "Thread"}
          </Link>
        </div>
      </div>
    </article>
  );
}
