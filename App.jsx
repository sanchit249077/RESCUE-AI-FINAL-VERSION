import { Notices } from "./Dispatch";
import Access from "./Access";
import { Feed, FeedProvider, FeedStatus, inRegion } from "./Feed";
import React, { lazy, Suspense, useEffect, useState } from "react";
import {
  BrowserRouter,
  useLocation,
  NavLink,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import {
  ShieldAlert,
  LogOut,
  MapPin,
  LayoutDashboard,
  Brain,
  Radio,
  Users,
  Package,
  AlertTriangle,
  Siren,
  BarChart3,
} from "lucide-react";
import { base44 } from "./base44Client";
import { toast } from "./use-toast";
import Login from "./Login";
import Register from "./Register";
import Forgot from "./ForgotPassword";
import Reset from "./ResetPassword";
const standardPages = [
  ["/", "Dashboard", lazy(() => import("./Dashboard"))],
  ["/predictions", "Predictions", lazy(() => import("./Predictions"))],
  ["/incidents", "Incidents", lazy(() => import("./Incidents"))],
  ["/victims", "Victims", lazy(() => import("./Victims"))],
  ["/resources", "Resources", lazy(() => import("./Resources"))],
  ["/alerts", "Alerts", lazy(() => import("./Alerts"))],
  [
    "/damage-assessment",
    "Damage Assessment",
    lazy(() => import("./DamageAssessment")),
  ],
  ["/analytics", "Analytics", lazy(() => import("./Analytics"))],
];
function Workspace() {
  const [health, setHealth] = useState();
  useEffect(() => {
    if (!localStorage.getItem("base44_access_token"))
      return base44.auth.redirectToLogin();
    Promise.all([base44.auth.me(), fetch("/api/health").then((r) => r.json())])
      .then(([user, h]) => setHealth({ ...h, admin: user.admin }))
      .catch((e) => {
        if (e.status === 401) base44.auth.logout(true);
        else setHealth(null);
      });
  }, []);
  if (health === null)
    return (
      <p role="alert">
        Server unavailable.{" "}
        <button onClick={() => location.reload()}>Retry</button>
      </p>
    );
  if (!health) return <p>Opening workspace…</p>;
  return (
    <FeedProvider>
      <Shell health={health} />
    </FeedProvider>
  );
}
function Shell({ health }) {
  const { data, error } = React.useContext(Feed);
  const location = useLocation();
  const count = data?.events.filter((e) => inRegion(e) && !e.stale).length;
  const pages = health.admin && !health.preview
    ? [...standardPages, ["/access", "Access", Access]]
    : standardPages;
  const icons = [
    LayoutDashboard,
    Brain,
    Radio,
    Users,
    Package,
    AlertTriangle,
    Siren,
    BarChart3,
    ShieldAlert,
  ];
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:pl-64">
      <nav className="bg-slate-900 text-white lg:w-64 lg:fixed lg:left-0 lg:inset-y-0 lg:overflow-y-auto flex flex-col">
        <div className="px-5 h-16 border-b border-white/10 flex items-center gap-3 shrink-0">
          <span className="bg-gradient-to-br from-red-500 to-orange-500 rounded-lg p-2 shadow-md">
            <ShieldAlert size={20} />
          </span>
          <div>
            <strong className="block leading-5">RescueAI</strong>
            <span className="block uppercase text-[10px] tracking-widest text-slate-400">
              Emergency Response
            </span>
          </div>
          <button
            className="ml-auto lg:hidden p-2"
            aria-label="Sign out"
            onClick={() => base44.auth.logout(true)}
          >
            <LogOut size={18} />
          </button>
        </div>
        <div className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible p-3 lg:py-4">
          {pages.map(([path, name], i) => {
            const Icon = icons[i];
            return (
              <NavLink
                key={path}
                to={path}
                className={({ isActive }) =>
                  "flex gap-3 items-center whitespace-nowrap p-3 text-sm leading-4 rounded-lg border-l-2 " +
                  (isActive
                    ? "bg-red-500/10 text-white border-red-500 [&_svg]:text-red-400"
                    : "border-transparent text-slate-300 hover:bg-white/5")
                }
              >
                <Icon size={16} />
                {name}
              </NavLink>
            );
          })}
        </div>
        <div className="hidden lg:grid mt-auto p-5 border-t border-white/10 gap-4 text-slate-300">
          <FeedStatus />
          <button
            className="flex gap-2 text-sm items-center"
            onClick={() => base44.auth.logout(true)}
          >
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      </nav>
      <div className="flex items-center gap-2 bg-white border-b h-14 lg:h-16 px-4 lg:px-8 text-sm">
        <MapPin size={16} className="text-red-500" />
        <span className="hidden sm:inline">
          North Eastern Region Response Grid
        </span>
        <span className="sm:hidden">Northeast India</span>
        <span className="ml-auto text-xs font-semibold rounded-full bg-red-50 text-red-700 border border-red-100 px-3 py-1">
          {data?.feeds.slice(0, 2).some((f) => f.status === "ok")
            ? count + " regional reports"
            : error || data
              ? "Reports unavailable"
              : "Checking coverage"}
        </span>
        <span className="hidden sm:grid rounded-full bg-slate-900 text-white text-xs font-bold w-9 h-9 place-items-center ml-1">
          RA
        </span>
      </div>
      <main className="max-w-screen-2xl mx-auto p-4 lg:p-8">
        {!["/", "/predictions"].includes(location.pathname) && (
          <aside className="mb-5 text-sm text-slate-600">
            Planning workspace. No automatic dispatch.{" "}
            {health.ai
              ? "AI sends inputs to OpenAI. Check suggestions independently."
              : "AI tools are offline. Monitoring works independently."}
          </aside>
        )}
        {health.preview && <aside className="mb-4 rounded-lg bg-amber-50 text-amber-950 p-3 text-sm">
          Admin preview · Temporary records may disappear after inactivity. Use test data only. Delivery is disabled.
        </aside>}
        <Notices />
        <Suspense fallback={<p>Loading…</p>}>
          <Routes>
            {pages.map(([path, , Page]) => (
              <Route key={path} path={path} element={<Page />} />
            ))}
            <Route path="/monitor" element={<MonitorPage />} />
            <Route path="*" element={<Navigate replace to="/" />} />
          </Routes>
        </Suspense>
      </main>
    </div>
  );
}
const PublicMonitor = lazy(() => import("./Dashboard"));
function MonitorPage() {
  return (
    <Suspense fallback="Loading monitor…">
      <PublicMonitor publicOnly />
    </Suspense>
  );
}
export default function App() {
  const [message, setMessage] = useState("");
  useEffect(() => {
    let timer;
    const show = (e) => {
      setMessage(e.detail);
      clearTimeout(timer);
      timer = setTimeout(() => setMessage(""), 6000);
    };
    const error = (e) =>
      toast({ title: e.reason?.message || "Request failed. Try again." });
    window.addEventListener("notice", show);
    window.addEventListener("unhandledrejection", error);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("notice", show);
      window.removeEventListener("unhandledrejection", error);
    };
  }, []);
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={import.meta.env.VITE_PREVIEW === "true" ? <Navigate to="/login" replace /> : <Register />} />
        <Route path="/forgot-password" element={import.meta.env.VITE_PREVIEW === "true" ? <Navigate to="/login" replace /> : <Forgot />} />
        <Route path="/reset-password" element={import.meta.env.VITE_PREVIEW === "true" ? <Navigate to="/login" replace /> : <Reset />} />
        <Route path="*" element={<Workspace />} />
      </Routes>
      {message && (
        <div
          role="status"
          className="fixed z-[2000] bottom-5 right-5 max-w-xs bg-slate-900 text-white p-4 rounded-xl shadow-lg"
        >
          {message}
        </div>
      )}
    </BrowserRouter>
  );
}
