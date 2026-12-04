"use server";

import { and, eq, inArray, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import {
  acceptedFriendIds,
  findUserByEmail,
  listGroups,
} from "./data";
import { getDb } from "./db";
import { isDemoMode } from "./demo-mode";
import { chosenCityFromForm } from "./cities";
import { DEMO_PASSWORD, DEMO_PEOPLE } from "./demo";
import { eachDay, isValidDate } from "./dates";
import { eventFields, rangeFields, tripFields, clean } from "./form";
import { INVITE_COOKIE, inviteUrl, isInviteToken, resolveAppOrigin } from "./invite";
import {
  cancelEmailInvite,
  createOrReuseEmailInvite,
  fulfillInvites,
  regenerateOpenInvite,
} from "./invites";
import {
  availabilityDays,
  comments,
  eventGroups,
  events,
  friendships,
  groupMembers,
  groups,
  rsvps,
  tripGroups,
  tripInterests,
  trips,
  user,
} from "./schema";
import { requireUser } from "./session";
import { generateIcsToken } from "./tokens";
import type { ActionState, InterestStatus, RsvpStatus } from "./types";
import { nameList } from "./names";

function calendarSourceKey(formData: FormData) {
  const value = clean(formData.get("calendarSourceKey"));
  if (!/^(google|ics):[^\s]{1,380}$/.test(value)) return null;
  return value;
}

function refreshPlans() {
  revalidatePath("/home");
  revalidatePath("/calendar");
  revalidatePath("/calendar/from");
  revalidatePath("/trips");
  revalidatePath("/friends");
  revalidatePath("/availability");
  revalidatePath("/overlap");
  revalidatePath("/groups");
  revalidatePath("/settings");
}

async function ownedGroupIds(ownerId: string, groupIds: string[]) {
  if (groupIds.length === 0) return [];
  const owned = await listGroups(ownerId);
  const allowed = new Set(owned.map((group) => group.id));
  return groupIds.filter((id) => allowed.has(id));
}

export async function createEvent(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const current = await requireUser();
  const parsed = eventFields(formData);
  if (!parsed.ok) return { error: parsed.error };
  const groupIds = await ownedGroupIds(current.id, parsed.groupIds);
  if (parsed.visibility === "groups" && groupIds.length === 0) {
    return { error: "Pick a circle you actually have." };
  }
  const id = crypto.randomUUID();
  const db = getDb();
  await db.insert(events).values({
    id,
    hostId: current.id,
    title: parsed.title,
    description: parsed.description,
    location: parsed.location,
    startsAt: parsed.startsAt,
    endsAt: parsed.endsAt,
    joinNote: parsed.joinNote,
    rsvpDeadline: parsed.rsvpDeadline,
    visibility: parsed.visibility,
    calendarSourceKey: calendarSourceKey(formData),
  });
  if (groupIds.length > 0) {
    await db.insert(eventGroups).values(groupIds.map((groupId) => ({ eventId: id, groupId })));
  }
  refreshPlans();
  redirect(`/events/${id}`);
}

export async function updateEvent(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const current = await requireUser();
  const id = clean(formData.get("id"));
  const parsed = eventFields(formData);
  if (!parsed.ok) return { error: parsed.error };
  const db = getDb();
  const [existing] = await db.select().from(events).where(eq(events.id, id)).limit(1);
  if (!existing || existing.hostId !== current.id) return { error: "You can only edit plans you host." };
  const groupIds = await ownedGroupIds(current.id, parsed.groupIds);
  if (parsed.visibility === "groups" && groupIds.length === 0) {
    return { error: "Pick a circle you actually have." };
  }
  await db
    .update(events)
    .set({
      title: parsed.title,
      description: parsed.description,
      location: parsed.location,
      startsAt: parsed.startsAt,
      endsAt: parsed.endsAt,
      joinNote: parsed.joinNote,
      rsvpDeadline: parsed.rsvpDeadline,
      visibility: parsed.visibility,
    })
    .where(eq(events.id, id));
  await db.delete(eventGroups).where(eq(eventGroups.eventId, id));
  if (groupIds.length > 0) {
    await db.insert(eventGroups).values(groupIds.map((groupId) => ({ eventId: id, groupId })));
  }
  refreshPlans();
  redirect(`/events/${id}`);
}

export async function deleteEvent(formData: FormData) {
  const current = await requireUser();
  const id = clean(formData.get("id"));
  const db = getDb();
  const [existing] = await db.select().from(events).where(eq(events.id, id)).limit(1);
  if (existing && existing.hostId === current.id) {
    await db.delete(events).where(eq(events.id, id));
  }
  refreshPlans();
  redirect("/home");
}

export async function setRsvp(eventId: string, status: RsvpStatus): Promise<ActionState> {
  const current = await requireUser();
  if (!["in", "interested", "out"].includes(status)) return { error: "Pick a response." };
  const { getVisibleEvent } = await import("./data");
  const event = await getVisibleEvent(current.id, eventId);
  if (!event) return { error: "That plan isn't visible to you." };
  if (event.hostId === current.id) return { error: "You're already the host." };
  await getDb()
    .insert(rsvps)
    .values({ eventId, userId: current.id, status })
    .onConflictDoUpdate({
      target: [rsvps.eventId, rsvps.userId],
      set: { status },
    });
  refreshPlans();
  revalidatePath(`/events/${eventId}`);
  return null;
}

export async function addComment(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const current = await requireUser();
  const eventId = clean(formData.get("eventId"));
  const body = clean(formData.get("body"));
  if (body.length < 1) return { error: "Write a note first." };
  if (body.length > 1000) return { error: "Keep the note under 1,000 characters." };
  const { getVisibleEvent } = await import("./data");
  const event = await getVisibleEvent(current.id, eventId);
  if (!event) return { error: "That plan isn't visible to you." };
  await getDb().insert(comments).values({
    id: crypto.randomUUID(),
    eventId,
    userId: current.id,
    body,
  });
  revalidatePath(`/events/${eventId}`);
  revalidatePath("/home");
  return null;
}

export async function deleteComment(formData: FormData) {
  const current = await requireUser();
  const id = clean(formData.get("id"));
  const eventId = clean(formData.get("eventId"));
  await getDb().delete(comments).where(and(eq(comments.id, id), eq(comments.userId, current.id)));
  revalidatePath(`/events/${eventId}`);
}

export async function createTrip(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const current = await requireUser();
  const parsed = tripFields(formData);
  if (!parsed.ok) return { error: parsed.error };
  const groupIds = await ownedGroupIds(current.id, parsed.groupIds);
  if (parsed.visibility === "groups" && groupIds.length === 0) {
    return { error: "Pick a circle you actually have." };
  }
  const id = crypto.randomUUID();
  const db = getDb();
  await db.insert(trips).values({
    id,
    hostId: current.id,
    title: parsed.title,
    destination: parsed.destination,
    description: parsed.description,
    windowStart: parsed.windowStart,
    windowEnd: parsed.windowEnd,
    visibility: parsed.visibility,
  });
  if (groupIds.length > 0) {
    await db.insert(tripGroups).values(groupIds.map((groupId) => ({ tripId: id, groupId })));
  }
  refreshPlans();
  redirect(`/trips/${id}`);
}

export async function updateTrip(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const current = await requireUser();
  const id = clean(formData.get("id"));
  const parsed = tripFields(formData);
  if (!parsed.ok) return { error: parsed.error };
  const db = getDb();
  const [existing] = await db.select().from(trips).where(eq(trips.id, id)).limit(1);
  if (!existing || existing.hostId !== current.id) return { error: "You can only edit trips you posted." };
  const groupIds = await ownedGroupIds(current.id, parsed.groupIds);
  if (parsed.visibility === "groups" && groupIds.length === 0) {
    return { error: "Pick a circle you actually have." };
  }
  await db
    .update(trips)
    .set({
      title: parsed.title,
      destination: parsed.destination,
      description: parsed.description,
      windowStart: parsed.windowStart,
      windowEnd: parsed.windowEnd,
      visibility: parsed.visibility,
    })
    .where(eq(trips.id, id));
  await db.delete(tripGroups).where(eq(tripGroups.tripId, id));
  if (groupIds.length > 0) {
    await db.insert(tripGroups).values(groupIds.map((groupId) => ({ tripId: id, groupId })));
  }
  refreshPlans();
  redirect(`/trips/${id}`);
}

export async function deleteTrip(formData: FormData) {
  const current = await requireUser();
  const id = clean(formData.get("id"));
  const db = getDb();
  const [existing] = await db.select().from(trips).where(eq(trips.id, id)).limit(1);
  if (existing && existing.hostId === current.id) {
    await db.delete(trips).where(eq(trips.id, id));
  }
  refreshPlans();
  redirect("/trips");
}

export async function setInterest(tripId: string, status: InterestStatus): Promise<ActionState> {
  const current = await requireUser();
  if (!["in", "interested", "pass"].includes(status)) return { error: "Pick a response." };
  const { getVisibleTrip } = await import("./data");
  const trip = await getVisibleTrip(current.id, tripId);
  if (!trip) return { error: "That trip isn't visible to you." };
  if (trip.hostId === current.id) return { error: "You posted this one." };
  await getDb()
    .insert(tripInterests)
    .values({ tripId, userId: current.id, status })
    .onConflictDoUpdate({
      target: [tripInterests.tripId, tripInterests.userId],
      set: { status },
    });
  refreshPlans();
  revalidatePath(`/trips/${tripId}`);
  return null;
}

async function pair(userId: string, otherId: string) {
  const db = getDb();
  const rows = await db
    .select()
    .from(friendships)
    .where(
      or(
        and(eq(friendships.requesterId, userId), eq(friendships.addresseeId, otherId)),
        and(eq(friendships.requesterId, otherId), eq(friendships.addresseeId, userId)),
      ),
    );
  return rows[0] ?? null;
}

async function dropFromCircles(userId: string, otherId: string) {
  const db = getDb();
  const mine = await db.select({ id: groups.id }).from(groups).where(eq(groups.ownerId, userId));
  const theirs = await db.select({ id: groups.id }).from(groups).where(eq(groups.ownerId, otherId));
  if (mine.length > 0) {
    await db
      .delete(groupMembers)
      .where(
        and(
          eq(groupMembers.userId, otherId),
          inArray(
            groupMembers.groupId,
            mine.map((group) => group.id),
          ),
        ),
      );
  }
  if (theirs.length > 0) {
    await db
      .delete(groupMembers)
      .where(
        and(
          eq(groupMembers.userId, userId),
          inArray(
            groupMembers.groupId,
            theirs.map((group) => group.id),
          ),
        ),
      );
  }
}

export async function sendFriendRequest(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const current = await requireUser();
  const email = clean(formData.get("email")).toLowerCase();
  if (!email.includes("@") || email.length > 254) return { error: "Enter the email they signed up with." };
  const other = await findUserByEmail(email);
  if (!other) {
    const invite = await createOrReuseEmailInvite(current.id, email);
    const { headers } = await import("next/headers");
    const headerList = await headers();
    const origin = resolveAppOrigin({
      betterAuthUrl: process.env.BETTER_AUTH_URL,
      forwardedHost: headerList.get("x-forwarded-host"),
      host: headerList.get("host"),
      forwardedProto: headerList.get("x-forwarded-proto"),
    });
    refreshPlans();
    return { inviteUrl: inviteUrl(origin, invite.token) };
  }
  if (other.id === current.id) return { error: "That's you." };
  const existing = await pair(current.id, other.id);
  if (existing?.status === "accepted") return { error: `${other.name} is already in your circle.` };
  if (existing?.status === "blocked") return { error: "You can't send a request to this person right now." };
  if (existing?.status === "pending") {
    if (existing.addresseeId === current.id) {
      await getDb().update(friendships).set({ status: "accepted" }).where(eq(friendships.id, existing.id));
      refreshPlans();
      return null;
    }
    return { error: "You already asked. Waiting on them." };
  }
  await getDb().insert(friendships).values({
    id: crypto.randomUUID(),
    requesterId: current.id,
    addresseeId: other.id,
    status: "pending",
  });
  refreshPlans();
  return null;
}

export async function cancelInvite(formData: FormData) {
  const current = await requireUser();
  await cancelEmailInvite(current.id, clean(formData.get("id")));
}

export async function regenerateInviteLink() {
  const current = await requireUser();
  await regenerateOpenInvite(current.id);
}

export async function acceptInvite(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const current = await requireUser();
  const token = clean(formData.get("token"));
  const result = await fulfillInvites({ userId: current.id, email: current.email, token });
  await clearInviteCookie();
  if (result.invalid) return { error: "This invite link isn't valid. Ask your friend for a new one." };
  if (result.expired) return { error: "This invite expired. Ask them to send a new one." };
  if (result.self) return { error: "This is your invite link. Send it to someone else." };
  if (result.blocked && result.names.length === 0) {
    return { error: "You can't connect with this person right now." };
  }
  redirect(connectedPath(result.names));
}

export async function acceptFriend(formData: FormData) {
  const current = await requireUser();
  const id = clean(formData.get("id"));
  await getDb()
    .update(friendships)
    .set({ status: "accepted" })
    .where(and(eq(friendships.id, id), eq(friendships.addresseeId, current.id), eq(friendships.status, "pending")));
  refreshPlans();
}

export async function declineFriend(formData: FormData) {
  const current = await requireUser();
  const id = clean(formData.get("id"));
  await getDb()
    .delete(friendships)
    .where(
      and(
        eq(friendships.id, id),
        eq(friendships.status, "pending"),
        or(eq(friendships.addresseeId, current.id), eq(friendships.requesterId, current.id)),
      ),
    );
  refreshPlans();
}

export async function removeFriend(formData: FormData) {
  const current = await requireUser();
  const otherId = clean(formData.get("userId"));
  const existing = await pair(current.id, otherId);
  if (!existing) return;
  await dropFromCircles(current.id, otherId);
  await getDb().delete(friendships).where(eq(friendships.id, existing.id));
  refreshPlans();
}

export async function blockFriend(formData: FormData) {
  const current = await requireUser();
  const otherId = clean(formData.get("userId"));
  const existing = await pair(current.id, otherId);
  if (!existing || existing.status !== "accepted") return;
  await dropFromCircles(current.id, otherId);
  await getDb()
    .update(friendships)
    .set({ status: "blocked", blockedBy: current.id })
    .where(eq(friendships.id, existing.id));
  refreshPlans();
}

export async function unblockFriend(formData: FormData) {
  const current = await requireUser();
  const otherId = clean(formData.get("userId"));
  const existing = await pair(current.id, otherId);
  if (!existing || existing.status !== "blocked" || existing.blockedBy !== current.id) return;
  await getDb()
    .update(friendships)
    .set({ status: "accepted", blockedBy: null })
    .where(eq(friendships.id, existing.id));
  refreshPlans();
}

export async function createGroup(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const current = await requireUser();
  const name = clean(formData.get("name"));
  if (name.length < 2) return { error: "Name the circle." };
  if (name.length > 40) return { error: "Keep the circle name under 40 characters." };
  const friends = new Set(await acceptedFriendIds(current.id));
  const memberIds = formData
    .getAll("memberIds")
    .map(String)
    .filter((id) => friends.has(id));
  const id = crypto.randomUUID();
  const db = getDb();
  await db.insert(groups).values({ id, ownerId: current.id, name });
  if (memberIds.length > 0) {
    await db.insert(groupMembers).values(memberIds.map((userId) => ({ groupId: id, userId })));
  }
  refreshPlans();
  redirect(`/groups/${id}`);
}

export async function renameGroup(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const current = await requireUser();
  const id = clean(formData.get("id"));
  const name = clean(formData.get("name"));
  if (name.length < 2) return { error: "Name the circle." };
  await getDb()
    .update(groups)
    .set({ name })
    .where(and(eq(groups.id, id), eq(groups.ownerId, current.id)));
  revalidatePath(`/groups/${id}`);
  revalidatePath("/friends");
  return null;
}

export async function deleteGroup(formData: FormData) {
  const current = await requireUser();
  const id = clean(formData.get("id"));
  await getDb().delete(groups).where(and(eq(groups.id, id), eq(groups.ownerId, current.id)));
  refreshPlans();
  redirect("/friends");
}

export async function addGroupMember(formData: FormData) {
  const current = await requireUser();
  const groupId = clean(formData.get("groupId"));
  const userId = clean(formData.get("userId"));
  const db = getDb();
  const [group] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
  if (!group || group.ownerId !== current.id) return;
  const friends = await acceptedFriendIds(current.id);
  if (!friends.includes(userId)) return;
  await db.insert(groupMembers).values({ groupId, userId }).onConflictDoNothing();
  refreshPlans();
  revalidatePath(`/groups/${groupId}`);
}

export async function removeGroupMember(formData: FormData) {
  const current = await requireUser();
  const groupId = clean(formData.get("groupId"));
  const userId = clean(formData.get("userId"));
  const db = getDb();
  const [group] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
  if (!group || group.ownerId !== current.id) return;
  await db
    .delete(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, userId)));
  refreshPlans();
  revalidatePath(`/groups/${groupId}`);
}

