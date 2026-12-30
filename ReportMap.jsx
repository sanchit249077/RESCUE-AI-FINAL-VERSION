import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
const bounds = {
  Northeast: [
    [21, 87],
    [30, 98],
  ],
  "India region": [
    [6, 67],
    [38, 98],
  ],
  World: [
    [-62, -178],
    [73, 178],
  ],
};
export default function ReportMap({ reports, stations, area, focus, height }) {
  const container = useRef(null),
    map = useRef(),
    markers = useRef(new Map());
  const [satellite, setSatellite] = useState(false);
  const day = (offset) =>
    new Date(Date.now() - offset * 86400000).toISOString().slice(0, 10);
  const [date, setDate] = useState(() => day(1));
  const [tileError, setTileError] = useState(false);
  useEffect(() => {
    const view = (map.current = L.map(container.current, {
      scrollWheelZoom: false,
      zoomAnimation: false,
      fadeAnimation: false,
      preferCanvas: true,
    }));
    const observer = new ResizeObserver(() => view.invalidateSize());
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      view.remove();
    };
  }, []);
  useEffect(() => {
    const view = map.current;
    setTileError(false);
    const tiles = satellite
      ? L.tileLayer(
          "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/" +
            date +
            "/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpeg",
          {
            maxNativeZoom: 9,
            maxZoom: 18,
            attribution:
              '<a href="https://worldview.earthdata.nasa.gov/">NASA GIBS · NOAA-20 VIIRS</a> · ' +
              date +
              " UTC",
          },
        )
      : L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 18,
          attribution:
            '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        });
    tiles
      .on("tileerror", () => setTileError(true))
      .on("tileload", () => setTileError(false))
      .addTo(view);
    return () => {
      tiles.off("tileload").off("tileerror");
      view.removeLayer(tiles);
    };
  }, [satellite, date]);
  useEffect(() => {
    map.current.fitBounds(bounds[area], { animate: false, padding: [6, 6] });
  }, [area]);
  useEffect(() => {
    const layer = L.layerGroup().addTo(map.current);
    markers.current.clear();
    for (const site of stations) {
      const node = document.createElement("div");
      node.textContent =
        site.name +
        " · 24-hour forecast · " +
        site.precipitation +
        " mm precipitation · " +
        site.gust +
        " km/h peak gust";
      L.marker([site.latitude, site.longitude], {
        title: site.name,
        icon: L.divIcon({
          className: "forecast-pin",
          html: "<span></span>",
          iconSize: [20, 26],
          iconAnchor: [10, 24],
          popupAnchor: [0, -25],
        }),
      })
        .addTo(layer)
        .bindPopup(node);
    }
    for (const e of reports) {
      const node = document.createElement("div");
      node.textContent = [
        e.stale ? "Cached" : e.source,
        e.name,
        e.location_name,
        e.status,
      ].join(" · ");
      const point = L.circleMarker([e.latitude, e.longitude], {
        color: e.stale
          ? "#64748b"
          : e.source === "USGS"
            ? "#e11d48"
            : "#d97706",
        radius: 8,
        weight: 2,
        fillOpacity: 0.45,
      })
        .addTo(layer)
        .bindPopup(node);
      markers.current.set(e.id, point);
    }
    return () => {
      layer.remove();
    };
  }, [reports, stations]);
  useEffect(() => {
    const point = markers.current.get(focus?.id);
    if (point) {
      map.current.setView(point.getLatLng(), 7, { animate: false });
      point.openPopup();
    }
  }, [focus]);
  return (
    <>
      <div className="flex flex-wrap gap-3 items-center mb-3 text-xs">
        <button
          type="button"
          aria-pressed={satellite}
          className="rounded-lg bg-slate-900 text-white px-3 py-2"
          onClick={() => setSatellite((v) => !v)}
        >
          {satellite ? "Show street map" : "NASA satellite"}
        </button>
        {satellite && (
          <>
            <input
              aria-label="Satellite date UTC"
              type="date"
              min="2020-01-01"
              max={day(0)}
              value={date}
              onChange={(e) => {
                if (e.target.value && e.target.validity.valid)
                  setDate(e.target.value);
              }}
            />
            <span>
              NOAA-20 · UTC. Clouds or missing passes may obscure the scene.
              Markers keep their own dates.
            </span>
          </>
        )}
      </div>
      <div className="relative isolate" id="report-map">
        <div
          ref={container}
          aria-label="Reported events map"
          style={{ height }}
          className="rounded-xl bg-slate-100"
        />
        <div className="absolute z-[500] bottom-7 left-3 bg-white/95 rounded-lg shadow p-3 text-xs grid gap-1">
          <button
            className="text-left text-blue-700 font-semibold"
            onClick={() =>
              map.current.fitBounds(bounds[area], { animate: false })
            }
          >
            Reset view
          </button>
          <span>
            <b className="text-rose-600">●</b> Earthquake
          </span>
          <span>
            <b className="text-amber-600">●</b> Other hazard
          </span>
          <span>
            <b className="text-blue-600">●</b> Forecast site
          </span>
          {reports.some((e) => e.stale) && <span>● Cached</span>}
        </div>
        {tileError && (
          <p className="absolute z-[500] top-2 right-2 bg-white rounded p-1 text-xs">
            Map tiles unavailable
          </p>
        )}
      </div>
    </>
  );
}
