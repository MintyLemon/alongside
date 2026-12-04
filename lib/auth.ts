import { betterAuth } from "better-auth/minimal";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { getDb } from "./db";
import { googleCredentials } from "./google";
import { INVITE_COOKIE } from "./invite";
import { ensureOpenInvite, fulfillInvites } from "./invites";
import * as schema from "./schema";
import { user } from "./schema";
import { generateIcsToken } from "./tokens";

type InviteContext = {
  getCookie: (key: string) => string | null;
  setCookie: (key: string, value: string, options?: { maxAge?: number; path?: string }) => unknown;
} | null;

async function fulfillFromRequest(userId: string, email: string | null | undefined, context: InviteContext) {
  try {
    await ensureOpenInvite(userId);
    const token = context?.getCookie(INVITE_COOKIE) ?? null;
    const result = await fulfillInvites({ userId, email: email ?? "", token });
    if (token && (result.names.length > 0 || result.self || result.invalid || result.expired || result.blocked)) {
      context?.setCookie(INVITE_COOKIE, "", { maxAge: 0, path: "/" });
    }
  } catch (error) {
    console.error("Could not accept an invite.", error);
  }
}

const db = getDb();
const google = googleCredentials();

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    autoSignIn: true,
  },
  // Password sign-up never sets emailVerified (there is no verification mail).
  // A Google sign-in whose email Google has verified joins that existing user.
  // An unverified Google email does not, because Google is not a trusted provider.
  account: {
    accountLinking: {
      enabled: true,
      requireLocalEmailVerified: false,
      // An email account can link a Google account that uses a different address,
      // which is how someone connects a calendar without signing up through Google.
      allowDifferentEmails: true,
    },
  },
  ...(google
    ? {
        socialProviders: {
          google: {
            clientId: google.clientId,
            clientSecret: google.clientSecret,
            // Ask for a refresh token whenever Google is willing to issue one.
            // Calendar linking also sends prompt=consent so a later scope grant
            // still returns a refresh token. Sign-in itself does not force consent.
            accessType: "offline",
            mapProfileToUser(profile: { name?: string; email?: string }) {
              const name = profile.name?.trim() ?? "";
              if (name.length >= 2) return {};
              const local = profile.email?.split("@")[0]?.replace(/[._+-]+/g, " ").trim() ?? "";
              return { name: local.length >= 2 ? local : "Friend" };
            },
          },
        },
      }
    : {}),
  user: {
    additionalFields: {
      city: {
        type: "string",
        required: false,
      },
      icsToken: {
        type: "string",
        required: false,
        input: false,
        returned: false,
      },
    },
  },
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60,
    },
  },
  rateLimit: {
    window: 60,
    max: 60,
  },
  trustedOrigins: (request) => {
    const vercelHost = process.env.VERCEL_URL;
    const shared = [
      process.env.BETTER_AUTH_URL,
      vercelHost ? `https://${vercelHost.replace(/^https?:\/\//, "")}` : undefined,
      "https://*.vercel.app",
    ];
    if (process.env.NODE_ENV !== "production") {
      return [...shared, "http://127.0.0.1:43123", "http://localhost:43123", request?.headers.get("origin")];
    }
    return shared;
  },
  databaseHooks: {
    user: {
      create: {
        after: async (created, context) => {
          if (!created.icsToken) {
            await getDb()
              .update(user)
              .set({ icsToken: generateIcsToken() })
              .where(eq(user.id, created.id));
          }
          await fulfillFromRequest(created.id, created.email, context);
        },
      },
    },
    session: {
      create: {
        after: async (created, context) => {
          const [row] = await getDb()
            .select({ email: user.email })
            .from(user)
            .where(eq(user.id, created.userId))
            .limit(1);
          await fulfillFromRequest(created.userId, row?.email, context);
        },
      },
    },
  },
  plugins: [nextCookies()],
});
