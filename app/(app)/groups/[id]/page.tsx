import { RenameCircleForm } from "@/components/extra-forms";
import { OverlapPanel } from "@/components/overlap-panel";
import { Button } from "@/components/ui/button";
import { addGroupMember, deleteGroup, removeGroupMember } from "@/lib/actions";
import { addDays, nextSummerRange } from "@/lib/dates";
import { getOwnedGroup, listFriendEdges, listMarks, listPeople } from "@/lib/data";
import { openStretches, openWeekends, summarizeRange } from "@/lib/overlap";
import { requireUser } from "@/lib/session";
import { readWindow } from "@/lib/window";
import Link from "next/link";
import { notFound } from "next/navigation";

export const metadata = { title: "Circle" };
export const instant = false;

export default async function GroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const group = await getOwnedGroup(user.id, id);
  if (!group) notFound();
  const search = await searchParams;
  const summer = nextSummerRange();
  const window = readWindow(search, { from: summer.from, to: summer.to });
  const people = await listPeople([user.id, ...group.members.map((member) => member.id)]);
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
  const edges = await listFriendEdges(user.id);
  const memberIds = new Set(group.members.map((member) => member.id));
  const available = edges.filter((edge) => edge.status === "accepted" && !memberIds.has(edge.person.id));
  const soon = { from: window.today, to: addDays(window.today, 90) };

  return (
    <div className="mx-auto grid max-w-4xl gap-8">
      <header>
        <Link href="/friends" className="text-sm text-muted-foreground">
          All circles
        </Link>
        <h1 className="mt-2 font-display text-5xl leading-none">{group.name}</h1>
        <p className="mt-3 max-w-xl text-muted-foreground">
          Plans tagged with this circle stay inside it. The calendar below is when these people have no booking.
        </p>
      </header>
      <div className="grid gap-6 lg:grid-cols-[16rem_1fr]">
        <aside className="grid h-fit gap-4 rounded-3xl bg-card p-4">
          <RenameCircleForm id={group.id} name={group.name} />
          <ul className="grid gap-2">
            <li className="text-sm font-medium">You</li>
            {group.members.map((member) => (
              <li key={member.id} className="flex items-center justify-between gap-2 text-sm">
                <span>{member.name}</span>
                <form action={removeGroupMember}>
                  <input type="hidden" name="groupId" value={group.id} />
                  <input type="hidden" name="userId" value={member.id} />
                  <button type="submit" className="text-xs text-muted-foreground">
                    Remove
                  </button>
                </form>
              </li>
            ))}
          </ul>
          {available.length > 0 ? (
            <form action={addGroupMember} className="grid gap-2">
              <input type="hidden" name="groupId" value={group.id} />
              <select name="userId" className="h-10 rounded-lg border border-input bg-background px-2 text-sm" defaultValue={available[0]?.person.id}>
                {available.map((edge) => (
                  <option key={edge.person.id} value={edge.person.id}>
                    {edge.person.name}
                  </option>
                ))}
              </select>
              <Button type="submit" variant="outline" className="h-9">
                Add friend
              </Button>
            </form>
          ) : (
            <p className="text-xs text-muted-foreground">Every friend is already in this circle.</p>
          )}
          <form action={deleteGroup}>
            <input type="hidden" name="id" value={group.id} />
            <button type="submit" className="text-sm text-destructive">
              Delete circle
            </button>
          </form>
        </aside>
        <div className="grid gap-4">
          <div className="flex flex-wrap gap-2 text-sm">
            <Link className="rounded-full bg-foreground px-3 py-1.5 text-background" href={`/groups/${group.id}?from=${summer.from}&to=${summer.to}&min=7&month=${summer.from.slice(0, 7)}`}>
              {summer.label}
            </Link>
            <Link className="rounded-full border border-border bg-card px-3 py-1.5" href={`/groups/${group.id}?from=${soon.from}&to=${soon.to}&min=2&month=${soon.from.slice(0, 7)}`}>
              Next 90 days
            </Link>
          </div>
          <OverlapPanel
            people={people}
            from={window.from}
            to={window.to}
            minDays={window.minDays}
            month={window.month}
            basePath={`/groups/${group.id}`}
            today={window.today}
            days={days}
            weekends={openWeekends(days)}
            stretches={openStretches(days, window.minDays)}
          />
        </div>
      </div>
    </div>
  );
}
