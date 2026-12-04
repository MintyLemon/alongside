import { config } from "dotenv";

config({ path: ".env.local" });

const DEMO_PASSWORD = "comejoinme";

const people = [
  { key: "victor", name: "Victor", email: "victor@demo.alongside.test", city: "New York, NY" },
  { key: "ziyue", name: "Ziyue", email: "ziyue@demo.alongside.test", city: "New York, NY" },
  { key: "kieran", name: "Kieran", email: "kieran@demo.alongside.test", city: "Brooklyn, NY" },
  { key: "braden", name: "Braden", email: "braden@demo.alongside.test", city: "New York, NY" },
  { key: "maya", name: "Maya", email: "maya@demo.alongside.test", city: "New York, NY" },
  { key: "chris", name: "Chris", email: "chris@demo.alongside.test", city: "Queens, NY" },
  { key: "alex", name: "Alex", email: "alex@demo.alongside.test", city: "Jersey City, NJ" },
] as const;

async function main() {
  const { sql } = await import("drizzle-orm");
  const { getDb, closeDb } = await import("../lib/db");
  const { auth } = await import("../lib/auth");
  const { user } = await import("../lib/schema");
  const {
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
  } = await import("../lib/schema");
  const { eq } = await import("drizzle-orm");
  const { eachDay, parseWallTime } = await import("../lib/dates");
  const { listVisibleEvents, listVisibleTrips } = await import("../lib/data");
  const { summarizeRange, openWeekends, openStretches } = await import("../lib/overlap");
  const { listMarks, peopleForScope } = await import("../lib/data");

  const db = getDb();
  await db.execute(sql`
    TRUNCATE TABLE
      comment,
      rsvp,
      event_circle,
      event,
      trip_interest,
      trip_circle,
      trip,
      availability_day,
      circle_member,
      circle,
      friendship,
      verification,
      session,
      account,
      "user"
    RESTART IDENTITY CASCADE
  `);

  const ids: Record<string, string> = {};
  for (const person of people) {
    const result = await auth.api.signUpEmail({
      body: {
        name: person.name,
        email: person.email,
        password: DEMO_PASSWORD,
      },
      headers: new Headers({ origin: "http://127.0.0.1:43123" }),
    });
    if (!result?.user) {
      throw new Error(`Could not create ${person.email}`);
    }
    ids[person.key] = result.user.id;
    await db.update(user).set({ city: person.city }).where(eq(user.id, result.user.id));
  }

  async function connect(
    from: string,
    to: string,
    status: "accepted" | "pending" | "blocked" = "accepted",
    blockedBy?: string,
  ) {
    await db.insert(friendships).values({
      id: crypto.randomUUID(),
      requesterId: ids[from],
      addresseeId: ids[to],
      status,
      blockedBy: blockedBy ? ids[blockedBy] : null,
    });
  }

  await connect("victor", "ziyue");
  await connect("victor", "kieran");
  await connect("victor", "braden");
  await connect("victor", "maya");
  await connect("victor", "alex", "blocked", "victor");
  await connect("chris", "victor", "pending");
  await connect("ziyue", "kieran");
  await connect("ziyue", "braden");
  await connect("kieran", "braden");
  await connect("maya", "ziyue", "pending");

  async function circle(owner: string, name: string, members: string[]) {
    const id = crypto.randomUUID();
    await db.insert(groups).values({ id, ownerId: ids[owner], name });
    if (members.length > 0) {
      await db.insert(groupMembers).values(members.map((member) => ({ groupId: id, userId: ids[member] })));
    }
    return id;
  }

  const closeFriends = await circle("victor", "Close friends", ["ziyue", "kieran", "braden"]);
  const work = await circle("victor", "Work", ["maya"]);
  await circle("ziyue", "Neighborhood", ["victor", "braden"]);
  const usual = await circle("braden", "The usual", ["victor", "ziyue", "kieran"]);
  await circle("kieran", "Weekend people", ["victor", "ziyue", "braden"]);
  const mayaWork = await circle("maya", "Work friends", ["victor"]);

  async function plan(input: {
    host: string;
    title: string;
    description?: string;
    location?: string;
    start: string;
    end: string;
    joinNote?: string;
    deadline?: string;
    groups?: string[];
    rsvps?: { who: string; status: "in" | "interested" | "out" }[];
    comments?: { who: string; body: string }[];
  }) {
    const startsAt = parseWallTime(input.start);
    const endsAt = parseWallTime(input.end);
    if (!startsAt || !endsAt) throw new Error(`Bad time for ${input.title}`);
    const id = crypto.randomUUID();
    await db.insert(events).values({
      id,
      hostId: ids[input.host],
      title: input.title,
      description: input.description ?? null,
      location: input.location ?? null,
      startsAt,
      endsAt,
      joinNote: input.joinNote ?? null,
      rsvpDeadline: input.deadline ?? null,
      visibility: input.groups && input.groups.length > 0 ? "groups" : "all_friends",
    });
    if (input.groups?.length) {
      await db.insert(eventGroups).values(input.groups.map((groupId) => ({ eventId: id, groupId })));
    }
    if (input.rsvps?.length) {
      await db.insert(rsvps).values(
        input.rsvps.map((rsvp) => ({
          eventId: id,
          userId: ids[rsvp.who],
          status: rsvp.status,
        })),
      );
    }
    if (input.comments?.length) {
      await db.insert(comments).values(
        input.comments.map((comment) => ({
          id: crypto.randomUUID(),
          eventId: id,
          userId: ids[comment.who],
          body: comment.body,
        })),
      );
    }
    return id;
  }

  await plan({
    host: "kieran",
    title: "Saturday soccer, sideline",
    location: "Prospect Park, long meadow",
    start: "2026-12-12T09:30",
    end: "2026-12-12T11:00",
    joinNote: "Come join me on the sideline. Bring a coffee, not a gift.",
    description: "My kid's game. We usually wander to a bakery after if it isn't freezing.",
    rsvps: [
      { who: "victor", status: "in" },
      { who: "ziyue", status: "interested" },
    ],
  });

  await plan({
    host: "ziyue",
    title: "Sunday at St. Paul's, then lunch",
    location: "St. Paul's, then the West Village",
    start: "2026-12-13T10:30",
    end: "2026-12-13T13:30",
    joinNote: "Come join me for church and a long lunch after. No ticket, just show up.",
    rsvps: [
      { who: "victor", status: "interested" },
      { who: "braden", status: "in" },
    ],
  });

  await plan({
    host: "maya",
    title: "Gallery opening on the Bowery",
    location: "A small room on the Bowery",
    start: "2026-12-17T18:30",
    end: "2026-12-17T21:00",
    joinNote: "Come join me if you want a quiet Thursday. Work people only.",
    groups: [mayaWork],
    rsvps: [{ who: "victor", status: "interested" }],
  });

  await plan({
    host: "victor",
    title: "Coffee, no plan past the first cup",
    location: "Devoción, Downtown Brooklyn",
    start: "2026-12-19T10:00",
    end: "2026-12-19T11:30",
    joinNote: "Come join me. If three of us show up we'll stay for a second.",
    rsvps: [
      { who: "ziyue", status: "in" },
      { who: "maya", status: "interested" },
    ],
  });

  await plan({
    host: "victor",
    title: "Nets vs Raptors",
    location: "Barclays Center, Brooklyn",
    start: "2027-01-23T19:30",
    end: "2027-01-23T22:30",
    deadline: "2027-01-10",
    joinNote: "Come join me. If we buy by Jan 10 we can sit together in 111.",
    description: "Saturday night. I'll hold a block of four until the deadline, then release whatever we don't use.",
    groups: [closeFriends],
    rsvps: [
      { who: "ziyue", status: "in" },
      { who: "kieran", status: "interested" },
      { who: "braden", status: "out" },
    ],
    comments: [
      { who: "ziyue", body: "I'm in. Aisle if we can — I like being able to get up." },
      { who: "victor", body: "I'll grab a block Friday if we're at three. Kieran, no pressure." },
      { who: "kieran", body: "Don't wait on me. If the 24th stays clear I'll jump in." },
    ],
  });

  await plan({
    host: "braden",
    title: "Japanese Breakfast at Brooklyn Steel",
    location: "Brooklyn Steel",
    start: "2027-02-12T20:00",
    end: "2027-02-12T23:00",
    deadline: "2026-12-18",
    joinNote: "Come join me — presale ends Dec 18 if we want a block of four.",
    groups: [usual],
    rsvps: [
      { who: "victor", status: "in" },
      { who: "ziyue", status: "interested" },
      { who: "kieran", status: "in" },
    ],
    comments: [
      { who: "victor", body: "Presale link whenever you have it." },
      { who: "braden", body: "It goes up Thursday. If we're four I'll buy the row." },
    ],
  });

  const japan = crypto.randomUUID();
  await db.insert(trips).values({
    id: japan,
    hostId: ids.victor,
    title: "Japan, sometime next summer",
    destination: "Japan",
    description:
      "Two weeks, not nailed down. Trains, one city we linger in, no itinerary spreadsheet yet. Looking for who can actually do it.",
    windowStart: "2027-06-01",
    windowEnd: "2027-08-31",
    visibility: "groups",
  });
  await db.insert(tripGroups).values({ tripId: japan, groupId: closeFriends });
  await db.insert(tripInterests).values([
    { tripId: japan, userId: ids.ziyue, status: "in" },
    { tripId: japan, userId: ids.kieran, status: "interested" },
    { tripId: japan, userId: ids.braden, status: "interested" },
  ]);

  const hudson = crypto.randomUUID();
  await db.insert(trips).values({
    id: hudson,
    hostId: ids.ziyue,
    title: "A long weekend upstate",
    destination: "Hudson Valley",
    description: "A house with a bad couch and a good kitchen. Roughly between mid-January and the end of February.",
    windowStart: "2027-01-16",
    windowEnd: "2027-02-28",
    visibility: "all_friends",
  });
  await db.insert(tripInterests).values([
    { tripId: hudson, userId: ids.victor, status: "in" },
    { tripId: hudson, userId: ids.kieran, status: "interested" },
    { tripId: hudson, userId: ids.braden, status: "pass" },
  ]);

  const marks: { who: string; start: string; end: string; status: "busy" | "free"; note?: string }[] = [
    { who: "victor", start: "2027-06-04", end: "2027-06-07", status: "free", note: "Could do Japan this weekend" },
    { who: "ziyue", start: "2027-06-04", end: "2027-06-07", status: "free", note: "Free" },
    { who: "kieran", start: "2027-06-04", end: "2027-06-07", status: "free", note: "Free" },
    { who: "braden", start: "2027-06-04", end: "2027-06-07", status: "free", note: "Free" },
    { who: "kieran", start: "2027-06-11", end: "2027-06-14", status: "busy", note: "Wedding in the Hudson Valley" },
    { who: "victor", start: "2027-06-24", end: "2027-06-30", status: "busy", note: "Family week" },
    { who: "braden", start: "2027-07-02", end: "2027-07-05", status: "busy", note: "July 4 at the shore" },
    { who: "victor", start: "2027-07-09", end: "2027-07-12", status: "free" },
    { who: "ziyue", start: "2027-07-09", end: "2027-07-12", status: "free" },
    { who: "kieran", start: "2027-07-09", end: "2027-07-12", status: "free" },
    { who: "braden", start: "2027-07-09", end: "2027-07-12", status: "free" },
    { who: "ziyue", start: "2027-07-16", end: "2027-07-19", status: "busy", note: "Already booked" },
    { who: "kieran", start: "2027-07-30", end: "2027-08-02", status: "busy", note: "Out of town" },
    { who: "victor", start: "2027-08-12", end: "2027-08-16", status: "busy", note: "Work offsite" },
    { who: "braden", start: "2027-08-13", end: "2027-08-16", status: "busy", note: "Visiting home" },
    { who: "ziyue", start: "2027-08-27", end: "2027-08-30", status: "busy", note: "A wedding" },
    { who: "ziyue", start: "2026-12-24", end: "2026-12-26", status: "busy", note: "With family" },
    { who: "braden", start: "2027-02-20", end: "2027-02-22", status: "busy", note: "Already out" },
  ];

  const rows = marks.flatMap((mark) =>
    eachDay(mark.start, mark.end).map((day) => ({
      userId: ids[mark.who],
      day,
      status: mark.status,
      note: mark.note ?? null,
    })),
  );
  await db.insert(availabilityDays).values(rows);

  const victorEvents = await listVisibleEvents(ids.victor);
  const mayaEvents = await listVisibleEvents(ids.maya);
  const ziyueEvents = await listVisibleEvents(ids.ziyue);
  const titles = (items: { title: string }[]) => items.map((item) => item.title);
  if (!titles(victorEvents).some((title) => title.includes("Nets"))) throw new Error("Victor cannot see the Nets game");
  if (!titles(victorEvents).some((title) => title.includes("Gallery"))) throw new Error("Victor cannot see Maya's opening");
  if (titles(mayaEvents).some((title) => title.includes("Nets"))) throw new Error("Maya can see a close-friends plan");
  if (!titles(mayaEvents).some((title) => title.includes("Coffee"))) throw new Error("Maya cannot see an all-friends plan");
  if (titles(ziyueEvents).some((title) => title.includes("Gallery"))) throw new Error("Ziyue can see a work-only plan");

  const victorTrips = await listVisibleTrips(ids.victor);
  const japanTrip = victorTrips.find((trip) => trip.title.includes("Japan"));
  if (!japanTrip) throw new Error("Japan trip missing");
  const circlePeople = await peopleForScope(ids.victor, japanTrip.hostId, japanTrip.visibility, japanTrip.groupIds);
  const japanMarks = await listMarks(
    circlePeople.map((person) => person.id),
    japanTrip.windowStart,
    japanTrip.windowEnd,
  );
  const days = summarizeRange(
    circlePeople,
    japanMarks.map((mark) => ({
      userId: mark.userId,
      day: mark.day,
      status: mark.status === "free" ? "free" : "busy",
    })),
    japanTrip.windowStart,
    japanTrip.windowEnd,
  );
  const weekends = openWeekends(days);
  const stretches = openStretches(days, 7);
  if (!weekends.some((weekend) => weekend.start === "2027-06-05" && weekend.kind === "all-free")) {
    throw new Error("June 5 weekend should be all free");
  }
  if (weekends.some((weekend) => weekend.start === "2027-06-12")) {
    throw new Error("Kieran's wedding weekend should not be open");
  }
  if (stretches.length === 0) throw new Error("Expected a week-long opening for Japan");

  console.log(`Seeded ${people.length} people.`);
  console.log(`Demo password: ${DEMO_PASSWORD}`);
  console.log(`Japan openings: ${weekends.length} weekends, ${stretches.length} stretches of 7+ days.`);
  await closeDb();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
