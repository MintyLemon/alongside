import { relations, sql } from "drizzle-orm";
import {
  boolean,
  date,
  doublePrecision,
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  city: text("city"),
  cityPlaceId: text("city_place_id"),
  cityLatitude: doublePrecision("city_latitude"),
  cityLongitude: doublePrecision("city_longitude"),
  cityCountryCode: text("city_country_code"),
  icsToken: text("ics_token").unique(),
  ...timestamps,
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (table) => [index("session_user_id_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", {
      withTimezone: true,
      mode: "date",
    }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
      withTimezone: true,
      mode: "date",
    }),
    scope: text("scope"),
    password: text("password"),
    ...timestamps,
  },
  (table) => [
    index("account_user_id_idx").on(table.userId),
    uniqueIndex("account_provider_account_idx").on(table.providerId, table.accountId),
  ],
);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow(),
});

export const friendships = pgTable(
  "friendship",
  {
    id: text("id").primaryKey(),
    requesterId: text("requester_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    addresseeId: text("addressee_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text("status").notNull(),
    blockedBy: text("blocked_by"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("friendship_requester_idx").on(table.requesterId),
    index("friendship_addressee_idx").on(table.addresseeId),
  ],
);

export const groups = pgTable(
  "circle",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("circle_owner_idx").on(table.ownerId)],
);

export const groupMembers = pgTable(
  "circle_member",
  {
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.groupId, table.userId] }),
    index("circle_member_user_idx").on(table.userId),
  ],
);

export const events = pgTable(
  "event",
  {
    id: text("id").primaryKey(),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    location: text("location"),
    startsAt: timestamp("starts_at", { withTimezone: true, mode: "date" }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true, mode: "date" }).notNull(),
    joinNote: text("join_note"),
    rsvpDeadline: date("rsvp_deadline"),
    visibility: text("visibility").notNull(),
    // Set when someone turns one of their own calendar events into a plan.
    // Friends never read this. It only marks "already shared" for the host.
    calendarSourceKey: text("calendar_source_key"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("event_host_idx").on(table.hostId),
    index("event_starts_idx").on(table.startsAt),
    index("event_host_source_idx").on(table.hostId, table.calendarSourceKey),
  ],
);

export const eventGroups = pgTable(
  "event_circle",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.groupId] })],
);

export const rsvps = pgTable(
  "rsvp",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text("status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.userId] })],
);

export const comments = pgTable(
  "comment",
  {
    id: text("id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("comment_event_idx").on(table.eventId)],
);

export const trips = pgTable(
  "trip",
  {
    id: text("id").primaryKey(),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    destination: text("destination"),
    description: text("description"),
    windowStart: date("window_start").notNull(),
    windowEnd: date("window_end").notNull(),
    visibility: text("visibility").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("trip_host_idx").on(table.hostId)],
);

export const tripGroups = pgTable(
  "trip_circle",
  {
    tripId: text("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.tripId, table.groupId] })],
);

export const tripInterests = pgTable(
  "trip_interest",
  {
    tripId: text("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text("status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.tripId, table.userId] })],
);

export const availabilityDays = pgTable(
  "availability_day",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    status: text("status").notNull(),
    note: text("note"),
  },
  (table) => [primaryKey({ columns: [table.userId, table.day] })],
);

export const invites = pgTable(
  "invite",
  {
    id: text("id").primaryKey(),
    inviterId: text("inviter_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // Null for the inviter's reusable personal link. Set for an email invite.
    email: text("email"),
    token: text("token").notNull(),
    // Null means the link lasts until it is regenerated. Email invites set a date.
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }),
    acceptedAt: timestamp("accepted_at", { withTimezone: true, mode: "date" }),
    acceptedBy: text("accepted_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("invite_token_idx").on(table.token),
    index("invite_inviter_idx").on(table.inviterId),
    index("invite_email_idx").on(table.email),
    uniqueIndex("invite_inviter_email_idx")
      .on(table.inviterId, table.email)
      .where(sql`${table.email} is not null`),
    uniqueIndex("invite_open_link_idx")
      .on(table.inviterId)
      .where(sql`${table.email} is null`),
  ],
);

export const calendarConnections = pgTable(
  "calendar_connection",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    status: text("status").notNull(),
    // ICS only. Encrypted with BETTER_AUTH_SECRET. Never sent to the client.
    feedCiphertext: text("feed_ciphertext"),
    // Hostname only, so Settings can say where the feed came from.
    feedHost: text("feed_host"),
    syncedAt: timestamp("synced_at", { withTimezone: true, mode: "date" }),
    attemptedAt: timestamp("attempted_at", { withTimezone: true, mode: "date" }),
    syncError: text("sync_error"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("calendar_connection_user_provider_idx").on(table.userId, table.provider),
    index("calendar_connection_user_idx").on(table.userId),
  ],
);

export const googleCalendars = pgTable(
  "google_calendar",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    calendarId: text("calendar_id").notNull(),
    summary: text("summary").notNull(),
    primary: boolean("primary").notNull().default(false),
    selected: boolean("selected").notNull().default(false),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.calendarId] }),
    index("google_calendar_user_idx").on(table.userId),
  ],
);

