import { EventForm } from "@/components/plan-forms";
import { circleChoices } from "@/lib/circles";
import { listGroups } from "@/lib/data";
import { requireUser } from "@/lib/session";

export const metadata = { title: "New plan" };
export const instant = false;

export default async function NewEventPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const groups = await listGroups(user.id);
  const draft = draftFromSearch(await searchParams);
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-5xl leading-none">Put it on the calendar.</h1>
      <p className="mt-3 max-w-lg text-muted-foreground">
        A plan your friends can join. Add the come-join-me note if there are tickets, seats, or a time they need to
        decide by.
      </p>
      <div className="mt-8">
        <EventForm circles={circleChoices(groups)} draft={draft} />
      </div>
    </div>
  );
}

function one(search: Record<string, string | string[] | undefined>, key: string) {
  const value = search[key];
  return typeof value === "string" ? value.trim() : "";
}

function draftFromSearch(search: Record<string, string | string[] | undefined>) {
  const title = one(search, "title").slice(0, 120);
  const startsAt = one(search, "startsAt");
  const endsAt = one(search, "endsAt");
  const location = one(search, "location").slice(0, 160);
  const source = one(search, "source");
  const wall = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
  if (!title && !startsAt && !source) return undefined;
  return {
    title,
    location,
    startsAt: wall.test(startsAt) ? startsAt : "",
    endsAt: wall.test(endsAt) ? endsAt : "",
    source: /^(google|ics):[^\s]{1,380}$/.test(source) ? source : "",
  };
}