export async function cycleDay(formData: FormData) {
  const current = await requireUser();
  const day = clean(formData.get("day"));
  if (!isValidDate(day)) return;
  const db = getDb();
  const [existing] = await db
    .select()
    .from(availabilityDays)
    .where(and(eq(availabilityDays.userId, current.id), eq(availabilityDays.day, day)))
    .limit(1);
  if (!existing) {
    await db.insert(availabilityDays).values({ userId: current.id, day, status: "busy", note: null });
  } else if (existing.status === "busy") {
    await db
      .update(availabilityDays)
      .set({ status: "free" })
      .where(and(eq(availabilityDays.userId, current.id), eq(availabilityDays.day, day)));
  } else {
    await db
      .delete(availabilityDays)
      .where(and(eq(availabilityDays.userId, current.id), eq(availabilityDays.day, day)));
  }
  revalidatePath("/availability");
  revalidatePath("/overlap");
  revalidatePath("/groups");
}

export async function markRange(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const current = await requireUser();
  const parsed = rangeFields(formData);
  if (!parsed.ok) return { error: parsed.error };
  const db = getDb();
  await db
    .insert(availabilityDays)
    .values(
      parsed.days.map((day) => ({
        userId: current.id,
        day,
        status: parsed.status,
        note: parsed.note,
      })),
    )
    .onConflictDoUpdate({
      target: [availabilityDays.userId, availabilityDays.day],
      set: { status: parsed.status, note: parsed.note },
    });
  revalidatePath("/availability");
  revalidatePath("/overlap");
  return null;
}

