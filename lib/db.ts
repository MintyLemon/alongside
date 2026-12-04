import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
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
  const local = url.includes("localhost") || url.includes("127.0.0.1");
  const pool = new Pool({
    connectionString: url,
    max: process.env.VERCEL ? 1 : 5,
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
