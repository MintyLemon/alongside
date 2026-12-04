import { EventForm } from "@/components/plan-forms";
import { circleChoices } from "@/lib/circles";
import { toDateTimeLocal } from "@/lib/dates";
import { getVisibleEvent, listGroups } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { notFound } from "next/navigation";

export const metadata = { title: "Edit plan" };
export const instant = false;

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const event = await getVisibleEvent(user.id, id);
  if (!event || event.hostId !== user.id) notFound();
  const groups = await listGroups(user.id);
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-5xl leading-none">Edit this plan.</h1>
      <div className="mt-8">
        <EventForm
          circles={circleChoices(groups)}
          event={{
            id: event.id,
            title: event.title,
            location: event.location ?? "",
            description: event.description ?? "",
            joinNote: event.joinNote ?? "",
            startsAt: toDateTimeLocal(new Date(event.startsAt)),
            endsAt: toDateTimeLocal(new Date(event.endsAt)),
            rsvpDeadline: event.rsvpDeadline ?? "",
            groupIds: event.groupIds,
          }}
        />
      </div>
    </div>
  );
}
