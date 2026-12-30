import { addSnapshot } from "./history";
import { restoreForecast } from "./hazardFeeds";
import { base44 } from "./base44Client";
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";
import { toast } from "./use-toast";
export const Feed = createContext(null);
export const inRegion = ({ latitude, longitude }) =>
  latitude >= 21 && latitude <= 30 && longitude >= 87 && longitude <= 98;
export const stamp = (time) =>
  new Date(time).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }) + " IST";
const historyKey = "rescueai-public-counts-v1";
export function FeedProvider({ children }) {
  const [data, setData] = useState(null),
    [busy, setBusy] = useState(true),
    [error, setError] = useState(false);
  const [history, setHistory] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(historyKey) || "[]");
      return saved
        .filter(
          (r) =>
            Number.isFinite(r?.checked) &&
            r.checked > Date.now() - 30 * 86400000 &&
            [r.USGS, r.GDACS].every((v) => v === null || Number.isInteger(v)),
        )
        .slice(0, 30);
    } catch {
      return [];
    }
  });
  const saved = useRef(history),
    notify = useRef(false);
  const [storageError, setStorageError] = useState(false),
    [notice, setNotice] = useState("off");
  const toggle = async () => {
    if (notify.current) {
      notify.current = false;
      setNotice("off");
      return;
    }
    try {
      if (
        !("Notification" in window) ||
        (await Notification.requestPermission()) !== "granted"
      )
        throw Error();
      notify.current = true;
      setNotice("on");
    } catch {
      setNotice("unavailable");
    }
  };
  const seen = useRef(new Map()),
    controller = useRef();
  const refresh = useCallback(async () => {
    if (controller.current) return;
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    const timer = setTimeout(() => abort.abort(), 30000);
    try {
      const snapshot = await base44.app.monitor(abort.signal);
      const next = await restoreForecast(snapshot, abort.signal);
      let count = 0;
      for (const feed of next.feeds) {
        if (feed.status !== "ok") continue;
        const ids = new Set(
          next.events
            .filter((e) => inRegion(e) && e.source === feed.name)
            .map((e) => e.id),
        );
        const before = seen.current.get(feed.name);
        if (before) for (const id of ids) if (!before.has(id)) count++;
        seen.current.set(feed.name, ids);
      }
      if (count)
        toast({
          title: count + " new regional report" + (count === 1 ? "" : "s"),
          description: "Review the dashboard and source reports.",
        });
      if (count && notify.current) {
        try {
          new Notification("RescueAI · regional reports", {
            body: count + " new public reports. Open the dashboard to review.",
            tag: "rescue-regional",
          });
        } catch {
          notify.current = false;
          setNotice("unavailable");
        }
      }
      saved.current = addSnapshot(saved.current, next);
      setHistory(saved.current);
      try {
        localStorage.setItem(historyKey, JSON.stringify(saved.current));
        setStorageError(false);
      } catch {
        setStorageError(true);
      }
      setData(next);
      setError(false);
    } catch {
      setData(null);
      setError(true);
    } finally {
      clearTimeout(timer);
      controller.current = null;
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 300000);
    function resume() {
      if (!document.hidden) refresh();
    }
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", resume);
      controller.current?.abort();
    };
  }, [refresh]);
  const status = error
    ? "Monitor offline"
    : !data
      ? "Checking feeds"
      : data.feeds.every((f) => f.status === "ok")
        ? "Feeds connected"
        : data.feeds.some((f) => f.status === "ok")
          ? "Partial coverage"
          : "Feeds unavailable";
  return (
    <Feed.Provider
      value={{
        data,
        busy,
        refresh,
        status,
        error,
        history,
        storageError,
        notice,
        toggle,
      }}
    >
      {children}
    </Feed.Provider>
  );
}
export function FeedStatus() {
  const { status } = useContext(Feed);
  return (
    <span className="inline-flex items-center gap-2 text-xs">
      <span
        className={
          "h-2 w-2 rounded-full " +
          (status === "Feeds connected" ? "bg-emerald-500" : "bg-amber-500")
        }
      />
      {status}
    </span>
  );
}
