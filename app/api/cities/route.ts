import { citiesFromGeocode, normalizeCityQuery } from "@/lib/cities";
import { cacheLife } from "next/cache";

async function loadCities(name: string) {
  "use cache";
  cacheLife("days");
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", name);
  url.searchParams.set("count", "8");
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");
  const response = await fetch(url, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`Geocoder responded ${response.status}`);
  return citiesFromGeocode(await response.json());
}

export async function GET(request: Request) {
  const query = normalizeCityQuery(new URL(request.url).searchParams.get("q") ?? "");
  if (!query) return Response.json({ results: [] });
  try {
    const results = await loadCities(query);
    return Response.json({ results }, { headers: { "Cache-Control": "public, max-age=86400" } });
  } catch {
    return Response.json({ results: [], error: "unavailable" }, { status: 502 });
  }
}