// Busy intervals only. No titles, locations, or descriptions.
export const calendarBusyBlocks = pgTable(
  "calendar_busy_block",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true, mode: "date" }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true, mode: "date" }).notNull(),
  },
  (table) => [
    index("calendar_busy_user_start_idx").on(table.userId, table.startsAt),
    index("calendar_busy_user_provider_idx").on(table.userId, table.provider),
  ],
);

// Titles stay here and are only read for the account that owns the connection.
export const calendarEventCache = pgTable(
  "calendar_event_cache",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    externalId: text("external_id").notNull(),
    title: text("title").notNull(),
    location: text("location"),
    startsAt: timestamp("starts_at", { withTimezone: true, mode: "date" }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true, mode: "date" }).notNull(),
    allDay: boolean("all_day").notNull().default(false),
  },
  (table) => [
    uniqueIndex("calendar_event_cache_identity_idx").on(table.userId, table.provider, table.externalId),
    index("calendar_event_cache_user_start_idx").on(table.userId, table.startsAt),
  ],
);

export const userRelations = relations(user, ({ many }) => ({
  events: many(events),
  rsvps: many(rsvps),
  comments: many(comments),
  trips: many(trips),
  tripInterests: many(tripInterests),
  ownedGroups: many(groups),
  memberships: many(groupMembers),
}));

export const eventsRelations = relations(events, ({ one, many }) => ({
  host: one(user, { fields: [events.hostId], references: [user.id] }),
  rsvps: many(rsvps),
  comments: many(comments),
  eventGroups: many(eventGroups),
}));

export const eventGroupsRelations = relations(eventGroups, ({ one }) => ({
  event: one(events, { fields: [eventGroups.eventId], references: [events.id] }),
  group: one(groups, { fields: [eventGroups.groupId], references: [groups.id] }),
}));

export const rsvpsRelations = relations(rsvps, ({ one }) => ({
  event: one(events, { fields: [rsvps.eventId], references: [events.id] }),
  user: one(user, { fields: [rsvps.userId], references: [user.id] }),
}));

export const commentsRelations = relations(comments, ({ one }) => ({
  event: one(events, { fields: [comments.eventId], references: [events.id] }),
  user: one(user, { fields: [comments.userId], references: [user.id] }),
}));

export const groupsRelations = relations(groups, ({ one, many }) => ({
  owner: one(user, { fields: [groups.ownerId], references: [user.id] }),
  members: many(groupMembers),
  eventGroups: many(eventGroups),
  tripGroups: many(tripGroups),
}));

export const groupMembersRelations = relations(groupMembers, ({ one }) => ({
  group: one(groups, { fields: [groupMembers.groupId], references: [groups.id] }),
  user: one(user, { fields: [groupMembers.userId], references: [user.id] }),
}));

export const tripsRelations = relations(trips, ({ one, many }) => ({
  host: one(user, { fields: [trips.hostId], references: [user.id] }),
  interests: many(tripInterests),
  tripGroups: many(tripGroups),
}));

export const tripGroupsRelations = relations(tripGroups, ({ one }) => ({
  trip: one(trips, { fields: [tripGroups.tripId], references: [trips.id] }),
  group: one(groups, { fields: [tripGroups.groupId], references: [groups.id] }),
}));

export const tripInterestsRelations = relations(tripInterests, ({ one }) => ({
  trip: one(trips, { fields: [tripInterests.tripId], references: [trips.id] }),
  user: one(user, { fields: [tripInterests.userId], references: [user.id] }),
}));
