import { and, asc, eq, gte, inArray, lte, or } from "drizzle-orm";
import { mergeAvailability } from "./calendar/intervals";
import { calendarBusyDays, refreshCalendarsIfStale } from "./calendar/sync";
import { getDb } from "./db";
import {
  availabilityDays,
  events,
  friendships,
  groupMembers,
  groups,
  trips,
  user,
} from "./schema";
import type {
  EventItem,
  FriendEdge,
  GroupItem,
  Person,
  RsvpStatus,
  TripItem,
  Visibility,
} from "./types";

function taggedVisible(
  viewerId: string,
  hostId: string,
  visibility: string,
  circles: { members: { userId: string }[] }[],
) {
  if (hostId === viewerId) return true;
  if (visibility === "all_friends") return true;
  return circles.some((circle) => circle.members.some((member) => member.userId === viewerId));
}

export async function listFriendEdges(userId: string): Promise<FriendEdge[]> {
  const rows = await getDb()
    .select()
    .from(friendships)
    .where(or(eq(friendships.requesterId, userId), eq(friendships.addresseeId, userId)));
  if (rows.length === 0) return [];
  const otherIds = rows.map((row) => (row.requesterId === userId ? row.addresseeId : row.requesterId));
  const people = await getDb().select().from(user).where(inArray(user.id, otherIds));
  const byId = new Map(people.map((person) => [person.id, person]));
  return rows.flatMap((row) => {
    const otherId = row.requesterId === userId ? row.addresseeId : row.requesterId;
    const person = byId.get(otherId);
    if (!person) return [];
    return [
      {
        friendshipId: row.id,
        status: row.status,
        blockedBy: row.blockedBy,
        direction: row.addresseeId === userId ? "incoming" : "outgoing",
        person: { id: person.id, name: person.name, city: person.city },
      } satisfies FriendEdge,
    ];
  });
}

export async function acceptedFriendIds(userId: string) {
  const edges = await listFriendEdges(userId);
  return edges.filter((edge) => edge.status === "accepted").map((edge) => edge.person.id);
}

export async function listPeople(ids: string[]): Promise<Person[]> {
  if (ids.length === 0) return [];
  const rows = await getDb()
    .select({ id: user.id, name: user.name, city: user.city })
    .from(user)
    .where(inArray(user.id, ids));
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.flatMap((id) => {
    const row = byId.get(id);
    return row ? [row] : [];
  });
}

export async function findUserByEmail(email: string) {
  const [row] = await getDb()
    .select({ id: user.id, name: user.name, email: user.email, city: user.city })
    .from(user)
    .where(eq(user.email, email.toLowerCase()))
    .limit(1);
  return row ?? null;
}