export async function clearRange(formData: FormData) {
  const current = await requireUser();
  const start = clean(formData.get("start"));
  const end = clean(formData.get("end"));
  if (!isValidDate(start) || !isValidDate(end)) return;
  const days = eachDay(start, end);
  if (days.length === 0 || days.length > 120) return;
  await getDb()
    .delete(availabilityDays)
    .where(and(eq(availabilityDays.userId, current.id), inArray(availabilityDays.day, days)));
  revalidatePath("/availability");
  revalidatePath("/overlap");
}

export async function updateProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const current = await requireUser();
  const name = clean(formData.get("name"));
  if (name.length < 2) return { error: "Use the name your friends would recognize." };
  if (name.length > 60) return { error: "Keep your name under 60 characters." };
  const choice = chosenCityFromForm(formData);
  if (choice.kind === "invalid") return { error: choice.error };
  const next =
    choice.kind === "keep"
      ? { name }
      : choice.kind === "clear"
        ? { name, city: null, cityPlaceId: null, cityLatitude: null, cityLongitude: null, cityCountryCode: null }
        : {
            name,
            city: choice.city.label,
            cityPlaceId: choice.city.id,
            cityLatitude: choice.city.latitude,
            cityLongitude: choice.city.longitude,
            cityCountryCode: choice.city.countryCode,
          };
  await getDb().update(user).set(next).where(eq(user.id, current.id));
  revalidatePath("/settings");
  revalidatePath("/home");
  revalidatePath("/friends");
  return null;
}

