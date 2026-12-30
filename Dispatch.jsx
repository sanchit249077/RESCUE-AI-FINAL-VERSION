import React, { useEffect, useState } from "react";
import { base44 } from "./base44Client";
import { departments } from "./departments";
import { Card } from "./shared";
import { stamp } from "./Feed";
import { ShieldCheck, Lock } from "lucide-react";
const button =
  "py-2 px-4 rounded-lg bg-slate-900 text-white text-sm disabled:opacity-40";
export default function Dispatch({ alerts }) {
  const [config, setConfig] = useState(null),
    [draft, setDraft] = useState(""),
    [target, setTarget] = useState(""),
    [ticket, setTicket] = useState(null),
    [note, setNote] = useState(""),
    [busy, setBusy] = useState(false),
    [sub, setSub] = useState(null);
  const reload = () => base44.dispatch.list().then(setConfig);
  useEffect(() => {
    base44.auth
      .me()
      .then((u) => u.admin && reload())
      .catch((e) => setNote(e.message));
  }, []);
  const selected = alerts.find((a) => a.id === draft);
  const destination = config?.targets.find((t) => t.id === target);
  function reset() {
    setTicket(null);
    setNote("");
  }
  async function run(fn) {
    setBusy(true);
    setNote("");
    try {
      await fn();
    } catch (e) {
      setNote(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function subscribe() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window))
      throw Error("Browser push requires a supported secure browser.");
    const registration =
      await navigator.serviceWorker.register("/notifications.js");
    await navigator.serviceWorker.ready;
    const browser =
      (await registration.pushManager.getSubscription()) ||
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: config.pushKey,
      }));
    setSub(browser.toJSON());
    setNote("Browser registered. No notification sent.");
  }
  async function approve(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const input = Object.fromEntries(new FormData(form));
    form.reset();
    await run(async () => {
      const result = await base44.dispatch.approve({
        ...input,
        nonce: ticket.nonce,
      });
      setTicket(null);
      setNote(result.status + ". Check history before taking further action.");
      await reload();
    });
  }
  return (
    <>
      <Card className="p-5 mb-6">
        <h2 className="font-semibold">Indian emergency contacts</h2>
        <p className="text-sm my-2 text-slate-600">
          For an immediate emergency in India, call 112 directly. These are
          published contact details. A saved draft or provider acknowledgement
          does not confirm a response.
        </p>
        <div className="grid xl:grid-cols-3 gap-3">
          {departments.map((d) => (
            <div key={d.id} className="p-3 border rounded-xl text-sm">
              <h3 className="font-semibold">{d.name}</h3>
              <p className="text-slate-600 mt-1">{d.description}</p>
              <p className="font-semibold my-1">{d.phone}</p>
              <p>{d.email}</p>
              <a
                href={d.source}
                target="_blank"
                rel="noreferrer"
                className="underline text-blue-700"
              >
                Official source
              </a>
            </div>
          ))}
        </div>
      </Card>
      {config && (
        <Card className="p-5 mb-6">
          <h2 className="flex items-center gap-2 font-semibold">
            <ShieldCheck size={20} />
            Admin review
          </h2>
          <p className="flex items-center gap-2 text-sm my-3 text-slate-600">
            <Lock size={16} />
            {config.targets.some((d) => d.enabled)
              ? "Every destination requires separate approval."
              : "Delivery locked. You can review drafts without sending."}
          </p>
          <div className="flex flex-wrap gap-3">
            <select
              className="min-w-0 max-w-full p-2 border rounded-lg text-sm"
              aria-label="Draft for review"
              value={draft}
              onChange={(e) => {
                reset();
                setDraft(e.target.value);
                setTarget("");
              }}
            >
              <option value="">Choose draft</option>
              {alerts
                .filter((a) => a.status === "draft")
                .map((a) => (
                  <option value={a.id} key={a.id}>
                    {a.title} · {stamp(a.created_date)}
                  </option>
                ))}
            </select>
            <select
              className="min-w-0 max-w-full p-2 border rounded-lg text-sm"
              aria-label="Exact destination"
              value={target}
              onChange={(e) => {
                reset();
                setTarget(e.target.value);
              }}
            >
              <option value="">Choose destination</option>
              {config.targets
                .filter((d) =>
                  selected?.channels.split(",").includes(d.channel),
                )
                .map((d) => (
                  <option value={d.id} key={d.id}>
                    {d.label}
                    {d.enabled ? "" : " · locked"}
                  </option>
                ))}
            </select>
            {target === "push" && destination?.enabled && !sub && (
              <button className={button} onClick={() => run(subscribe)}>
                Register this browser
              </button>
            )}
            <button
              className={button}
              disabled={!target || !selected || busy}
              onClick={() =>
                run(async () =>
                  setTicket(
                    await base44.dispatch.preview({
                      target,
                      id: draft,
                      subscription: target === "push" ? sub : null,
                    }),
                  ),
                )
              }
            >
              Preview only
            </button>
          </div>
          {ticket && (
            <div className="mt-4 bg-slate-50 p-4 rounded-lg break-words">
              <p className="text-sm font-semibold">
                {ticket.target.channel.toUpperCase()} ·{" "}
                {ticket.target.to || "Unconfigured"}
              </p>
              <p className="mt-3 font-medium">{ticket.content.subject}</p>
              <p className="whitespace-pre-wrap text-sm my-3">
                {ticket.content.text}
              </p>
              {ticket.target.enabled ? (
                <form onSubmit={approve} className="flex gap-3 flex-wrap">
                  <p className="w-full text-xs">
                    Review the full message and destination. Type APPROVE SEND
                    and enter your administrator password. Approval expires in
                    five minutes. Sending may incur charges and cannot be
                    undone.
                  </p>
                  <input
                    name="confirmation"
                    aria-label="Approval phrase"
                    required
                    autoComplete="off"
                    pattern="APPROVE SEND"
                    placeholder="APPROVE SEND"
                    className="p-2 rounded border"
                  />
                  <input
                    name="password"
                    type="password"
                    aria-label="Admin password"
                    required
                    autoComplete="current-password"
                    placeholder="Admin password"
                    className="p-2 rounded border"
                  />
                  <button className={button + " bg-red-700"} disabled={busy}>
                    Approve and send once
                  </button>
                </form>
              ) : (
                <strong className="text-sm text-amber-800">
                  Locked · Nothing sent
                </strong>
              )}
              <button className="mt-3 underline text-sm" onClick={reset}>
                Cancel review
              </button>
            </div>
          )}
          {config.history.length > 0 && (
            <div className="mt-4 text-sm">
              <h3 className="font-semibold">Attempt history</h3>
              {config.history.map((h) => (
                <p className="py-1" key={h.id + h.destination}>
                  {stamp(h.at)} ·{" "}
                  {alerts.find((a) => a.id === h.id)?.title || h.id} ·{" "}
                  {h.destination} · {h.status}
                </p>
              ))}
            </div>
          )}
        </Card>
      )}
      {note && (
        <p role="status" className="p-3 mb-3 bg-amber-50">
          {note}
        </p>
      )}
    </>
  );
}
export function Notices() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    let live = true;
    const update = () =>
      base44.dispatch
        .notices()
        .then((rows) => {
          if (live) setItems(rows);
        })
        .catch(() => {});
    update();
    const timer = setInterval(update, 60000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, []);
  return items.length ? (
    <section className="border-l-4 border-red-500 mb-5 p-3 bg-red-50">
      {items.map((row) => (
        <details key={row.id}>
          <summary className="cursor-pointer font-semibold">
            {row.content.subject} · {stamp(row.at)}
          </summary>
          <p className="whitespace-pre-wrap">{row.content.text}</p>
        </details>
      ))}
    </section>
  ) : null;
}
