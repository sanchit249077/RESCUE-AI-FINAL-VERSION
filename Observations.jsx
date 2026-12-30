import React, { useContext } from "react";
import { Feed, stamp } from "./Feed";
import { Card } from "./shared";

export function SnapshotButton() {
  const { data } = useContext(Feed);
  if (!data) return null;
  const save = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download =
      "RescueAI-" +
      new Date(data.checked).toISOString().replaceAll(":", "-") +
      ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  return (
    <button className="font-semibold underline text-blue-700" onClick={save}>
      Download public data (JSON)
    </button>
  );
}

export default function Observations() {
  const { data, error } = useContext(Feed);
  const reports = data?.observations || [];
  return (
    <Card className="p-5 mb-6">
      <div className="flex flex-wrap justify-between gap-2">
        <h2 className="font-semibold">Airport weather observations</h2>
        {data?.observationSource && (
          <a
            target="_blank"
            rel="noreferrer"
            href={data.observationSource}
            className="text-xs text-blue-700 underline"
          >
            NOAA Aviation Weather Center · METAR
          </a>
        )}
      </div>
      <p className="text-xs text-slate-600 mt-1 mb-4">
        Reports from the last three hours in northeast India. Each reading
        describes one airport. Open a row for its original report.
      </p>
      {!reports.length ? (
        <p role="status" className="text-sm">
          {!data && !error
            ? "Checking stations…"
            : "No recent observations available."}
        </p>
      ) : (
        <div className="divide-y">
          {reports.map((r) => (
            <details key={r.id}>
              <summary className="cursor-pointer text-sm py-3">
                <span className="inline-grid align-middle grid-cols-2 sm:grid-cols-4 gap-2 w-[90%]">
                  <strong>
                    {r.name} · {r.id}
                  </strong>
                  <span>
                    {r.temperatureC === null
                      ? "Temperature missing"
                      : r.temperatureC + " °C"}
                  </span>
                  <span>
                    {r.windKnots === null
                      ? "Wind missing"
                      : "Wind " + (r.windKnots * 1.852).toFixed(1) + " km/h"}
                  </span>
                  <span className="text-slate-600 text-xs">
                    {stamp(r.time)}
                  </span>
                </span>
              </summary>
              <p className="font-mono text-xs bg-slate-50 p-3 mb-2 break-words">
                {r.report}
              </p>
            </details>
          ))}
        </div>
      )}
    </Card>
  );
}
