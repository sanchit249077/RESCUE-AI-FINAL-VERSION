import React, { useContext } from "react";
import { Feed, stamp } from "./Feed";
import { Card } from "./shared";
export default function History() {
  const { history, storageError } = useContext(Feed);
  return (
    <Card className="p-5 mb-6">
      <h2 className="font-semibold">Monitoring history · worldwide</h2>
      <p className="text-sm text-slate-600 my-2">
        Last successful check each UTC day on this browser. Each row covers
        seven overlapping days. Missing feeds show a dash. Only public counts
        are stored, for up to 30 days.
      </p>
      {storageError && (
        <p>Browser storage unavailable. History is temporary.</p>
      )}
      {!history.length ? (
        <p>No saved checks yet.</p>
      ) : (
        <details>
          <summary className="text-sm font-semibold text-blue-700 cursor-pointer">
            View saved checks ({history.length})
          </summary>
          <div className="overflow-auto">
            <table className="w-full text-left text-sm mt-3">
              <thead>
                <tr>
                  <th>Check time</th>
                  <th>USGS</th>
                  <th>GDACS</th>
                </tr>
              </thead>
              <tbody>
                {history.map((r) => (
                  <tr key={r.checked} className="border-t">
                    <td className="py-2">{stamp(r.checked)}</td>
                    <td>{r.USGS ?? "—"}</td>
                    <td>{r.GDACS ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </Card>
  );
}
