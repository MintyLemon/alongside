import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { isLocalDatabase, normalizeDatabaseUrl, usesConnectionPooler } from "./database-url";
import * as schema from "./schema";

type Database = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  alongsidePool?: Pool;
  alongsideDb?: Database;
};

export function getDb() {
  if (globalForDb.alongsideDb) return globalForDb.alongsideDb;
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. See .env.example.");
  }
  const local = isLocalDatabase(url);
  const pool = new Pool({
    connectionString: normalizeDatabaseUrl(url),
    // Neon's pooled endpoint is a transaction-mode pooler. One client per
    // serverless instance avoids holding extra server connections.
    max: process.env.VERCEL || usesConnectionPooler(url) ? 1 : 5,
    ssl: local ? undefined : { rejectUnauthorized: false },
  });
  const database = drizzle(pool, { schema });
  globalForDb.alongsidePool = pool;
  globalForDb.alongsideDb = database;
  return database;
}

export async function closeDb() {
  await globalForDb.alongsidePool?.end();
  globalForDb.alongsidePool = undefined;
  globalForDb.alongsideDb = undefined;
}
