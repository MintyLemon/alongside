import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { isDemoMode } from "./demo-mode";
import { googleCredentials, googleSignInMessage, isGoogleAuthConfigured } from "./google";

const previous = {
  NODE_ENV: process.env.NODE_ENV,
  NEXT_PUBLIC_DEMO_MODE: process.env.NEXT_PUBLIC_DEMO_MODE,
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
};

afterEach(() => {
  restore("NODE_ENV", previous.NODE_ENV);
  restore("NEXT_PUBLIC_DEMO_MODE", previous.NEXT_PUBLIC_DEMO_MODE);
  restore("GOOGLE_CLIENT_ID", previous.GOOGLE_CLIENT_ID);
  restore("GOOGLE_CLIENT_SECRET", previous.GOOGLE_CLIENT_SECRET);
});

function env() {
  return process.env as Record<string, string | undefined>;
}

function restore(key: string, value: string | undefined) {
  if (value === undefined) delete env()[key];
  else env()[key] = value;
}

describe("demo mode", () => {
  it("shows demo accounts outside production when the flag is unset", () => {
    env().NODE_ENV = "development";
    delete process.env.NEXT_PUBLIC_DEMO_MODE;
    assert.equal(isDemoMode(), true);
  });

  it("hides demo accounts on a production build when the flag is unset", () => {
    env().NODE_ENV = "production";
    delete process.env.NEXT_PUBLIC_DEMO_MODE;
    assert.equal(isDemoMode(), false);
  });

  it("lets the flag force demo accounts on or off", () => {
    env().NODE_ENV = "production";
    process.env.NEXT_PUBLIC_DEMO_MODE = "true";
    assert.equal(isDemoMode(), true);
    env().NODE_ENV = "development";
    process.env.NEXT_PUBLIC_DEMO_MODE = "false";
    assert.equal(isDemoMode(), false);
  });
});

describe("google auth config", () => {
  it("stays off unless both credentials are present", () => {
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    assert.equal(isGoogleAuthConfigured(), false);
    process.env.GOOGLE_CLIENT_ID = "id";
    process.env.GOOGLE_CLIENT_SECRET = "   ";
    assert.equal(googleCredentials(), null);
    process.env.GOOGLE_CLIENT_SECRET = "secret";
    assert.deepEqual(googleCredentials(), { clientId: "id", clientSecret: "secret" });
  });

  it("maps callback errors to short messages", () => {
    assert.equal(googleSignInMessage(null), null);
    assert.match(googleSignInMessage("email_not_verified") ?? "", /confirm/i);
    assert.match(googleSignInMessage("something_else") ?? "", /didn't finish/i);
  });
});
