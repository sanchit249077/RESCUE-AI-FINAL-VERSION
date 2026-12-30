import React, { useRef, useState, useEffect } from "react";
export default function LocationFix({ setForm }) {
  const [position, setPosition] = useState(null),
    [active, setActive] = useState(false),
    [message, setMessage] = useState("");
  const watcher = useRef(null);
  function stop() {
    if (watcher.current !== null)
      navigator.geolocation.clearWatch(watcher.current);
    watcher.current = null;
    setActive(false);
  }
  useEffect(
    () => () => {
      if (watcher.current !== null)
        navigator.geolocation.clearWatch(watcher.current);
    },
    [],
  );
  function start() {
    setMessage("");
    setPosition(null);
    if (!navigator.geolocation)
      return setMessage("Location is unavailable. Enter coordinates manually.");
    setActive(true);
    watcher.current = navigator.geolocation.watchPosition(
      (p) => setPosition(p),
      () => {
        stop();
        setPosition(null);
        setMessage(
          "Location unavailable or permission denied. Enter coordinates manually.",
        );
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
    );
  }
  function useFix() {
    if (Date.now() - position.timestamp > 60000) {
      setMessage("Location expired. Start again for a fresh reading.");
      stop();
      setPosition(null);
      return;
    }
    const { latitude, longitude } = position.coords;
    setForm((previous) => ({
      ...previous,
      latitude: latitude.toFixed(6),
      longitude: longitude.toFixed(6),
    }));
    stop();
    setPosition(null);
    setMessage("Coordinates filled. Check the location before saving.");
  }
  return (
    <div className="col-span-full p-3 bg-slate-50 rounded-lg text-xs text-slate-700">
      <button
        type="button"
        className="text-blue-700 font-semibold"
        onClick={
          active
            ? () => {
                stop();
                setPosition(null);
              }
            : start
        }
      >
        {active ? "Stop location" : "Locate this device"}
      </button>
      <span>
        {" "}
        · Tracking stays on this device. Only use this if you are at the
        reported location.
      </span>
      <div role="status">
        {active && !position && "Finding location…"}
        {message}
      </div>
      {active && position && (
        <div className="mt-2">
          {position.coords.latitude.toFixed(5)},{" "}
          {position.coords.longitude.toFixed(5)} · ±
          {Math.ceil(position.coords.accuracy)} m
          <button
            type="button"
            onClick={useFix}
            className="ml-3 text-blue-700 underline"
          >
            Use coordinates
          </button>
        </div>
      )}
    </div>
  );
}
