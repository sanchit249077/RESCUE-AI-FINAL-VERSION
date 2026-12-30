import React, { useState, useEffect } from "react";
import { cn } from "./utils";
export function PageHeader({ title, subtitle, icon: Icon, actions }) {
  return (
    <header className="mb-6 flex flex-wrap items-center gap-3">
      <Icon className="text-white p-3 bg-slate-800 rounded-xl" size={44} />
      <div className="flex-1 min-w-48">
        <h1 className="font-bold text-xl md:text-2xl tracking-tight">
          {title}
        </h1>
        <p className="text-sm text-slate-600">{subtitle}</p>
      </div>
      {actions}
    </header>
  );
}
export function Card({ className, children }) {
  return (
    <section
      className={cn(
        "bg-white rounded-2xl border border-slate-200 shadow-sm min-w-0",
        className,
      )}
    >
      {children}
    </section>
  );
}
const palette = {
  red: "bg-red-50 text-red-700",
  blue: "bg-blue-50 text-blue-700",
  violet: "bg-violet-50 text-violet-700",
  amber: "bg-amber-50 text-amber-800",
  emerald: "bg-emerald-50 text-emerald-800",
};
export function StatCard({ icon: Icon, label, value, trend, accent }) {
  const gradients = {
    red: "from-red-500 to-rose-600",
    amber: "from-amber-500 to-orange-500",
    blue: "from-blue-500 to-indigo-600",
    violet: "from-violet-500 to-purple-600",
    emerald: "from-emerald-500 to-teal-600",
  };
  return (
    <Card className="p-4 xl:p-5">
      <Icon
        size={44}
        className={cn(
          "hidden sm:block float-right p-3 text-white rounded-xl shadow-md bg-gradient-to-br ml-2",
          gradients[accent],
        )}
      />
      <div className="uppercase text-xs text-slate-500 tracking-wide">
        {label}
      </div>
      <strong className="block mt-2 mb-1 text-3xl tracking-tight">
        {value}
      </strong>
      <p className="text-xs text-slate-500">{trend}</p>
    </Card>
  );
}
export function StatusBadge({ value }) {
  return (
    <span
      className={cn(
        "text-xs font-medium rounded-full px-2 py-1 capitalize inline-block",
        ["critical", "high", "rejected", "Red"].includes(value)
          ? palette.red
          : ["available", "verified", "rescued", "Green"].includes(value)
            ? palette.emerald
            : value === "Orange" || value === "Cached"
              ? palette.amber
              : palette.blue,
      )}
    >
      {String(value || "Unknown").replaceAll("_", " ")}
    </span>
  );
}
export function EmptyState({ icon: Icon, title, subtitle }) {
  return (
    <div className="py-10 text-center text-slate-500">
      <Icon className="mx-auto mb-3" />
      <strong>{title}</strong>
      <p className="text-sm">{subtitle}</p>
    </div>
  );
}
export function Button({ className, ...props }) {
  return (
    <button
      className={cn(
        "flex items-center justify-center gap-2 rounded-lg bg-slate-900 hover:bg-slate-700 text-white disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
export function Label(props) {
  return <label className="text-sm font-medium" {...props} />;
}
export function Input({ className, ...props }) {
  return (
    <input
      className={cn("w-full rounded-lg border px-3 py-2", className)}
      {...props}
    />
  );
}
export function Image({ src, ...props }) {
  const [url, setUrl] = useState();
  useEffect(() => {
    let live = true,
      object;
    setUrl(undefined);
    if (!/^\/uploads\/[\w.-]+$/.test(src)) return;
    fetch(src, {
      headers: {
        Authorization: "Bearer " + localStorage.getItem("base44_access_token"),
      },
    })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.blob();
      })
      .then((blob) => {
        if (live) setUrl((object = URL.createObjectURL(blob)));
      })
      .catch(() => {
        if (live) setUrl(null);
      });
    return () => {
      live = false;
      if (object) URL.revokeObjectURL(object);
    };
  }, [src]);
  return url ? (
    <img src={url} {...props} />
  ) : (
    <span>{url === null ? "Image unavailable" : "Loading image…"}</span>
  );
}
