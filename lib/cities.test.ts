import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { chosenCityFromForm, citiesFromGeocode, cityLabel, normalizeCityQuery, shortCityLabel } from "./cities";

describe("city labels", () => {
  it("formats a US city as City, ST, Country", () => {
    assert.equal(
      cityLabel({ name: "New York", admin1: "New York", country: "United States", countryCode: "US" }),
      "New York, NY, United States",
    );
  });

  it("keeps a region's own name outside the US", () => {
    assert.equal(
      cityLabel({
        name: "Paris",
        admin1: "Île-de-France Region",
        country: "France",
        countryCode: "FR",
      }),
      "Paris, Île-de-France Region, France",
    );
  });

  it("drops a repeated region name", () => {
    assert.equal(cityLabel({ name: "Singapore", admin1: "Singapore", country: "Singapore", countryCode: "SG" }), "Singapore");
  });
});

describe("short city labels", () => {
  it("drops the country when a region is present", () => {
    assert.equal(shortCityLabel("New York, NY, United States"), "New York, NY");
    assert.equal(shortCityLabel("Paris, Île-de-France Region, France"), "Paris, Île-de-France Region");
  });

  it("keeps City, Country when there is no region", () => {
    assert.equal(shortCityLabel("Reykjavik, Iceland"), "Reykjavik, Iceland");
    assert.equal(shortCityLabel("Singapore"), "Singapore");
    assert.equal(shortCityLabel("Brooklyn, NY"), "Brooklyn, NY");
  });
});

describe("geocoder results", () => {
  it("keeps places with an id, country, and coordinates", () => {
    const cities = citiesFromGeocode({
      results: [
        { id: 5128581, name: "New York", latitude: 40.71, longitude: -74, country_code: "US", country: "United States", admin1: "New York" },
        { name: "Missing id", latitude: 1, longitude: 2, country_code: "US", country: "United States" },
      ],
    });
    assert.deepEqual(cities, [
      {
        id: "open-meteo:5128581",
        label: "New York, NY, United States",
        latitude: 40.71,
        longitude: -74,
        countryCode: "US",
      },
    ]);
  });

  it("ignores a short query", () => {
    assert.equal(normalizeCityQuery(" n "), null);
    assert.equal(normalizeCityQuery("  ny "), "ny");
  });
});

describe("chosen city", () => {
  it("keeps or clears without inventing a place", () => {
    assert.deepEqual(chosenCityFromForm(form({ cityAction: "keep" })), { kind: "keep" });
    assert.deepEqual(chosenCityFromForm(form({ cityAction: "clear" })), { kind: "clear" });
    assert.equal(chosenCityFromForm(form({ cityAction: "edit" })).kind, "invalid");
  });

  it("accepts a picked place and rejects a typed label", () => {
    const picked = chosenCityFromForm(
      form({
        cityAction: "set",
        cityPlaceId: "open-meteo:5128581",
        cityLabel: "New York, NY, United States",
        cityLatitude: "40.71427",
        cityLongitude: "-74.00597",
        cityCountryCode: "us",
      }),
    );
    assert.equal(picked.kind, "set");
    if (picked.kind === "set") assert.equal(picked.city.countryCode, "US");
    assert.equal(chosenCityFromForm(form({ cityAction: "set", cityLabel: "New York, NY" })).kind, "invalid");
  });
});

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}
