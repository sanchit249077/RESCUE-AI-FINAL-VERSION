// Predict each target from earlier pairs only. Fixed feature scales avoid look-ahead.
export const localDay = (now) =>
  new Date(now + 19800000).toISOString().slice(0, 10);
export function rainfall(data, site, now = Date.now()) {
  const check = (ok) => {
    if (!ok) throw Error("Incomplete or out-of-date weather history.");
  };
  const { daily: d, daily_units: u } = data;
  check(
    Number.isFinite(data.latitude) &&
      Number.isFinite(data.longitude) &&
      Math.abs(data.latitude - site[1]) < 0.6 &&
      Math.abs(data.longitude - site[2]) < 0.6,
  );
  check(
    data.utc_offset_seconds === 19800 &&
      d?.time?.length === 93 &&
      d.time.every((date, i) => date === localDay(now - (92 - i) * 86400000)),
  );
  const fields = [
    "precipitation_sum",
    "temperature_2m_max",
    "temperature_2m_min",
    "wind_speed_10m_max",
  ];
  const days = d.time.slice(0, -1).map((_, i) =>
    fields.map((key, j) => {
      const value = d[key]?.[i];
      check(
        u?.[key] === ["mm", "°C", "°C", "km/h"][j] &&
          Number.isFinite(value) &&
          (j === 1 || j === 2 || value >= 0),
      );
      return value;
    }),
  );
  function estimate(target) {
    const last = days[target - 1];
    const nearest = days
      .slice(0, target - 1)
      .map((x, i) => ({
        dist: x.reduce(
          (s, n, k) => s + ((n - last[k]) / [10, 5, 5, 10][k]) ** 2,
          0,
        ),
        rain: days[i + 1][0],
      }))
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 7);
    return nearest.reduce((s, x) => s + x.rain, 0) / nearest.length;
  }
  let error = 0,
    baseline = 0;
  for (let t = 62; t < 92; t++) {
    error += Math.abs(estimate(t) - days[t][0]);
    baseline += Math.abs(days[t - 1][0] - days[t][0]);
  }
  return {
    date: d.time[92],
    mm: estimate(92),
    error: error / 30,
    baseline: baseline / 30,
  };
}
