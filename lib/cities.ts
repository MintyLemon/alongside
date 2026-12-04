const US_REGIONS: Record<string, string> = {
  Alabama: "AL",
  Alaska: "AK",
  Arizona: "AZ",
  Arkansas: "AR",
  California: "CA",
  Colorado: "CO",
  Connecticut: "CT",
  Delaware: "DE",
  "District of Columbia": "DC",
  Florida: "FL",
  Georgia: "GA",
  Hawaii: "HI",
  Idaho: "ID",
  Illinois: "IL",
  Indiana: "IN",
  Iowa: "IA",
  Kansas: "KS",
  Kentucky: "KY",
  Louisiana: "LA",
  Maine: "ME",
  Maryland: "MD",
  Massachusetts: "MA",
  Michigan: "MI",
  Minnesota: "MN",
  Mississippi: "MS",
  Missouri: "MO",
  Montana: "MT",
  Nebraska: "NE",
  Nevada: "NV",
  "New Hampshire": "NH",
  "New Jersey": "NJ",
  "New Mexico": "NM",
  "New York": "NY",
  "North Carolina": "NC",
  "North Dakota": "ND",
  Ohio: "OH",
  Oklahoma: "OK",
  Oregon: "OR",
  Pennsylvania: "PA",
  "Rhode Island": "RI",
  "South Carolina": "SC",
  "South Dakota": "SD",
  Tennessee: "TN",
  Texas: "TX",
  Utah: "UT",
  Vermont: "VT",
  Virginia: "VA",
  Washington: "WA",
  "West Virginia": "WV",
  Wisconsin: "WI",
  Wyoming: "WY",
};

export type CityOption = {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  countryCode: string;
};

/** Compact label: "City, Region", or "City, Country" when there is no region. */
export function shortCityLabel(label: string) {
  const parts = label
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  if (parts.length >= 3) return parts.slice(0, -1).join(", ");
  return parts.join(", ");
}

export function normalizeCityQuery(value: string) {
  const query = value.trim().replace(/\s+/g, " ");
  if (query.length < 2 || query.length > 80) return null;
  return query;
}

export function cityLabel(place: {
  name: string;
  admin1?: string | null;
  country?: string | null;
  countryCode?: string | null;
}) {
  const name = place.name.trim();
  const admin1 = place.admin1?.trim() ?? "";
  const countryCode = place.countryCode?.trim().toUpperCase() ?? "";
  const region =
    countryCode === "US" && US_REGIONS[admin1] ? US_REGIONS[admin1] : admin1 && admin1 !== name ? admin1 : "";
  const country = place.country?.trim() ?? "";
  const parts = [name, region, country].filter((part) => part.length > 0);
  return parts.filter((part, index) => parts.indexOf(part) === index).join(", ");
}

export function citiesFromGeocode(payload: unknown): CityOption[] {
  if (!payload || typeof payload !== "object" || !("results" in payload)) return [];
  const results = (payload as { results?: unknown }).results;
  if (!Array.isArray(results)) return [];
  const options: CityOption[] = [];
  for (const row of results) {
    if (!row || typeof row !== "object") continue;
    const record = row as Record<string, unknown>;
    const name = typeof record.name === "string" ? record.name : "";
    const country = typeof record.country === "string" ? record.country : "";
    const countryCode = typeof record.country_code === "string" ? record.country_code.toUpperCase() : "";
    const admin1 = typeof record.admin1 === "string" ? record.admin1 : "";
    if (typeof record.id !== "number" || !name.trim() || !country.trim() || !/^[A-Z]{2}$/.test(countryCode)) continue;
    if (typeof record.latitude !== "number" || typeof record.longitude !== "number") continue;
    if (record.latitude < -90 || record.latitude > 90 || record.longitude < -180 || record.longitude > 180) continue;
    options.push({
      id: `open-meteo:${record.id}`,
      label: cityLabel({ name, admin1, country, countryCode }),
      latitude: record.latitude,
      longitude: record.longitude,
      countryCode,
    });
  }
  return options;
}

export function chosenCityFromForm(formData: FormData):
  | { kind: "keep" }
  | { kind: "clear" }
  | { kind: "invalid"; error: string }
  | { kind: "set"; city: CityOption } {
  const action = String(formData.get("cityAction") ?? "").trim();
  if (action === "keep") return { kind: "keep" };
  if (action === "clear") return { kind: "clear" };
  if (action !== "set") return { kind: "invalid", error: "Pick a city from the list, or clear it." };

  const id = String(formData.get("cityPlaceId") ?? "").trim();
  const label = String(formData.get("cityLabel") ?? "").trim().replace(/\s+/g, " ");
  const countryCode = String(formData.get("cityCountryCode") ?? "").trim().toUpperCase();
  const latitude = Number(String(formData.get("cityLatitude") ?? ""));
  const longitude = Number(String(formData.get("cityLongitude") ?? ""));
  if (!/^open-meteo:\d+$/.test(id) || label.length < 2 || label.length > 120 || !/^[A-Z]{2}$/.test(countryCode)) {
    return { kind: "invalid", error: "Pick a city from the list, or clear it." };
  }
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    return { kind: "invalid", error: "Pick a city from the list, or clear it." };
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return { kind: "invalid", error: "Pick a city from the list, or clear it." };
  }
  return { kind: "set", city: { id, label, latitude, longitude, countryCode } };
}