export async function listGroups(ownerId: string): Promise<GroupItem[]> {
  const owned = await getDb().query.groups.findMany({
    where: eq(groups.ownerId, ownerId),
    with: { members: { with: { user: true } } },
    orderBy: [asc(groups.name)],
  });
  return owned.map((group) => ({
    id: group.id,
    ownerId: group.ownerId,
    name: group.name,
    members: group.members
      .map((member) => ({
        id: member.user.id,
        name: member.user.name,
        city: member.user.city,
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  }));
}

export async function getOwnedGroup(ownerId: string, groupId: string) {
  const [group] = (await listGroups(ownerId)).filter((item) => item.id === groupId);
  return group ?? null;
}

function mapEvent(row: {
  id: string;
  hostId: string;
  title: string;
  description: string | null;
  location: string | null;
  startsAt: Date;
  endsAt: Date;
  joinNote: string | null;
  rsvpDeadline: string | null;
  visibility: string;
  host: { name: string };
  rsvps: { userId: string; status: string; user: { name: string } }[];
  comments: { id: string; userId: string; body: string; createdAt: Date; user: { name: string } }[];
  eventGroups: { groupId: string; group: { name: string; members: { userId: string }[] } }[];
}): EventItem {
  const order: Record<string, number> = { in: 0, interested: 1, out: 2 };
  return {
    id: row.id,
    hostId: row.hostId,
    hostName: row.host.name,
    title: row.title,
    description: row.description,
    location: row.location,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    joinNote: row.joinNote,
    rsvpDeadline: row.rsvpDeadline,
    visibility: row.visibility as Visibility,
    groupIds: row.eventGroups.map((link) => link.groupId),
    groupNames: row.eventGroups.map((link) => link.group.name),
    commentCount: row.comments.length,
    comments: [...row.comments]
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((comment) => ({
        id: comment.id,
        userId: comment.userId,
        name: comment.user.name,
        body: comment.body,
        createdAt: comment.createdAt.toISOString(),
      })),
    rsvps: [...row.rsvps]
      .sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9) || a.user.name.localeCompare(b.user.name))
      .map((rsvp) => ({
        userId: rsvp.userId,
        name: rsvp.user.name,
        status: rsvp.status as RsvpStatus,
      })),
  };
}

export async function listVisibleEvents(viewerId: string) {
  const friendIds = await acceptedFriendIds(viewerId);
  const hostIds = [viewerId, ...friendIds];
  const rows = await getDb().query.events.findMany({
    where: inArray(events.hostId, hostIds),
    with: {
      host: true,
      rsvps: { with: { user: true } },
      comments: { with: { user: true } },
      eventGroups: { with: { group: { with: { members: true } } } },
    },
    orderBy: [asc(events.startsAt)],
  });
  return rows
    .filter((row) =>
      taggedVisible(
        viewerId,
        row.hostId,
        row.visibility,
        row.eventGroups.map((link) => link.group),
      ),
    )
    .map(mapEvent);
}

export async function getVisibleEvent(viewerId: string, eventId: string) {
  const eventsForViewer = await listVisibleEvents(viewerId);
  return eventsForViewer.find((event) => event.id === eventId) ?? null;
}

function mapTrip(row: {
  id: string;
  hostId: string;
  title: string;
  destination: string | null;
  description: string | null;
  windowStart: string;
  windowEnd: string;
  visibility: string;
  host: { name: string };
  interests: { userId: string; status: string; user: { name: string } }[];
  tripGroups: { groupId: string; group: { name: string; members: { userId: string }[] } }[];
}): TripItem {
  return {
    id: row.id,
    hostId: row.hostId,
    hostName: row.host.name,
    title: row.title,
    destination: row.destination,
    description: row.description,
    windowStart: row.windowStart,
    windowEnd: row.windowEnd,
    visibility: row.visibility as Visibility,
    groupIds: row.tripGroups.map((link) => link.groupId),
    groupNames: row.tripGroups.map((link) => link.group.name),
    interests: row.interests
      .map((interest) => ({
        userId: interest.userId,
        name: interest.user.name,
        status: interest.status as TripItem["interests"][number]["status"],
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

export async function listVisibleTrips(viewerId: string) {
  const friendIds = await acceptedFriendIds(viewerId);
  const hostIds = [viewerId, ...friendIds];
  const rows = await getDb().query.trips.findMany({
    where: inArray(trips.hostId, hostIds),
    with: {
      host: true,
      interests: { with: { user: true } },
      tripGroups: { with: { group: { with: { members: true } } } },
    },
    orderBy: [asc(trips.windowStart)],
  });
  return rows
    .filter((row) =>
      taggedVisible(
        viewerId,
        row.hostId,
        row.visibility,
        row.tripGroups.map((link) => link.group),
      ),
    )
    .map(mapTrip);
}

export async function getVisibleTrip(viewerId: string, tripId: string) {
  const visible = await listVisibleTrips(viewerId);
  return visible.find((trip) => trip.id === tripId) ?? null;
}

export async function peopleForScope(viewerId: string, hostId: string, visibility: Visibility, groupIds: string[]) {
  const friendIds = await acceptedFriendIds(viewerId);
  const allowed = new Set([viewerId, ...friendIds]);
  let candidateIds: string[] = [hostId];
  if (visibility === "groups") {
    if (groupIds.length > 0) {
      const members = await getDb()
        .select({ userId: groupMembers.userId })
        .from(groupMembers)
        .where(inArray(groupMembers.groupId, groupIds));
      candidateIds = [hostId, ...members.map((member) => member.userId)];
    }
  } else {
    candidateIds = [hostId, ...(await acceptedFriendIds(hostId))];
  }
  const unique = [...new Set(candidateIds)].filter((id) => allowed.has(id));
  return listPeople(unique);
}

export async function listMarks(userIds: string[], from: string, to: string) {
  if (userIds.length === 0) return [];
  await refreshCalendarsIfStale(userIds);
  const manual = await getDb()
    .select({
      userId: availabilityDays.userId,
      day: availabilityDays.day,
      status: availabilityDays.status,
      note: availabilityDays.note,
    })
    .from(availabilityDays)
    .where(
      and(
        inArray(availabilityDays.userId, userIds),
        gte(availabilityDays.day, from),
        lte(availabilityDays.day, to),
      ),
    );
  const fromCalendar = await calendarBusyDays(userIds, from, to);
  return mergeAvailability(
    manual.map((mark) => ({
      userId: mark.userId,
      day: mark.day,
      status: mark.status === "free" ? "free" : "busy",
      note: mark.note,
    })),
    fromCalendar,
  );
}

export async function myMarks(userId: string) {
  return getDb()
    .select()
    .from(availabilityDays)
    .where(eq(availabilityDays.userId, userId))
    .orderBy(asc(availabilityDays.day));
}

export async function userByIcsToken(token: string) {
  const [row] = await getDb()
    .select({ id: user.id, name: user.name })
    .from(user)
    .where(eq(user.icsToken, token))
    .limit(1);
  return row ?? null;
}

export async function countIncoming(userId: string) {
  const edges = await listFriendEdges(userId);
  return edges.filter((edge) => edge.status === "pending" && edge.direction === "incoming").length;
}
