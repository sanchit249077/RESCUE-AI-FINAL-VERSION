import Observations, { SnapshotButton } from "./Observations";
import React, { useContext, useState } from "react";
import {
  ExternalLink,
  RefreshCw,
  LayoutDashboard,
  Radio,
  CloudRain,
  Activity,
  Globe2,
} from "lucide-react";
import { Feed, FeedStatus, stamp, inRegion } from "./Feed";
import { PageHeader, StatCard, Card, StatusBadge } from "./shared";
import ReportMap from "./ReportMap";
import { WeatherPanel } from "./Predictions";

export default function Monitor() {
  const { data, refresh, busy, error, notice, toggle } = useContext(Feed);
  const [area, setArea] = useState("Northeast"),
    [kind, setKind] = useState("All types"),
    [focus, setFocus] = useState(null);
  const feeds = data?.feeds || [],
    events = data?.events || [],
    weather = data?.weather || [];
  const available =
    kind === "All types"
      ? feeds.slice(0, 2).some((f) => f.status === "ok")
      : feeds[kind === "Earthquake" ? 0 : 1]?.status === "ok";
  const region = (e) =>
    area === "World" ||
    (area === "Northeast"
      ? inRegion(e)
      : e.latitude >= 6 &&
        e.latitude <= 38 &&
        e.longitude >= 67 &&
        e.longitude <= 98);
  const filtered = React.useMemo(
    () =>
      events.filter(
        (e) => region(e) && (kind === "All types" || kind === e.type),
      ),
    [data, kind, area],
  );
  const fresh = filtered.filter((e) => !e.stale);
  const types = [
    ...new Set([
      "All types",
      "Earthquake",
      "Flood",
      "Wildfire",
      "Tropical cyclone",
      "Volcano",
      "Drought",
      "Landslide",
      "Tsunami",
      ...events.map((e) => e.type),
    ]),
  ];
  const missing = error || data ? "—" : "…";
  return (
    <>
      <PageHeader
        title="Real-Time Monitoring Dashboard"
        subtitle="Reported events from the past seven days and regional weather forecasts"
        icon={LayoutDashboard}
        actions={
          <div className="flex gap-2 flex-wrap text-sm">
            {[
              [
                area,
                setArea,
                ["Northeast", "India region", "World"],
                "Map region",
              ],
              [kind, setKind, types, "Event type"],
            ].map(([val, set, options, label]) => (
              <select
                className="rounded-lg border bg-white p-2"
                key={label}
                aria-label={label}
                value={val}
                onChange={(e) => {
                  set(e.target.value);
                  setFocus(null);
                }}
              >
                {options.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            ))}
            <button
              disabled={busy}
              aria-label="Refresh feeds"
              onClick={refresh}
              className="rounded-lg bg-slate-900 text-white p-2"
            >
              <RefreshCw size={17} className={busy ? "animate-spin" : ""} />
            </button>
          </div>
        }
      />
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Event reports"
          value={available ? fresh.length : missing}
          trend="Selected area and type"
          icon={Radio}
          accent="red"
        />
        <StatCard
          label="Earthquakes"
          value={
            feeds[0]?.status === "ok"
              ? fresh.filter((e) => e.source === "USGS").length
              : missing
          }
          trend="USGS · M2.5+"
          icon={Activity}
          accent="amber"
        />
        <StatCard
          label="Other hazards"
          value={
            feeds[1]?.status === "ok"
              ? fresh.filter((e) => e.source === "GDACS").length
              : missing
          }
          trend="GDACS updates"
          icon={Globe2}
          accent="violet"
        />
        <StatCard
          label="Forecast sites"
          value={weather.length || missing}
          trend="Northeast India · 24 hours"
          icon={CloudRain}
          accent="blue"
        />
      </div>
      {data && feeds.some((f) => f.status !== "ok") && (
        <p role="alert" className="text-sm text-amber-900 bg-amber-50 p-3 mb-4">
          Incomplete coverage. Cached reports are excluded from counts. Check
          source status below.
        </p>
      )}
      <div className="grid xl:grid-cols-3 gap-6 mb-4">
        <Card className="p-4 xl:col-span-2">
          <div className="flex justify-between items-center mb-3 gap-2">
            <h2 className="font-semibold">Disaster map</h2>
            <FeedStatus />
          </div>
          <ReportMap
            reports={filtered}
            stations={weather}
            area={area}
            focus={focus}
            height="clamp(340px,52vh,480px)"
          />
        </Card>
        <Card className="p-4">
          <h2 className="font-semibold mb-3">Latest reports</h2>
          <div className="overflow-y-auto space-y-3 pr-1 max-h-[clamp(340px,52vh,480px)]">
            {!filtered.length && (
              <p role="status" className="text-sm text-slate-600 py-5">
                {!data && !error
                  ? "Checking sources…"
                  : available
                    ? "No matching reports in the available feeds. Try World or All types."
                    : "Reports unavailable. Check official sources."}
              </p>
            )}
            {filtered.map((e) => (
              <article
                key={e.id}
                className={
                  "border rounded-xl p-3 " +
                  (focus?.id === e.id ? "border-blue-500 bg-blue-50" : "")
                }
              >
                <button
                  className="w-full text-left"
                  onClick={() => {
                    setFocus({ ...e });
                    document
                      .getElementById("report-map")
                      ?.scrollIntoView({ block: "nearest" });
                  }}
                >
                  <span className="flex gap-2 items-start justify-between">
                    <strong className="text-sm">{e.name}</strong>
                    <StatusBadge value={e.stale ? "Cached" : e.status} />
                  </span>
                  <span className="block text-xs text-slate-600 mt-1">
                    {e.location_name}
                  </span>
                </button>
                <div className="flex flex-wrap justify-between mt-2 gap-1 text-xs text-slate-500">
                  <span>
                    {e.source === "GDACS" ? "Updated " : ""}
                    {stamp(e.time)}
                  </span>
                  <a
                    className="inline-flex items-center gap-1 font-semibold text-blue-700"
                    target="_blank"
                    rel="noreferrer"
                    href={e.url}
                  >
                    {e.source}
                    <ExternalLink size={12} />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </Card>
      </div>
      <div
        className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600 mb-2"
        aria-live="polite"
      >
        <SnapshotButton />
        <button className="font-semibold text-blue-700 underline" onClick={toggle} aria-pressed={notice==="on"}>Device notifications · {notice}</button>
        <span>New Northeast reports only while the app is open. No messages to departments.</span>
        {feeds.map((f) => (
          <span key={f.name}>
            <b>{f.name}</b> · {f.status === "ok" ? "fetched" : f.status}{" "}
            {f.at && stamp(f.at)}{f.via === "browser" && " · direct browser fetch"}
          </span>
        ))}
      </div>
      <p className="mb-6 text-xs text-slate-600 leading-5">
        Checks every five minutes while open. Regions include nearby countries.
        Markers show reported points, not affected boundaries. Missing reports
        do not mean an area is safe. Follow official local warnings. No
        dispatch.
      </p>
      <Observations />
      <WeatherPanel />
      <p className="text-xs text-slate-500 mb-6">
        Sources ·{" "}
        <a
          className="underline"
          href="https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php"
        >
          USGS Earthquake Hazards Program
        </a>{" "}
        ·{" "}
        <a className="underline" href="https://www.gdacs.org/">
          Global Disaster Awareness and Coordination System (GDACS)
        </a>
      </p>
    </>
  );
}
