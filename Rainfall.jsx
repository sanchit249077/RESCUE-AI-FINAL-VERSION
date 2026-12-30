import React, { useState } from "react";
import { sites } from "./hazardFeeds";
import { rainfall } from "./analog";
import { Card } from "./shared";
export default function Rainfall() {
  const [city, select] = useState(0),
    [result, set] = useState(),
    [busy, loading] = useState(false);
  async function run() {
    loading(true);
    set(null);
    try {
      const site = sites[city];
      const args = new URLSearchParams({
        latitude: site[1],
        longitude: site[2],
        past_days: 92,
        forecast_days: 1,
        daily:
          "precipitation_sum,temperature_2m_max,temperature_2m_min,wind_speed_10m_max",
        timezone: "Asia/Kolkata",
      });
      const response = await fetch(
        "https://api.open-meteo.com/v1/forecast?" + args,
        {
          credentials: "omit",
          referrerPolicy: "no-referrer",
          signal: AbortSignal.timeout(18000),
        },
      );
      if (!response.ok) throw Error();
      set(rainfall(await response.json(), site));
    } catch {
      set({ failed: true });
    } finally {
      loading(false);
    }
  }
  return (
    <Card className="p-5 mb-6 text-sm">
      <h2 className="font-semibold text-base">Experimental rainfall model</h2>
      <p className="text-slate-600 my-2">
        Uses 92 completed days of Open-Meteo model data. It finds seven days
        like yesterday by rain, temperature and wind, then averages the
        following days’ rainfall. This is not a flood warning.
      </p>
      <div className="flex flex-wrap gap-2">
        <select
          className="border rounded-lg p-2"
          aria-label="Rainfall city"
          value={city}
          disabled={busy}
          onChange={(e) => {
            select(+e.target.value);
            set(null);
          }}
        >
          {sites.map(([name], i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
        <button
          disabled={busy}
          className="bg-slate-900 text-white rounded-lg px-4 py-2"
          onClick={run}
        >
          {busy ? "Checking history…" : "Estimate rainfall"}
        </button>
      </div>
      <div role="status" className="mt-3">
        {result?.failed
          ? "History unavailable. No estimate generated."
          : result && (
              <>
                <strong>
                  {result.date} IST · {result.mm.toFixed(1)} mm estimated
                </strong>
                <p>
                  Mean absolute error over the previous 30 days ·{" "}
                  {result.error.toFixed(2)} mm versus{" "}
                  {result.baseline.toFixed(2)} mm for repeating yesterday’s
                  value.
                </p>
                {result.error >= result.baseline && (
                  <p className="text-amber-800">
                    The model did not improve on the simple comparison.
                  </p>
                )}
                <p className="text-xs mt-1">
                  Tested on prior model values, not independent rain gauges.
                  Never use for emergency decisions.
                </p>
              </>
            )}
      </div>
    </Card>
  );
}
