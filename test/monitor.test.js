import test from "node:test";
import assert from "node:assert/strict";
import {
  createMonitor,
  parseEvents,
  parseWeather,
  sites,
} from "../hazardFeeds.js";
const at = Date.UTC(2026, 5, 2, 12);
const point = { type: "Point", coordinates: [91, 26] };
const quake = {
  geometry: point,
  id: "example",
  properties: { type: "earthquake", time: at, mag: 4.8, place: "Test" },
};
const usgs = {
  metadata: { generated: at },
  type: "FeatureCollection",
  features: [quake],
};
const gdacs = {
  type: "FeatureCollection",
  features: [
    {
      geometry: point,
      properties: {
        eventtype: "FL",
        eventid: 8,
        datemodified: "2026-06-02T11:00:00",
        alertlevel: "Orange",
        country: "Example",
      },
    },
  ],
};
const weather = sites.map(([, latitude, longitude]) => ({
  latitude,
  longitude,
  hourly_units: {
    time: "unixtime",
    precipitation: "mm",
    wind_gusts_10m: "km/h",
  },
  hourly: {
    time: Array.from({ length: 24 }, (_, i) => at / 1000 + i * 3600),
    precipitation: Array(24).fill(1.5),
    wind_gusts_10m: Array(24).fill(40),
  },
}));
test("deduplicates event IDs, excludes old events, out-of-bounds points and non-earthquakes", () => {
  const features = [
    quake,
    quake,
    {
      ...quake,
      id: "old",
      properties: { ...quake.properties, time: at - 8 * 86400000 },
    },
    { ...quake, id: "bad", geometry: { type: "Point", coordinates: [0, 91] } },
    {
      ...quake,
      id: "blast",
      properties: { ...quake.properties, type: "quarry blast" },
    },
  ];
  const rows = parseEvents({ ...usgs, features }, "USGS", at);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].latitude, 26);
  assert.equal(rows[0].longitude, 91);
  assert.throws(() => parseEvents(usgs, "USGS", at + 7200000));
  assert.equal(parseEvents(gdacs, "GDACS", at)[0].type, "Flood");
});
test("rejects broken forecast data instead of treating missing values as zero", () => {
  const valid = parseWeather(weather, at);
  assert.equal(valid[0].precipitation, 36);
  assert.equal(valid[1].gust, 40);
  const broken = structuredClone(weather);
  broken[0].hourly.precipitation[1] = null;
  assert.throws(() => parseWeather(broken, at));
  assert.throws(() => parseWeather(weather, at + 7200000));
});
test("coalesces requests, isolates failures and expires cached reports", async () => {
  let now = at,
    calls = 0;
  const monitor = createMonitor(
    async (url) => {
      calls++;
      if (now !== at && url.includes("usgs")) throw Error("offline");
      return {
        ok: true,
        json: async () =>
          url.includes("usgs") ? usgs : url.includes("gdacs") ? gdacs : weather,
      };
    },
    () => now,
  );
  const [data] = await Promise.all([monitor(), monitor()]);
  assert.equal(calls, 3);
  assert.equal(data.events.length, 2);
  now += 310000;
  const partial = await monitor();
  assert.equal(calls, 4);
  assert.equal(partial.feeds[0].status, "stale");
  assert.equal(partial.events[0].stale, true);
  assert.equal(partial.feeds[1].status, "ok");
  now += 3600000;
  const expired = await monitor();
  assert.equal(expired.feeds[0].status, "unavailable");
  assert.equal(expired.events.length, 1);
});
