export type ActionState = { error?: string; inviteUrl?: string } | null;

export type RsvpStatus = "in" | "interested" | "out";
export type InterestStatus = "in" | "interested" | "pass";
export type Visibility = "all_friends" | "groups";

export type Person = {
  id: string;
  name: string;
  city: string | null;
};

export type RsvpRecord = {
  userId: string;
  name: string;
  status: RsvpStatus;
};

export type CommentRecord = {
  id: string;
  userId: string;
  name: string;
  body: string;
  createdAt: string;
};

export type EventItem = {
  id: string;
  hostId: string;
  hostName: string;
  title: string;
  description: string | null;
  location: string | null;
  startsAt: string;
  endsAt: string;
  joinNote: string | null;
  rsvpDeadline: string | null;
  visibility: Visibility;
  groupNames: string[];
  groupIds: string[];
  rsvps: RsvpRecord[];
  commentCount: number;
  comments: CommentRecord[];
};

export type TripItem = {
  id: string;
  hostId: string;
  hostName: string;
  title: string;
  destination: string | null;
  description: string | null;
  windowStart: string;
  windowEnd: string;
  visibility: Visibility;
  groupNames: string[];
  groupIds: string[];
  interests: { userId: string; name: string; status: InterestStatus }[];
};

export type GroupItem = {
  id: string;
  ownerId: string;
  name: string;
  members: Person[];
};

export type FriendEdge = {
  friendshipId: string;
  person: Person;
  status: string;
  blockedBy: string | null;
  direction: "incoming" | "outgoing";
};
