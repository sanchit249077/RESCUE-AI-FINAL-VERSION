import React, { useState } from "react";
import { base44 } from "./base44Client";
import { Card } from "./shared";
export default function Backup() {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function run(file) {
    setBusy(true);
    setMessage("");
    try {
      if (file) {
        if (file.size > 17 * 1024 * 1024) throw Error("Backup too large.");
        const result = await base44.app.restore(await file.text());
        setMessage(
          result.count + " records restored. Reload to update your charts.",
        );
      } else {
        const { archive, count } = await base44.app.backup();
        const link = document.createElement("a");
        link.download = "RescueAI-" + Date.now() + ".rescue";
        link.href = URL.createObjectURL(
          new Blob([archive], { type: "application/octet-stream" }),
        );
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 5000);
        setMessage(
          "Download requested for " +
            count +
            " test records. Keep the file private.",
        );
      }
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card className="p-5 mb-6 text-sm">
      <h2 className="font-semibold text-base">
        Encrypted test workspace backup
      </h2>
      <p className="my-2">
        Download records, drafts and attached incident images before a restart.
        Restore only into an empty workspace with the same server secret.
        Standalone images, accounts and credentials are excluded. Limit 12 MiB
        including encoded images.
      </p>
      <div className="flex flex-wrap gap-3 items-center">
        <button
          disabled={busy}
          className="rounded-lg px-3 py-2 text-white bg-slate-900"
          onClick={() => run()}
        >
          Download encrypted backup
        </button>
        <label className="text-blue-700 cursor-pointer underline">
          Restore into empty workspace
          <input
            type="file"
            accept=".rescue"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files[0];
              e.target.value = "";
              if (file) run(file);
            }}
          />
        </label>
      </div>
      <p role="status" className="mt-2">
        {busy ? "Working…" : message}
      </p>
    </Card>
  );
}
