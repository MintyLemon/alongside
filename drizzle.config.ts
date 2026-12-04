import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

// A DATABASE_URL already in the environment wins, so a production migrate
// does not pick up a local .env.local by accident.
if (!process.env.DATABASE_URL) {
  config({ path: ".env.local" });
}

export default defineConfig({
  schema: "./lib/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
});
