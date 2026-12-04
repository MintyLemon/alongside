import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { generateInviteToken } from "./tokens";
import {
  decideInvite,
  emailInviteExpiry,
  emailInvitePlan,
  inviteTokenFromPath,
  inviteTokenFromQuery,
  inviteUrl,
  isInviteExpired,
  isInviteToken,
  resolveAppOrigin,
} from "./invite";

describe("invite migration", () => {
  it("only adds the invite table", () => {
    const sql = readFileSync(new URL("../drizzle/0002_invites.sql", import.meta.url), "utf8").toLowerCase();
    assert.equal(/\bdrop\s+(table|column|index|constraint)\b/.test(sql), false);
    assert.equal(/\bdelete\s+from\b/.test(sql), false);
    assert.equal(sql.includes("truncate"), false);
    assert.equal(sql.includes('create table "invite"'), true);
  });
});

describe("invite tokens", () => {
  it("generates an unguessable url-safe token", () => {
    const token = generateInviteToken();
    assert.equal(isInviteToken(token), true);
    assert.equal(token.includes("+"), false);
    assert.equal(token.includes("/"), false);
    assert.notEqual(generateInviteToken(), token);
  });

  it("reads a token from the invite path and ignores other paths", () => {
    const token = generateInviteToken();
    assert.equal(inviteTokenFromPath(`/invite/${token}`), token);
    assert.equal(inviteTokenFromPath("/invite/finish"), null);
    assert.equal(inviteTokenFromPath("/invite/short"), null);
    assert.equal(inviteTokenFromPath(`/friends/${token}`), null);
    assert.equal(inviteTokenFromQuery([token]), token);
    assert.equal(inviteTokenFromQuery("nope"), null);
  });
});

describe("invite expiry", () => {
  const now = new Date("2026-06-01T12:00:00.000Z");

  it("expires an email invite after 30 days and never expires a personal link", () => {
    const expiry = emailInviteExpiry(now);
    assert.equal(expiry.toISOString(), "2026-07-01T12:00:00.000Z");
    assert.equal(isInviteExpired(expiry, new Date("2026-07-01T12:00:00.000Z")), true);
    assert.equal(isInviteExpired(expiry, new Date("2026-06-15T12:00:00.000Z")), false);
    assert.equal(isInviteExpired(null, now), false);
  });

  it("reuses a pending email invite and refreshes an expired one", () => {
    assert.equal(emailInvitePlan(null, now), "create");
    assert.equal(emailInvitePlan({ acceptedAt: null, expiresAt: emailInviteExpiry(now) }, now), "reuse");
    assert.equal(
      emailInvitePlan({ acceptedAt: null, expiresAt: new Date("2026-05-01T00:00:00.000Z") }, now),
      "refresh",
    );
    assert.equal(emailInvitePlan({ acceptedAt: now, expiresAt: emailInviteExpiry(now) }, now), "reset");
  });
});

describe("invite friendship", () => {
  it("connects when there is no row or a pending request, and stops for a block", () => {
    assert.equal(decideInvite(null), "connect");
    assert.equal(decideInvite({ status: "pending" }), "connect");
    assert.equal(decideInvite({ status: "accepted" }), "already");
    assert.equal(decideInvite({ status: "blocked" }), "blocked");
  });
});

describe("invite links", () => {
  it("uses the request host for preview and production", () => {
    assert.equal(
      resolveAppOrigin({
        betterAuthUrl: "https://alongside-friends.vercel.app",
        forwardedHost: "alongside-git-friend-invites-themintylemon.vercel.app",
        forwardedProto: "https",
      }),
      "https://alongside-git-friend-invites-themintylemon.vercel.app",
    );
    assert.equal(
      resolveAppOrigin({
        betterAuthUrl: "https://alongside-friends.vercel.app/",
        forwardedHost: "alongside-friends.vercel.app",
        forwardedProto: "https",
      }),
      "https://alongside-friends.vercel.app",
    );
  });

  it("keeps local links on the local host", () => {
    assert.equal(
      resolveAppOrigin({
        betterAuthUrl: "http://127.0.0.1:43123",
        host: "127.0.0.1:43123",
      }),
      "http://127.0.0.1:43123",
    );
  });

  it("ignores a host that is not this app", () => {
    assert.equal(
      resolveAppOrigin({
        betterAuthUrl: "https://alongside-friends.vercel.app",
        forwardedHost: "evil.example",
        forwardedProto: "https",
      }),
      "https://alongside-friends.vercel.app",
    );
    assert.equal(
      inviteUrl("https://alongside-friends.vercel.app", "abc"),
      "https://alongside-friends.vercel.app/invite/abc",
    );
  });
});
