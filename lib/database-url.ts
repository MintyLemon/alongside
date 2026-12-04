const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

export function databaseHostname(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

export function isLocalDatabase(url: string) {
  return LOCAL_HOSTS.has(databaseHostname(url));
}

/**
 * node-pg does not understand Neon's `channel_binding` parameter, and recent
 * versions treat `sslmode=require` as verify-full, which rejects Neon's
 * certificate. Drop both for hosted URLs; the pool sets `ssl` itself.
 * Pooled hosts (the `-pooler` endpoint) are left as pooled hosts.
 */
export function normalizeDatabaseUrl(url: string) {
  try {
    const parsed = new URL(url);
    parsed.searchParams.delete("channel_binding");
    if (!LOCAL_HOSTS.has(parsed.hostname)) {
      parsed.searchParams.delete("sslmode");
    }
    return parsed.toString();
  } catch {
    return url;
  }
}

export function usesConnectionPooler(url: string) {
  return databaseHostname(url).includes("-pooler");
}

/**
 * Migrations need a direct connection. Neon on Vercel sets
 * DATABASE_URL_UNPOOLED beside the pooled DATABASE_URL the app uses at runtime.
 * A one-off migrate that only has DATABASE_URL still works.
 */
export function migrateDatabaseUrl(env: Record<string, string | undefined> = process.env) {
  const unpooled = env.DATABASE_URL_UNPOOLED?.trim();
  if (unpooled) return unpooled;
  return env.DATABASE_URL?.trim() ?? "";
}
