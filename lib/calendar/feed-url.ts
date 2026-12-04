import { lookup } from "node:dns/promises";

const MAX_BYTES = 2_000_000;
const MAX_REDIRECTS = 3;

export type LookupFn = (hostname: string) => Promise<{ address: string }[]>;

const defaultLookup: LookupFn = async (hostname) => lookup(hostname, { all: true, verbatim: true });

export function normalizeFeedUrl(input: string) {
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > 2000) return fail("Paste a calendar link.");
  if (/[\s]/.test(trimmed)) return fail("That calendar link doesn't look right.");
  let candidate = trimmed;
  if (candidate.toLowerCase().startsWith("webcal://")) candidate = `https://${candidate.slice("webcal://".length)}`;
  if (candidate.toLowerCase().startsWith("webcals://")) candidate = `https://${candidate.slice("webcals://".length)}`;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return fail("That calendar link doesn't look right.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return fail("Use an https, http, or webcal link.");
  }
  if (url.username || url.password) return fail("That calendar link doesn't look right.");
  if (url.port && url.port !== "80" && url.port !== "443") return fail("That calendar link isn't public.");
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    return fail("That calendar link isn't public.");
  }
  if (isIpLiteral(host) && isPrivateAddress(host)) return fail("That calendar link isn't public.");
  return { ok: true as const, url };
}

export async function assertPublicUrl(url: URL, resolve: LookupFn = defaultLookup) {
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    return fail("That calendar link isn't public.");
  }
  if (isIpLiteral(host)) {
    if (isPrivateAddress(host)) return fail("That calendar link isn't public.");
    return { ok: true as const };
  }
  let records: { address: string }[];
  try {
    records = await resolve(host);
  } catch {
    return fail("Couldn't find that calendar.");
  }
  if (records.length === 0 || records.some((record) => isPrivateAddress(record.address))) {
    return fail("That calendar link isn't public.");
  }
  return { ok: true as const };
}

export async function fetchFeedText(
  input: string,
  deps?: { lookup?: LookupFn; fetchImpl?: typeof fetch },
) {
  const normalized = normalizeFeedUrl(input);
  if (!normalized.ok) return normalized;
  const resolve = deps?.lookup ?? defaultLookup;
  const fetchImpl = deps?.fetchImpl ?? fetch;
  let current = normalized.url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const allowed = await assertPublicUrl(current, resolve);
    if (!allowed.ok) return allowed;
    let response: Response;
    try {
      response = await fetchImpl(current, {
        redirect: "manual",
        signal: AbortSignal.timeout(8000),
        headers: { accept: "text/calendar, text/plain, */*" },
      });
    } catch {
      return fail("Couldn't read that calendar.");
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) return fail("Couldn't read that calendar.");
      try {
        current = new URL(location, current);
      } catch {
        return fail("Couldn't read that calendar.");
      }
      continue;
    }
    if (!response.ok) return fail("Couldn't read that calendar.");
    const declared = Number(response.headers.get("content-length") ?? "0");
    if (declared > MAX_BYTES) return fail("That calendar is too large to import.");
    const text = await readLimited(response);
    if (text === null) return fail("That calendar is too large to import.");
    if (!text.includes("BEGIN:VCALENDAR")) return fail("That link didn't look like a calendar.");
    return { ok: true as const, text, host: current.hostname };
  }
  return fail("Couldn't read that calendar.");
}

async function readLimited(response: Response) {
  if (!response.body) {
    const text = await response.text();
    return text.length > MAX_BYTES ? null : text;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

function fail(error: string) {
  return { ok: false as const, error };
}

function isIpLiteral(host: string) {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":");
}

export function isPrivateAddress(address: string) {
  const lower = address.toLowerCase().split("%")[0] ?? "";
  if (!lower || lower === "::" || lower === "::1") return true;
  const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPrivateAddress(mapped[1] ?? "");
  if (lower.startsWith("fc") || lower.startsWith("fd")) return true;
  if (/^fe[89ab]/.test(lower)) return true;
  if (lower.includes(":")) return false;
  const parts = lower.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return true;
  const a = parts[0] ?? 0;
  const b = parts[1] ?? 0;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}
