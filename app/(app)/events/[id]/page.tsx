import { ConfirmSubmit } from "@/components/confirm-submit";
import { EventCard } from "@/components/event-card";
import { CommentForm, DeleteNote } from "@/components/thread";
import { Button } from "@/components/ui/button";
import { deleteEvent } from "@/lib/actions";
import { formatWall, todayInZone } from "@/lib/dates";
import { getVisibleEvent } from "@/lib/data";
import { requireUser } from "@/lib/session";
import Link from "next/link";
import { notFound } from "next/navigation";

export const metadata = { title: "Plan" };
export const instant = false;

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const event = await getVisibleEvent(user.id, id);
  if (!event) notFound();
  const grouped = {
    in: event.rsvps.filter((rsvp) => rsvp.status === "in"),
    interested: event.rsvps.filter((rsvp) => rsvp.status === "interested"),
    out: event.rsvps.filter((rsvp) => rsvp.status === "out"),
  };

  return (
    <div className="mx-auto grid max-w-3xl gap-8">
      <EventCard event={event} viewerId={user.id} today={todayInZone()} />
      {event.description ? <p className="max-w-xl leading-relaxed">{event.description}</p> : null}
      {event.hostId === user.id ? (
        <div className="flex flex-wrap gap-3">
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href={`/events/${event.id}/edit`} />}
            className="h-9 bg-card"
          >
            Edit
          </Button>
          <ConfirmSubmit
            action={deleteEvent}
            id={event.id}
            label="Delete plan"
            message="Delete this plan? People who could see it will lose it."
          />
        </div>
      ) : null}
      <section>
        <h2 className="font-display text-3xl">Who&apos;s coming</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          <Roster title="In" names={grouped.in.map((rsvp) => rsvp.name)} />
          <Roster title="Interested" names={grouped.interested.map((rsvp) => rsvp.name)} />
          <Roster title="Can't" names={grouped.out.map((rsvp) => rsvp.name)} />
        </div>
      </section>
      <section className="grid gap-4">
        <h2 className="font-display text-3xl">Thread</h2>
        {event.comments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No notes yet. This is just for people who can see the plan.</p>
        ) : (
          <ol className="grid gap-3">
            {event.comments.map((comment) => (
              <li key={comment.id} className="rounded-3xl bg-card px-4 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-sm font-medium">{comment.userId === user.id ? "You" : comment.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatWall(new Date(comment.createdAt), "MMM d · h:mm a")}
                  </p>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{comment.body}</p>
                {comment.userId === user.id ? (
                  <div className="mt-2">
                    <DeleteNote commentId={comment.id} eventId={event.id} />
                  </div>
                ) : null}
              </li>
            ))}
          </ol>
        )}
        <CommentForm eventId={event.id} />
      </section>
    </div>
  );
}

function Roster({ title, names }: { title: string; names: string[] }) {
  return (
    <div className="rounded-3xl bg-card px-4 py-3">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</p>
      {names.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">No one yet</p>
      ) : (
        <ul className="mt-2 grid gap-1 text-sm">
          {names.map((name) => (
            <li key={name}>{name}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
