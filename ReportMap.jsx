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
  const [tileError, setTileError] = useState(false);
  useEffect(() => {
    const view = (map.current = L.map(container.current, {
      scrollWheelZoom: false,
      zoomAnimation: false,
      fadeAnimation: false,
      preferCanvas: true,
    }));
    const tiles = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 18,
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      },
    );
    tiles
      .on("tileerror", () => setTileError(true))
      .on("tileload", () => setTileError(false))
      .addTo(view);
    const observer = new ResizeObserver(() => view.invalidateSize());
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      view.remove();
    };
  }, []);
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
  );
}
