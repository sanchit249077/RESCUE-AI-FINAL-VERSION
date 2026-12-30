import Rainfall from "./Rainfall";
import Forecast from "./Forecast";
import Observations from "./Observations";
import React, { useContext, useState } from "react";
import { CloudRain, Wind, RefreshCw, Brain } from "lucide-react";
import { Feed, stamp } from "./Feed";
import { Card, PageHeader } from "./shared";

export function WeatherPanel() {
  const { data, error } = useContext(Feed);
  const [rain, setRain] = useState("50"),
    [wind, setWind] = useState("60");
  const rows = data?.weather || [];
  const valid = Number(rain) > 0 && Number(wind) > 0;
  return (
    <Card className="p-5 mb-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold">Northeast weather watch</h2>
          <p className="text-sm text-slate-500">
            24 hourly forecasts ·{" "}
            <a
              className="underline"
              href="https://open-meteo.com/"
              target="_blank"
              rel="noreferrer"
            >
              Open-Meteo
            </a>
            {data?.feeds.some(f => f.via === "browser") && " · fetched directly by your browser"}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {[
            [rain, setRain, "Precipitation (mm)", CloudRain],
            [wind, setWind, "Peak gust (km/h)", Wind],
          ].map(([value, set, label, Icon]) => (
            <label
              key={label}
              className="text-xs text-slate-600 flex items-center gap-2"
            >
              <Icon size={16} />
              {label}
              <input
                className="border rounded-lg w-20 p-2 text-sm"
                type="number"
                min="0.1"
                step="any"
                value={value}
                onChange={(e) => set(e.target.value)}
              />
            </label>
          ))}
        </div>
      </div>
      <p className="text-xs text-slate-600 my-4">
        Edit these example thresholds to highlight forecasts for review. These
        are not official warnings or evidence of flooding or cyclone formation.
      </p>
      {!valid && <p role="alert">Use positive thresholds.</p>}
      {rows.length ? (
        <>
          <p className="text-xs text-slate-500 mb-3">
            Hourly forecast timestamps from {stamp(rows[0].start)} to{" "}
            {stamp(rows[0].end - 3600000)}
          </p>
          <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
            {rows.map((r) => {
              const flags = [
                r.precipitation >= Number(rain) && "Precipitation",
                r.gust >= Number(wind) && "Wind",
              ].filter(Boolean);
              const flagged = valid && flags.length > 0;
              return (
                <div
                  key={r.name}
                  className={
                    "p-3 border rounded-xl " +
                    (flagged ? "bg-amber-50 border-amber-300" : "bg-slate-50")
                  }
                >
                  <h3 className="text-sm font-semibold">{r.name}</h3>
                  <div className="flex items-center gap-2 text-sm my-2">
                    <CloudRain className="text-blue-600" size={16} />
                    {r.precipitation} mm{" "}
                    <Wind size={16} className="text-slate-500" />
                    {r.gust} km/h
                  </div>
                  <p className="text-xs text-slate-600">
                    {!valid
                      ? "Set thresholds"
                      : flagged
                        ? flags.join(" and ") + " threshold reached"
                        : "Below selected thresholds"}
                  </p>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <p role="status" className="text-sm">
          {error || data
            ? "Forecast unavailable. No weather assessment."
            : "Loading forecast…"}
        </p>
      )}
    </Card>
  );
}
export default function Predictions() {
  const { refresh, busy } = useContext(Feed);
  return (
    <>
      <PageHeader
        title="Disaster Prediction Module"
        subtitle="Explore forecast conditions and recent reports for a location."
        icon={Brain}
        actions={
          <button
            disabled={busy}
            className="flex items-center gap-2 text-sm"
            onClick={refresh}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        }
      />
      <Forecast />
      <Rainfall />
      <Observations />
      <WeatherPanel />
      <p className="text-sm text-slate-600">
        Earthquakes appear on the dashboard after USGS reports them. RescueAI
        does not predict earthquakes, determine evacuation needs or contact
        responders.
      </p>
    </>
  );
}
