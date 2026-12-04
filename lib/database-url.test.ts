import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isLocalDatabase, normalizeDatabaseUrl, usesConnectionPooler } from "./database-url";

describe("database url", () => {
  it("keeps a local url and does not force ssl changes", () => {
    const url = "postgres://alongside:alongside@127.0.0.1:5432/alongside";
    assert.equal(isLocalDatabase(url), true);
    assert.equal(normalizeDatabaseUrl(url), url);
    assert.equal(usesConnectionPooler(url), false);
  });

  it("strips Neon ssl and channel binding while keeping the pooled host", () => {
    const url =
      "postgresql://app:secret@ep-cool-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require";
    const normalized = normalizeDatabaseUrl(url);
    assert.equal(isLocalDatabase(url), false);
    assert.equal(usesConnectionPooler(url), true);
    assert.equal(normalized.includes("-pooler"), true);
    assert.equal(normalized.includes("sslmode"), false);
    assert.equal(normalized.includes("channel_binding"), false);
    assert.equal(normalized.includes("neondb"), true);
  });
});
