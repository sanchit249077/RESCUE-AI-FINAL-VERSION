import React, { useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { Card, PageHeader } from "./shared";
import { base44 } from "./base44Client";
export default function Access() {
  const [data, setData] = useState(null),
    [email, setEmail] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    base44.access
      .list()
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);
  async function change(address, approve) {
    setBusy(true);
    setError("");
    try {
      setData(await base44.access.change(address, approve));
      if (approve) setEmail("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeader
        icon={ShieldAlert}
        title="Team access"
        subtitle="Approve an email before registration. Approved members can read and edit shared records."
      />
      <Card className="p-5 max-w-2xl">
        <form
          className="flex gap-3 flex-wrap"
          onSubmit={(e) => {
            e.preventDefault();
            change(email, true);
          }}
        >
          <input
            aria-label="Team email"
            className="rounded-lg min-w-0 border px-3 py-2 flex-1"
            required
            type="email"
            placeholder="Team email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <button
            disabled={!data || busy}
            className="bg-slate-900 text-white text-sm px-4 py-2 rounded-lg"
          >
            Approve
          </button>
        </form>
        <p className="text-xs text-slate-600 my-3">
          No invitation is sent. Revoking access blocks subsequent requests and
          preserves the member’s records.
        </p>
        {error && (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        )}
        {data && (
          <>
            <h2 className="font-semibold mt-5">
              Approved members ({data.approved.length + data.configured.length})
            </h2>
            {data.approved.map((address) => (
              <div
                key={address}
                className="flex flex-wrap items-center justify-between text-sm py-3 border-b gap-2"
              >
                <span className="break-all">{address}</span>
                <button
                  className="text-red-700"
                  disabled={busy}
                  onClick={() => change(address, false)}
                >
                  Revoke
                </button>
              </div>
            ))}
            {data.configured.map((address) => (
              <div key={address} className="text-sm break-all py-3 border-b">
                {address} · Managed by TEAM_EMAILS
              </div>
            ))}
          </>
        )}
      </Card>
    </>
  );
}