export async function regenerateFeed() {
  const current = await requireUser();
  await getDb().update(user).set({ icsToken: generateIcsToken() }).where(eq(user.id, current.id));
  revalidatePath("/settings");
}

function authFailure(error: unknown, fallback: string) {
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string") {
    const message = error.message.trim();
    if (message && message.length < 180) return message;
  }
  return fallback;
}

export async function signInAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = clean(formData.get("email")).toLowerCase();
  const password = String(formData.get("password") ?? "");
  const { headers } = await import("next/headers");
  try {
    await auth.api.signInEmail({
      body: { email, password },
      headers: await headers(),
    });
  } catch (error) {
    return { error: authFailure(error, "That email and password didn't match.") };
  }
  return redirectAfterInvite(email, formData);
}

export async function signInDemo(formData: FormData) {
  if (!isDemoMode()) return;
  const email = clean(formData.get("email")).toLowerCase();
  if (!DEMO_PEOPLE.some((person) => person.email === email)) return;
  const { headers } = await import("next/headers");
  await auth.api.signInEmail({
    body: { email, password: DEMO_PASSWORD },
    headers: await headers(),
  });
  redirect("/home");
}

export async function signUpAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const name = clean(formData.get("name"));
  const email = clean(formData.get("email")).toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (name.length < 2) return { error: "Use the name your friends would recognize." };
  if (password.length < 8) return { error: "Use at least 8 characters." };
  const { headers } = await import("next/headers");
  try {
    await auth.api.signUpEmail({
      body: { name, email, password },
      headers: await headers(),
    });
  } catch (error) {
    return { error: authFailure(error, "Could not create that calendar.") };
  }
  return redirectAfterInvite(email, formData);
}

