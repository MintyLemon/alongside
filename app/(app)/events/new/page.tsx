import { EventForm } from "@/components/plan-forms";
import { circleChoices } from "@/lib/circles";
import { listGroups } from "@/lib/data";
import { requireUser } from "@/lib/session";

export const metadata = { title: "New plan" };
export const instant = false;

export default async function NewEventPage() {
  const user = await requireUser();
  const groups = await listGroups(user.id);
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-5xl leading-none">Put it on the calendar.</h1>
      <p className="mt-3 max-w-lg text-muted-foreground">
        A plan your friends can join. Add the come-join-me note if there are tickets, seats, or a time they need to
        decide by.
      </p>
      <div className="mt-8">
        <EventForm circles={circleChoices(groups)} />
      </div>
    </div>
  );
}
