import React, { useState } from "react";
import { base44 } from "./base44Client";
import { Card } from "./shared";
import { stamp } from "./Feed";
export default function Insights({ types, area, feeds, checked }) {
  const [text, setText] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function generate() {
    setBusy(true);
    setError("");
    setText(null);
    try {
      const result = await base44.integrations.Core.InvokeLLM({
        prompt:
          "Write a short monitoring brief using only these seven-day aggregated report counts. Give coverage gaps and checks a human reviewer could make. Never predict spread, casualties or response times. Differentiate earthquake occurrences and other event updates. " +
          JSON.stringify({ area, types, feeds }),
        response_json_schema: {
          type: "object",
          properties: {
            summary: { type: "string" },
            limitations: { type: "string" },
            checks: { type: "array", items: { type: "string" } },
          },
        },
      });
      setText(result);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (import.meta.env.VITE_PREVIEW === "true") {
    const active = feeds.filter(f => f.status === "ok");
    const total = types.reduce((n, t) => n + t.count, 0);
    const leaders = types.filter(t => t.count === types[0]?.count);
    return <Card className="p-5 mb-6">
      <h2 className="font-semibold">Seven-day report summary · {area}</h2>
      <p className="text-sm mt-2">{active.length
        ? total + " reports across " + types.length + " hazard types."
        : "No current event feeds available."}</p>
      {total > 0 && <p className="text-sm">Most reported · {leaders.map(t => t.type).join(", ")} ({leaders[0].count}{leaders.length > 1 ? " each" : ""})</p>}
      <p className="text-xs mt-2 text-slate-600">{active.length}/2 event feeds available
        {checked && " · " + stamp(checked)}. Counts exclude stale records and do not measure severity.</p>
    </Card>;
  }
  return (
    <Card className="p-5 mb-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-semibold">Decision support · {area}</h2>
        <button
          disabled={!types.length || busy}
          onClick={generate}
          className="bg-slate-900 rounded-lg px-4 py-2 text-sm text-white disabled:opacity-50"
        >
          {busy ? "Analysing…" : "Generate AI Insights"}
        </button>
      </div>
      <p className="text-xs mt-2 text-slate-600">
        Only aggregate counts and feed status go to OpenAI. Review this summary
        against source reports.
      </p>
      {error && <p role="alert">{error}</p>}
      {text && (
        <div className="text-sm mt-4">
          <strong>AI review · {stamp(checked)}</strong>
          <p className="my-2">{text.summary}</p>
          <p>{text.limitations}</p>
          <ul className="list-disc pl-5 mt-3">
            {text.checks.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
