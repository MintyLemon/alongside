import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";
import { migrateDatabaseUrl } from "./lib/database-url";

// An already-exported database URL wins, so a production migrate does not
// pick up a local .env.local by accident. DATABASE_URL_UNPOOLED is preferred
// when both are present (the Vercel production build has both).
if (!migrateDatabaseUrl()) {
  config({ path: ".env.local" });
}

export default defineConfig({
  schema: "./lib/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: migrateDatabaseUrl(),
  },
});
