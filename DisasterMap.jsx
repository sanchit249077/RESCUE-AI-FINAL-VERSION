import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
const empty = [];
export default function DisasterMap({
  paths = empty,
  disasters = empty,
  incidents = empty,
  victims = empty,
  resources = empty,
  height,
  showLegend = true,
}) {
  const ref = useRef();
  const groups = [
    ["Disasters", disasters, "#dc2626"],
    ["Incidents", incidents, "#7c3aed"],
    ["Victims", victims, "#b45309"],
    ["Resources", resources, "#0369a1"],
  ];
  useEffect(() => {
    const map = L.map(ref.current, {
      scrollWheelZoom: false,
      zoomAnimation: false,
      fadeAnimation: false,
    });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    const points = [];
    for (const [label, rows, color] of groups)
      for (const row of rows) {
        const point = [row.latitude, row.longitude];
        if (!point.every(Number.isFinite)) continue;
        points.push(point);
        const popup = document.createElement("div");
        popup.textContent = [
          label,
          row.name || row.title,
          row.location_name,
          row.status,
        ]
          .filter(Boolean)
          .join(" · ");
        L.circleMarker(point, {
          radius: 8,
          color: "white",
          weight: 2,
          fillColor: color,
          fillOpacity: 0.95,
        })
          .addTo(map)
          .bindPopup(popup);
      }
    paths
      .slice()
      .reverse()
      .forEach((route, i) =>
        L.polyline(route.line, {
          color: i === paths.length - 1 ? "#2563eb" : "#64748b",
          weight: 5,
        }).addTo(map),
      );
    if (paths.length)
      map.fitBounds(paths[0].line, { padding: [24, 24], maxZoom: 14 });
    else if (points.length)
      map.fitBounds(points, { padding: [26, 26], maxZoom: 13, animate: false });
    else map.setView([23, 79], 4);
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
      map.remove();
    };
  }, [disasters, incidents, victims, resources, paths]);
  return (
    <>
      <div
        aria-label="Response map"
        ref={ref}
        style={{ height }}
        className="rounded-xl isolate"
      />
      {showLegend && (
        <div className="flex flex-wrap gap-4 mt-3 text-xs">
          {groups.map(([name, rows, color]) => (
            <span key={name} style={{ color }}>
              ● {name} ({rows.length})
            </span>
          ))}
        </div>
      )}
    </>
  );
}
