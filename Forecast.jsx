import React, { useState, useContext } from "react";
import { Feed, stamp } from "./Feed";
import { outlook } from "./models";
import { base44 } from "./base44Client";
import { Card } from "./shared";
const hazards = {
  Flood: [
    "Compare forecast precipitation with modelled discharge. No local river warning stage is available.",
    ["mm", "soil"],
  ],
  Landslide: [
    "Rain and surface soil moisture are context only. Slope and ground stability are unknown.",
    ["mm", "soil"],
  ],
  Earthquake: [
    "Only recorded seismic events are shown. Earthquakes cannot be predicted from weather.",
    [],
  ],
  Cyclone: [
    "Compare gusts and rain with official cyclone bulletins. This model does not identify storm tracks.",
    ["gust", "mm"],
  ],
  Wildfire: [
    "Review heat, humidity, wind and precipitation. These readings cannot establish ignition or fire spread.",
    ["temperature", "humidity", "gust", "mm"],
  ],
};
const labels = {
  mm: ["Total precipitation", "mm"],
  soil: ["Peak surface soil moisture", "m³/m³"],
  temperature: ["Peak temperature", "°C"],
  gust: ["Peak wind gust", "km/h"],
  humidity: ["Minimum humidity", "%"],
};
const types = {
  Flood: "Flood",
  Landslide: "Landslide",
  Earthquake: "Earthquake",
  Cyclone: "Tropical cyclone",
  Wildfire: "Wildfire",
};
export function km(a, b) {
  const rad = Math.PI / 180;
  const d =
    Math.sin(((a.latitude - b.latitude) * rad) / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(((a.longitude - b.longitude) * rad) / 2) ** 2;
  return Math.round(12742 * Math.asin(Math.sqrt(Math.min(1, d))));
}
export default function Forecast() {
  const { data } = useContext(Feed);
  const [kind, setKind] = useState("Flood"),
    [result, setResult] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function run(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    const point = {
      latitude: Number(fields.latitude),
      longitude: Number(fields.longitude),
    };
    setBusy(true);
    setError("");
    setResult(null);
    try {
      let model = null;
      if (kind !== "Earthquake") {
        try {
          model = await base44.models.forecast(point);
        } catch (err) {
          if (![502, 503, 504].includes(err.status)) throw err;
          model = await outlook(point, (url, options) => fetch(url, {
            ...options, credentials: "omit", referrerPolicy: "no-referrer",
          }));
          model.direct = true;
        }
      }
      setResult({ point, location: fields.location, model });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  const reports = result
    ? (data?.events || []).filter(
        (e) => e.type === types[kind] && !e.stale && km(e, result.point) <= 250,
      )
    : [];
  const available =
    data?.feeds.find(
      (f) => f.name === (kind === "Earthquake" ? "USGS" : "GDACS"),
    )?.status === "ok";
  return (
    <div className="grid xl:grid-cols-2 gap-5 mb-6">
      <Card className="p-5">
        <h2 className="font-semibold">Environmental Input Parameters</h2>
        <form
          onSubmit={run}
          onChange={() => setResult(null)}
          className="mt-4 grid gap-4 text-sm"
        >
          <fieldset disabled={busy} className="flex flex-wrap gap-2">
            {Object.keys(hazards).map((k) => (
              <button
                type="button"
                key={k}
                onClick={() => {
                  setKind(k);
                  setResult(null);
                  setError("");
                }}
                aria-pressed={kind === k}
                className={
                  "rounded-lg px-3 py-2 " +
                  (k === kind ? "bg-red-600 text-white" : "bg-slate-100")
                }
              >
                {k}
              </button>
            ))}
          </fieldset>
          <label>
            Location name
            <input
              className="block w-full p-2 border rounded-lg"
              name="location"
              required
              defaultValue="Guwahati"
              disabled={busy}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            {[
              ["latitude", 26.14, 90],
              ["longitude", 91.74, 180],
            ].map(([key, value, max]) => (
              <label className="capitalize" key={key}>
                {key}
                <input
                  className="block w-full p-2 border rounded-lg"
                  disabled={busy}
                  name={key}
                  type="number"
                  step="any"
                  min={-max}
                  max={max}
                  defaultValue={value}
                  required
                />
              </label>
            ))}
          </div>
          <p className="text-xs text-slate-600">
            Coordinates determine the location. Weather requests share only
            these coordinates with Open-Meteo. Your browser may fetch forecasts directly if the server cannot. Earthquake checks use the
            existing USGS feed.
          </p>
          <button
            disabled={busy}
            className="rounded-lg p-3 bg-slate-900 text-white"
          >
            {busy
              ? "Checking sources…"
              : kind === "Earthquake"
                ? "Check seismic reports"
                : "Generate outlook"}
          </button>
        </form>
      </Card>
      <Card className="p-5 text-sm">
        <h2 className="font-semibold text-base">
          {kind} · {result?.location || "Regional outlook"}
        </h2>
        <p className="text-slate-600 my-3">{hazards[kind][0]}</p>
        {error && <p role="alert">{error}</p>}
        {result && (
          <>
            {result.model?.direct && <p>Forecast retrieved directly from Open-Meteo.</p>}
            {result.model?.periods.map((period) => (
              <div key={period.start} className="mb-3 border rounded-lg p-3">
                <p className="text-xs mb-1 text-slate-500">
                  {stamp(period.start)} – {stamp(period.end)}
                </p>
                {hazards[kind][1].map((key) => (
                  <div key={key} className="flex justify-between gap-2">
                    <span>{labels[key][0]}</span>
                    <b>
                      {period[key] === null
                        ? "Unavailable"
                        : period[key] + " " + labels[key][1]}
                    </b>
                  </div>
                ))}
              </div>
            ))}
            {kind === "Flood" && (
              <div className="mb-4">
                <strong>GloFAS model · river discharge</strong>
                <p className="text-xs text-slate-600">
                  The nearest grid cell may represent a different river.
                </p>
                {result.model.discharge.length
                  ? result.model.discharge.map((d) => (
                      <div key={d.date} className="flex justify-between">
                        <span>{d.date}</span>
                        <span>{d.value} m³/s</span>
                      </div>
                    ))
                  : "Unavailable"}
              </div>
            )}
            <h3 className="font-semibold">Recent reports within 250 km</h3>
            {!available
              ? "Feed unavailable"
              : reports.length === 0
                ? "No matching reports in the current feed."
                : reports.slice(0, 8).map((r) => (
                    <a
                      key={r.id}
                      rel="noreferrer"
                      target="_blank"
                      href={r.url}
                      className="block text-blue-700 underline"
                    >
                      {r.name} · {km(r, result.point)} km · {stamp(r.time)}
                    </a>
                  ))}
          </>
        )}
      </Card>
    </div>
  );
}
