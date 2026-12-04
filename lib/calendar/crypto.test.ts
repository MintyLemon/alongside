import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { decryptFeedUrl, encryptFeedUrl } from "./crypto";

const previous = process.env.BETTER_AUTH_SECRET;

afterEach(() => {
  if (previous === undefined) delete process.env.BETTER_AUTH_SECRET;
  else process.env.BETTER_AUTH_SECRET = previous;
});

describe("calendar link encryption", () => {
  it("round-trips a feed URL and does not store it in the clear", () => {
    process.env.BETTER_AUTH_SECRET = "test-secret-that-is-long-enough";
    const url = "https://calendar.example/private/basic.ics?token=super-secret";
    const stored = encryptFeedUrl(url);
    assert.equal(stored.includes("super-secret"), false);
    assert.equal(stored.includes("calendar.example"), false);
    assert.equal(decryptFeedUrl(stored), url);
    assert.notEqual(encryptFeedUrl(url), stored);
  });
});
