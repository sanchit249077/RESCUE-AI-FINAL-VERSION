// Only these fixed upstream URLs receive requests. No workspace data leaves the server.
const minute = 60000,
  week = 7 * 24 * 60 * minute;
export const sites = [
  ["Guwahati", 26.14, 91.74],
  ["Shillong", 25.57, 91.88],
  ["Gangtok", 27.33, 88.61],
  ["Agartala", 23.83, 91.28],
  ["Imphal", 24.82, 93.94],
  ["Itanagar", 27.08, 93.61],
  ["Aizawl", 23.73, 92.72],
  ["Kohima", 25.67, 94.11],
];
const coordinates = (i) => sites.map((s) => s[i]).join(",");
const types = {
  FL: "Flood",
  TC: "Tropical cyclone",
  WF: "Wildfire",
  DR: "Drought",
  VO: "Volcano",
  LS: "Landslide",
  TS: "Tsunami",
};
function requireData(value) {
  if (!value) throw Error("Invalid or incomplete upstream response");
}
function timestamp(value) {
  if (typeof value !== "string") return NaN;
  return Date.parse(/Z$|[+-]\d\d:\d\d$/.test(value) ? value : value + "Z");
}
export function parseEvents(data, source, now) {
  requireData(
    data?.type === "FeatureCollection" && Array.isArray(data.features),
  );
  const quake = source === "USGS";
  if (quake) {
    const generated = data.metadata?.generated;
    requireData(
      Number.isFinite(generated) &&
        generated >= now - 60 * minute &&
        generated <= now + 5 * minute,
    );
  }
  const events = new Map();
  let valid = 0;
  for (const item of data.features) {
    const p = item?.properties;
    if (
      !p ||
      item.geometry?.type !== "Point" ||
      !Array.isArray(item.geometry.coordinates)
    )
      continue;
    const [longitude, latitude] = item.geometry.coordinates;
    if (
      !Number.isFinite(latitude) ||
      Math.abs(latitude) > 90 ||
      !Number.isFinite(longitude) ||
      Math.abs(longitude) > 180
    )
      continue;
    const time = quake ? p.time : timestamp(p.datemodified);
    const key = quake ? item.id : p.eventid;
    if (!Number.isFinite(time) || !key || !/^[-a-z0-9_]+$/i.test(key)) continue;
    valid++;
    if (time < now - week || time > now + 5 * minute) continue;
    if (
      quake &&
      (p.type !== "earthquake" ||
        p.status === "deleted" ||
        !Number.isFinite(p.mag) ||
        p.mag < 2.5)
    )
      continue;
    // GDACS earthquake records overlap the USGS catalog.
    if (!quake && !Object.hasOwn(types, p.eventtype)) continue;
    const type = quake ? "Earthquake" : types[p.eventtype];
    const id = source + "-" + type + "-" + key;
    if (events.has(id) && events.get(id).time >= time) continue;
    const location = quake ? p.place : p.country || p.name;
    const level = ["Green", "Orange", "Red"].includes(p.alertlevel)
      ? p.alertlevel
      : null;
    events.set(id, {
      id,
      source,
      type,
      latitude,
      longitude,
      time,
      name: quake ? "M " + p.mag.toFixed(1) + " earthquake" : type,
      location_name:
        typeof location === "string" && location.trim()
          ? location.slice(0, 200)
          : latitude.toFixed(2) + ", " + longitude.toFixed(2),
      status: quake
        ? p.status === "reviewed"
          ? "Reviewed"
          : "Preliminary"
        : level || "Reported",
      url: quake
        ? "https://earthquake.usgs.gov/earthquakes/eventpage/" + key
        : "https://www.gdacs.org/report.aspx?eventtype=" +
          p.eventtype +
          "&eventid=" +
          key,
    });
  }
  requireData(!data.features.length || valid);
  return [...events.values()];
}
export function parseWeather(data, now) {
  requireData(Array.isArray(data) && data.length === sites.length);
  return data.map((site, i) => {
    const [name, latitude, longitude] = sites[i];
    const h = site?.hourly,
      units = site?.hourly_units;
    requireData(
      Number.isFinite(site?.latitude) && Number.isFinite(site?.longitude) &&
        Math.abs(site?.latitude - latitude) < 0.6 &&
        Math.abs(site?.longitude - longitude) < 0.6,
    );
    requireData(
      units?.precipitation === "mm" &&
        units.wind_gusts_10m === "km/h" &&
        units.time === "unixtime",
    );
    for (const field of ["time", "precipitation", "wind_gusts_10m"]) {
      const values = h?.[field];
      requireData(
        Array.isArray(values) &&
          values.length === 24 &&
          values.every((x) => Number.isFinite(x) && x >= 0),
      );
    }
    const start = h.time[0] * 1000;
    requireData(
      start <= now + 5 * minute &&
        start > now - 90 * minute &&
        h.time.every((v, j) => v === h.time[0] + 3600 * j),
    );
    return {
      name,
      latitude,
      longitude,
      start,
      end: start + 24 * 3600000,
      precipitation: Number(
        h.precipitation.reduce((a, b) => a + b, 0).toFixed(1),
      ),
      gust: Math.max(...h.wind_gusts_10m),
    };
  });
}
const airports = {
  VEGT: "Guwahati",
  VEBI: "Shillong",
  VEAT: "Agartala",
  VEIM: "Imphal",
  VELP: "Lengpui",
  VEMR: "Dimapur",
  VEMN: "Dibrugarh",
};
const observationAge = 3 * 60 * minute;
const aviationURL =
  "https://aviationweather.gov/api/data/metar?ids=" +
  Object.keys(airports).join(",") +
  "&format=json";
