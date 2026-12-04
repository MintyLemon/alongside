import { betterAuth } from "better-auth/minimal";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { getDb } from "./db";
import * as schema from "./schema";
import { user } from "./schema";
import { generateIcsToken } from "./tokens";

const db = getDb();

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
        after: async (created) => {
          if (created.icsToken) return;
          await getDb()
            .update(user)
            .set({ icsToken: generateIcsToken() })
            .where(eq(user.id, created.id));
        },
      },
    },
  },
  plugins: [nextCookies()],
});
