import React, { useState } from "react";
import { base44 } from "./base44Client";
export default function DisasterForm({ refresh }) {
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const row = Object.fromEntries(new FormData(form));
    for (const field of [
      "latitude",
      "longitude",
      "affected_population",
      "risk_score",
    ])
      row[field] = Number(row[field]);
    setBusy(true);
    try {
      await base44.entities.Disaster.create(row);
      form.reset();
      form.parentElement.open = false;
      await refresh();
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="rounded-xl border mb-5 p-4 bg-white">
      <summary className="cursor-pointer font-semibold text-sm">
        Track a disaster
      </summary>
      <form
        onSubmit={submit}
        className="grid sm:grid-cols-3 gap-4 text-sm mt-4"
      >
        {Object.entries({
          name: "Event name",
          type: "Disaster type",
          location_name: "Location",
          latitude: "Latitude",
          longitude: "Longitude",
          affected_population: "People affected",
          risk_score: "Risk score (0–100)",
        }).map(([name, label], i) => (
          <label key={name}>
            {label}
            <input
              name={name}
              className="mt-1 block border rounded-lg p-2 w-full"
              required
              type={i < 3 ? "text" : "number"}
              step={i === 3 || i === 4 ? "any" : 1}
              min={[, , , -90, -180, 0, 0][i]}
              max={[, , , 90, 180, 1e10, 100][i]}
            />
          </label>
        ))}
        {Object.entries({
          status: ["active", "monitoring"],
          severity: ["low", "moderate", "high", "critical"],
        }).map(([name, options]) => (
          <label className="capitalize" key={name}>
            {name}
            <select
              className="mt-1 block border rounded-lg p-2 w-full"
              name={name}
            >
              {options.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        ))}
        <button
          disabled={busy}
          className="rounded-lg text-white bg-slate-900 p-2"
        >
          Save disaster
        </button>
      </form>
    </details>
  );
}
