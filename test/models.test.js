import test from "node:test";
import assert from "node:assert/strict";
import { routes, outlook } from "../models.js";
const from = { latitude: 26.14, longitude: 91.74 },
  to = { latitude: 26.15, longitude: 91.78 };
const sample = (payload) => async () => ({
  ok: true,
  json: async () => payload,
});
const base = {
  distance: 1000,
  legs: [],
  geometry: {
    coordinates: [
      [91.74, 26.14],
      [91.78, 26.15],
    ],
  },
};
const data = {
  code: "Ok",
  waypoints: [{ distance: 9 }, { distance: 12 }],
  routes: [
    { ...base, duration: 240 },
    { ...base, duration: 100 },
  ],
};
test("road optimization returns fastest option and validates coordinates and road snap distance", async () => {
  const result = await routes({ from, to }, sample(data));
  assert.equal(result.options[0].minutes, 2);
  assert.deepEqual(result.options[0].line[0], [26.14, 91.74]);
  await assert.rejects(routes({ from: {}, to }, sample(data)));
  await assert.rejects(
    routes(
      { from, to },
      sample({ ...data, waypoints: [{ distance: 2000 }, { distance: 1 }] }),
    ),
  );
  await assert.rejects(routes({ from, to }, sample({ code: "NoRoute" })));
});
test("weather outlook uses forecast values and keeps missing discharge and humidity unavailable", async () => {
  const now = Date.now();
  const hourly = {
    time: Array.from({ length: 48 }, (_, i) => now / 1000 + i * 3600),
    precipitation: Array(48).fill(2),
    temperature_2m: Array(48).fill(25),
  };
  const result = await outlook(
    from,
    sample({
      ...from,
      hourly,
      hourly_units: {
        time: "unixtime",
        precipitation: "mm",
        wind_gusts_10m: "km/h",
        temperature_2m: "°C",
        relative_humidity_2m: "%",
        soil_moisture_0_to_1cm: "m³/m³",
      },
    }),
    now,
  );
  assert.equal(result.periods[1].mm, 48);
  assert.equal(result.periods[0].humidity, null);
  assert.deepEqual(result.discharge, []);
  await assert.rejects(outlook(from, sample({}), now));
});

test("rejects another location's forecast", async () => {
  const now = Date.now();
  const model = {
    latitude: 55, longitude: 10,
    hourly_units: { time: "unixtime", precipitation: "mm", wind_gusts_10m: "km/h",
      soil_moisture_0_to_1cm: "m³/m³", temperature_2m: "°C", relative_humidity_2m: "%" },
    hourly: { time: Array.from({length:48}, (_,i) => now / 1000 + i*3600) },
  };
  await assert.rejects(outlook(from, sample(model), now));
});