async function redirectAfterInvite(email: string, formData: FormData): Promise<never> {
  const account = await findUserByEmail(email);
  const token = await inviteTokenFromRequest(formData);
  if (account) {
    const result = await fulfillInvites({ userId: account.id, email: account.email, token });
    if (token) await clearInviteCookie();
    if (result.names.length > 0) redirect(connectedPath(result.names));
    if (token && result.blocked) redirect("/friends?invite=blocked");
  }
  redirect("/home");
}

function connectedPath(names: string[]) {
  const label = nameList(names);
  return label ? `/friends?connected=${encodeURIComponent(label)}` : "/friends?connected=1";
}

async function inviteTokenFromRequest(formData: FormData) {
  const fromForm = clean(formData.get("invite"));
  if (isInviteToken(fromForm)) return fromForm;
  const { cookies } = await import("next/headers");
  const fromCookie = (await cookies()).get(INVITE_COOKIE)?.value ?? "";
  return isInviteToken(fromCookie) ? fromCookie : null;
}

async function clearInviteCookie() {
  const { cookies } = await import("next/headers");
  (await cookies()).delete(INVITE_COOKIE);
}

export async function signOut() {
  const { headers } = await import("next/headers");
  await auth.api.signOut({ headers: await headers() });
  redirect("/");
}
