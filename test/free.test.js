import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { archives } from "../backup.js";
import { rainfall, localDay } from "../analog.js";
import { addSnapshot } from "../history.js";
test("backup retains attached images and rejects unrelated keys", async (t) => {
  const dir = await mkdtemp(tmpdir() + "/rescue-bak-");
  t.after(() => rm(dir, { recursive: true, force: true }));
  const a = archives("test-only".repeat(6), dir);
  const records = {
    IncidentReport: [{ image_url: "/uploads/a.jpg", description: "example" }],
  };
  await writeFile(dir + "/a.jpg", "sample");
  const encoded = await a.save(records);
  await rm(dir + "/a.jpg");
  const decoded = a.read(encoded);
  assert.deepEqual(decoded.records, records);
  await a.restoreImages(decoded);
  assert.equal(await readFile(dir + "/a.jpg", "utf8"), "sample");
  assert.throws(() => archives("unrelated".repeat(6), dir).read(encoded));
  await assert.rejects(
    a.save({ IncidentReport: [{ image_url: "/uploads/../test" }] }),
  );
});
test("rolling history separates missing feeds from zero and omits stale rows", () => {
  const s = {
    checked: Date.now(),
    events: [{ source: "USGS", stale: true }],
    feeds: [{ name: "USGS", status: "ok" }],
  };
  const saved = addSnapshot([], s);
  assert.deepEqual(saved, [{ checked: s.checked, USGS: 0, GDACS: null }]);
  assert.equal(addSnapshot(saved, s).length, 1);
  assert.deepEqual(addSnapshot(saved, { ...s, feeds: [] }), saved);
});
test("rain model ignores current day, refuses incomplete history and records baseline", () => {
  const now = Date.now(),
    data = {
      latitude: 26,
      longitude: 91,
      utc_offset_seconds: 19800,
      daily_units: {
        temperature_2m_min: "°C",
        temperature_2m_max: "°C",
        precipitation_sum: "mm",
        wind_speed_10m_max: "km/h",
      },
      daily: {
        time: Array.from({ length: 93 }, (_, i) =>
          localDay(now + (i - 92) * 86400000),
        ),
      },
    };
  for (const key in data.daily_units) data.daily[key] = Array(93).fill(3);
  data.daily.precipitation_sum[92] = 500;
  const run = () => rainfall(data, ["test", 26, 91], now);
  assert.deepEqual(run(), {
    date: localDay(now),
    mm: 3,
    error: 0,
    baseline: 0,
  });
  data.daily.precipitation_sum[3] = null;
  assert.throws(run);
});