export function parseObservations(json, now) {
  requireData(Array.isArray(json));
  const latest = new Map();
  for (const row of json) {
    if (
      !Object.hasOwn(airports, row?.icaoId) ||
      !Number.isFinite(row.obsTime) ||
      typeof row.rawOb !== "string" ||
      !row.rawOb.split(/\s+/).includes(row.icaoId)
    )
      continue;
    const time = row.obsTime * 1000;
    if (
      time > now + 5 * minute ||
      time < now - observationAge ||
      latest.get(row.icaoId)?.time >= time
    )
      continue;
    const temp =
      Number.isFinite(row.temp) && row.temp >= -100 && row.temp <= 70
        ? row.temp
        : null;
    const wind = Number.isFinite(row.wspd) && row.wspd >= 0 ? row.wspd : null;
    if (temp === null && wind === null) continue;
    latest.set(row.icaoId, {
      id: row.icaoId,
      name: airports[row.icaoId],
      time,
      temperatureC: temp,
      windKnots: wind,
      report: row.rawOb.slice(0, 500),
    });
  }
  requireData(latest.size);
  return [...latest.values()].sort((a, b) => b.time - a.time);
}
const sources = [
  [
    "USGS",
    "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson",
    5,
  ],
  ["GDACS", "https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH", 6],
  [
    "Open-Meteo",
    "https://api.open-meteo.com/v1/forecast?latitude=" +
      coordinates(1) +
      "&longitude=" +
      coordinates(2) +
      "&hourly=precipitation,wind_gusts_10m&forecast_hours=24&timeformat=unixtime",
    30,
  ],
  ["NOAA METAR", aviationURL, 5],
];
export function createMonitor(fetcher = fetch, clock = Date.now) {
  const cache = new Map();
  async function read([name, url, ttl]) {
    const previous = cache.get(name);
    if (previous?.pending) return previous.pending;
    if (previous?.retryAt > clock()) return previous;
    const pending = (async () => {
      const response = await fetcher(url, {
        signal: AbortSignal.timeout(18000),
        redirect: "error",
      });
      requireData(response.ok);
      const json = await response.json();
      const at = clock();
      const rows =
        name === "NOAA METAR"
          ? parseObservations(json, at)
          : name === "Open-Meteo"
            ? parseWeather(json, at)
            : parseEvents(json, name, at);
      return { name, rows, at, status: "ok", retryAt: at + ttl * minute };
    })().catch(() => {
      const usable = previous?.at && clock() - previous.at < 60 * minute;
      return {
        name,
        rows: usable ? previous.rows : [],
        at: previous?.at || null,
        status: usable ? "stale" : "unavailable",
        retryAt: clock() + minute,
      };
    });
    cache.set(name, { pending });
    const result = await pending;
    cache.set(name, result);
    return result;
  }
  return async () => {
    const feeds = await Promise.all(sources.map(read));
    const now = clock();
    return {
      checked: now,
      observations:
        feeds[3].status === "ok"
          ? feeds[3].rows.filter((o) => o.time >= now - observationAge)
          : [],
      observationSource: aviationURL,
      feeds: feeds.map(({ name, status, at }) => ({ name, status, at })),
      events: feeds
        .slice(0, 2)
        .flatMap((f) => f.rows.map((e) => ({ ...e, stale: f.status !== "ok" })))
        .filter((e) => e.time >= now - week)
        .sort((a, b) => b.time - a.time),
      weather: feeds[2].status === "ok" ? feeds[2].rows : [],
    };
  };
}

// Browser fallback for the same eight public grid points. Never send app credentials.
export async function restoreForecast(snapshot, signal, fetcher = fetch, clock = Date.now) {
  const feed = snapshot.feeds.find(f => f.name === "Open-Meteo");
  if (!feed || feed.status === "ok" || signal?.aborted) return snapshot;
  try {
    const response = await fetcher(sources[2][1], {
      credentials: "omit", referrerPolicy: "no-referrer", redirect: "error",
      signal, cache: "no-store",
    });
    requireData(response.ok);
    const json = await response.json();
    const at = clock();
    const weather = parseWeather(json, at);
    return { ...snapshot, weather, feeds: snapshot.feeds.map(f => f === feed
      ? { ...f, status: "ok", at, via: "browser", serverStatus: f.status } : f) };
  } catch {
    return snapshot;
  }
}
