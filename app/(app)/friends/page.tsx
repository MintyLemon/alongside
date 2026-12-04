import { Avatar } from "@/components/avatar";
import { FriendRequestForm, NewCircleForm } from "@/components/extra-forms";
import { InviteLinkPanel } from "@/components/invite-link";
import { Button } from "@/components/ui/button";
import {
  acceptFriend,
  blockFriend,
  cancelInvite,
  declineFriend,
  regenerateInviteLink,
  removeFriend,
  unblockFriend,
} from "@/lib/actions";
import { shortCityLabel } from "@/lib/cities";
import { listFriendEdges, listGroups } from "@/lib/data";
import { inviteUrl, resolveAppOrigin } from "@/lib/invite";
import { ensureOpenInvite, listPendingEmailInvites } from "@/lib/invites";
import { nameList } from "@/lib/names";
import { requireUser } from "@/lib/session";
import { headers } from "next/headers";
import Link from "next/link";

export const metadata = { title: "Friends" };
export const instant = false;

export default async function FriendsPage({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string | string[] | undefined; invite?: string | string[] | undefined }>;
}) {
  const [user, params, headerList] = await Promise.all([requireUser(), searchParams, headers()]);
  const [edges, groups, openInvite, pendingInvites] = await Promise.all([
    listFriendEdges(user.id),
    listGroups(user.id),
    ensureOpenInvite(user.id),
    listPendingEmailInvites(user.id),
  ]);
  const origin = resolveAppOrigin({
    betterAuthUrl: process.env.BETTER_AUTH_URL,
    forwardedHost: headerList.get("x-forwarded-host"),
    host: headerList.get("host"),
    forwardedProto: headerList.get("x-forwarded-proto"),
  });
  const connectedParam = typeof params.connected === "string" ? params.connected : "";
  const inviteFlag = typeof params.invite === "string" ? params.invite : "";
  const friends = edges.filter((edge) => edge.status === "accepted");
  const incoming = edges.filter((edge) => edge.status === "pending" && edge.direction === "incoming");
  const outgoing = edges.filter((edge) => edge.status === "pending" && edge.direction === "outgoing");
  const blocked = edges.filter((edge) => edge.status === "blocked" && edge.blockedBy === user.id);

  return (
    <div className="mx-auto grid max-w-3xl gap-8">
      <header>
        <h1 className="font-display text-5xl leading-none">Friends</h1>
        <p className="mt-3 max-w-xl text-muted-foreground">
          You both have to say yes before a plan is shared. If they aren&apos;t here yet, send them a link. Circles are
          how you keep a fringe friend from seeing everything. Blocking hides someone in both directions.
        </p>
      </header>
      {connectedParam ? (
        <p className="rounded-3xl border border-border bg-card px-4 py-3 text-sm">
          {connectionCopy(connectedParam, friends.map((edge) => edge.person.name))}
        </p>
      ) : null}
      {inviteFlag === "blocked" ? (
        <p className="rounded-3xl bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          You can&apos;t connect with that person right now.
        </p>
      ) : null}
      {incoming.length > 0 ? (
        <section className="grid gap-2">
          <h2 className="font-display text-3xl">Waiting on you</h2>
          {incoming.map((edge) => (
            <div key={edge.friendshipId} className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-card px-4 py-3">
              <PersonLine name={edge.person.name} city={edge.person.city} />
              <div className="flex shrink-0 gap-2">
                <form action={acceptFriend}>
                  <input type="hidden" name="id" value={edge.friendshipId} />
                  <button type="submit" className="rounded-full bg-foreground px-3 py-1.5 text-sm text-background">
                    Accept
                  </button>
                </form>
                <form action={declineFriend}>
                  <input type="hidden" name="id" value={edge.friendshipId} />
                  <button type="submit" className="rounded-full border border-border px-3 py-1.5 text-sm">
                    Decline
                  </button>
                </form>
              </div>
            </div>
          ))}
        </section>
      ) : null}
      <section className="grid gap-3">
        <h2 className="font-display text-3xl">Your people</h2>
        {friends.length === 0 ? (
          <p className="text-sm text-muted-foreground">No one yet. Ask with their email, or send your invite link.</p>
        ) : (
          friends.map((edge) => (
            <div key={edge.friendshipId} className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card px-4 py-3">
              <PersonLine name={edge.person.name} city={edge.person.city} />
              <div className="flex shrink-0 gap-3 text-sm">
                <form action={blockFriend}>
                  <input type="hidden" name="userId" value={edge.person.id} />
                  <button type="submit" className="text-muted-foreground hover:text-foreground">
                    Block
                  </button>
                </form>
                <form action={removeFriend}>
                  <input type="hidden" name="userId" value={edge.person.id} />
                  <button type="submit" className="text-muted-foreground hover:text-foreground">
                    Remove
                  </button>
                </form>
              </div>
            </div>
          ))
        )}
      </section>
      <section className="rounded-3xl border border-border bg-card p-4">
        <h2 className="font-display text-3xl">Add someone</h2>
        <div className="mt-4">
          <FriendRequestForm />
        </div>
        {outgoing.length > 0 ? (
          <ul className="mt-4 grid gap-2 text-sm text-muted-foreground">
            {outgoing.map((edge) => (
              <li key={edge.friendshipId} className="flex items-center justify-between">
                <span>Waiting on {edge.person.name}</span>
                <form action={declineFriend}>
                  <input type="hidden" name="id" value={edge.friendshipId} />
                  <button type="submit" className="text-xs">
                    Cancel
                  </button>
                </form>
              </li>
            ))}
          </ul>
        ) : null}
        {pendingInvites.length > 0 ? (
          <div className="mt-5 grid gap-3">
            <h3 className="text-sm font-medium">Pending invites</h3>
            <p className="text-sm text-muted-foreground">Each link works for 30 days.</p>
            {pendingInvites.map((invite) => (
              <div key={invite.id} className="grid gap-2 rounded-2xl bg-background px-3 py-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm">{invite.email}</span>
                  <form action={cancelInvite}>
                    <input type="hidden" name="id" value={invite.id} />
                    <button type="submit" className="text-xs text-muted-foreground hover:text-foreground">
                      Cancel
                    </button>
                  </form>
                </div>
                <InviteLinkPanel
                  url={inviteUrl(origin, invite.token)}
                  message="Send this to them. When they join, you'll be connected."
                />
              </div>
            ))}
          </div>
        ) : null}
      </section>
      <section className="grid gap-3 rounded-3xl border border-border bg-card p-4">
        <h2 className="font-display text-3xl">Your invite link</h2>
        <InviteLinkPanel
          url={inviteUrl(origin, openInvite.token)}
          message="Anyone with this link can join Alongside and become your friend. Send this to them. When they join, you'll be connected."
        />
        <form action={regenerateInviteLink}>
          <Button type="submit" variant="outline" className="h-10 bg-card">
            Regenerate
          </Button>
        </form>
      </section>
      <section className="grid gap-3">
        <h2 className="font-display text-3xl">Circles</h2>
        {groups.length === 0 ? (
          <p className="text-sm text-muted-foreground">A circle is a list you can tag a plan to. Close friends, church, the soccer parents.</p>
        ) : (
          <ul className="grid gap-2">
            {groups.map((group) => (
              <li key={group.id}>
                <Link href={`/groups/${group.id}`} className="flex items-center justify-between rounded-3xl border border-border bg-card px-4 py-3">
                  <span>
                    <span className="block font-medium">{group.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {group.members.length === 0 ? "Just you" : group.members.map((member) => member.name).join(", ")}
                    </span>
                  </span>
                  <span className="text-sm text-primary">Open</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <NewCircleForm friends={friends.map((edge) => ({ id: edge.person.id, name: edge.person.name }))} />
      </section>
      {blocked.length > 0 ? (
        <section className="grid gap-2">
          <h2 className="font-display text-3xl">Blocked</h2>
          {blocked.map((edge) => (
            <div key={edge.friendshipId} className="flex items-center justify-between rounded-3xl bg-card px-4 py-3">
              <PersonLine name={edge.person.name} city={edge.person.city} />
              <form action={unblockFriend} className="shrink-0">
                <input type="hidden" name="userId" value={edge.person.id} />
                <button type="submit" className="text-sm">
                  Unblock
                </button>
              </form>
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
}

function connectionCopy(value: string, friendNames: string[]) {
  const trimmed = value.trim().slice(0, 200);
  if (!trimmed || trimmed === "1") return "You're connected.";
  if (friendNames.includes(trimmed)) return `You and ${trimmed} are connected.`;
  const pieces = trimmed
    .split(/, and | and |, /)
    .map((part) => part.trim())
    .filter(Boolean);
  if (pieces.length > 1 && pieces.every((part) => friendNames.includes(part))) {
    return `You and ${nameList(pieces)} are connected.`;
  }
  return "You're connected.";
}

function PersonLine({ name, city }: { name: string; city: string | null }) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <Avatar name={name} />
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium" title={name}>
          {name}
        </span>
        {city ? (
          <span className="block truncate text-xs text-muted-foreground" title={city}>
            {shortCityLabel(city)}
          </span>
        ) : null}
      </span>
    </span>
  );
}
