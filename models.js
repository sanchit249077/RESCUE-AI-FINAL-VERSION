function check(
  ok,
  message = "Provider data unavailable or incomplete.",
  status = 502,
) {
  if (!ok) throw Object.assign(new Error(message), { status, data: {} });
}
const valid = (x, max) => Number.isFinite(x) && Math.abs(x) <= max;
function coords(p) {
  check(
    valid(p?.latitude, 90) && valid(p?.longitude, 180),
    "Enter valid coordinates.",
    400,
  );
  return [p.longitude, p.latitude];
}
async function read(url, fetcher) {
  try {
    const r = await fetcher(url, {
      signal: AbortSignal.timeout(18000),
      redirect: "error",
    });
    if (!r.ok) throw Error();
    return await r.json();
  } catch {
    check(false, "Provider unavailable. Retry later.", 503);
  }
}
export async function routes(
  { from, to },
  fetcher = fetch,
  base = process.env.ROUTER_URL || "https://router.project-osrm.org",
) {
  const points = coords(from).join(",") + ";" + coords(to).join(",");
  const json = await read(
    base.replace(/\/$/, "") +
      "/route/v1/driving/" +
      points +
      "?overview=full&geometries=geojson&steps=true&alternatives=true",
    fetcher,
  );
  check(
    json.code === "Ok" && Array.isArray(json.routes) && json.routes.length,
    "No road route available.",
  );
  check(
    json.waypoints?.length === 2 &&
      json.waypoints.every(
        (w) => Number.isFinite(w.distance) && w.distance <= 1000,
      ),
    "No routable road within 1 km of both points.",
  );
  const options = json.routes.filter(
    (r) =>
      Number.isFinite(r.distance) &&
      r.distance >= 0 &&
      Number.isFinite(r.duration) &&
      r.duration >= 0 &&
      Array.isArray(r.geometry?.coordinates) &&
      r.geometry.coordinates.length > 1 &&
      r.geometry.coordinates.every(([x, y]) => valid(x, 180) && valid(y, 90)),
  );
  check(options.length);
  return {
    snap: json.waypoints.map((w) => Math.round(w.distance)),
    options: options
      .sort((a, b) => a.duration - b.duration)
      .slice(0, 3)
      .map((r) => ({
        km: Number((r.distance / 1000).toFixed(2)),
        minutes: Math.ceil(r.duration / 60),
        line: r.geometry.coordinates.map(([x, y]) => [y, x]),
        roads: [
          ...new Set(
            (r.legs || []).flatMap((l) =>
              (l.steps || []).map((s) => s.name).filter(Boolean),
            ),
          ),
        ],
      })),
  };
}
export async function outlook(point, fetcher = fetch, now = Date.now()) {
  const [lon, lat] = coords(point);
  const query = "?latitude=" + lat + "&longitude=" + lon;
  const fields = [
    "precipitation",
    "wind_gusts_10m",
    "soil_moisture_0_to_1cm",
    "temperature_2m",
    "relative_humidity_2m",
  ];
  const [model, river] = await Promise.all([
    read(
      "https://api.open-meteo.com/v1/forecast" +
        query +
        "&hourly=" +
        fields.join(",") +
        "&forecast_hours=48&timeformat=unixtime",
      fetcher,
    ),
    read(
      "https://flood-api.open-meteo.com/v1/flood" +
        query +
        "&daily=river_discharge&forecast_days=7",
      fetcher,
    ).catch(() => null),
  ]);
  check(Number.isFinite(model?.latitude) && Number.isFinite(model?.longitude) &&
    Math.abs(model.latitude - lat) <= 0.6 && Math.abs(model.longitude - lon) <= 0.6 &&
    model.hourly_units?.time === "unixtime");
  const h = model?.hourly;
  check(
    h?.time?.length === 48 &&
      Math.abs(now - h.time[0] * 1000) < 5400000 &&
      h.time.every((t, i) => t === h.time[0] + i * 3600),
  );
  check(
    fields.every(
      (key, i) =>
        model.hourly_units?.[key] === ["mm", "km/h", "m³/m³", "°C", "%"][i],
    ),
  );
  const periods = [0, 24].map((start) => {
    const [rain, gust, soil, temp, humidity] = fields.map((k) =>
      h[k]?.slice(start, start + 24),
    );
    function value(xs, calc, min = 0, max = Infinity) {
      return xs?.length === 24 &&
        xs.every((x) => Number.isFinite(x) && x >= min && x <= max)
        ? Number(calc(...xs).toFixed(2))
        : null;
    }
    return {
      start: h.time[start] * 1000,
      end: h.time[start + 23] * 1000,
      mm: value(rain, (...xs) => xs.reduce((a, b) => a + b, 0)),
      gust: value(gust, Math.max),
      soil: value(soil, Math.max, 0, 1),
      temperature: value(temp, Math.max, -100, 80),
      humidity: value(humidity, Math.min, 0, 100),
    };
  });
  const flow = river?.daily;
  const discharge =
    Number.isFinite(river?.latitude) && Number.isFinite(river?.longitude) &&
    Math.abs(river.latitude - lat) <= 0.6 && Math.abs(river.longitude - lon) <= 0.6 &&
    river?.daily_units?.river_discharge === "m³/s" &&
    flow?.time?.length === 7 &&
    flow.time[0] === new Date(now).toISOString().slice(0, 10) &&
    flow.river_discharge?.length === 7 &&
    flow.river_discharge.every((v) => Number.isFinite(v) && v >= 0)
      ? flow.time.map((date, i) => ({ date, value: flow.river_discharge[i] }))
      : [];
  return { periods, discharge };
}
