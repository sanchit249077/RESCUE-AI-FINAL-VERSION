import React, { lazy, Suspense, useEffect, useState } from "react";
import {
  BrowserRouter,
  NavLink,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import { ShieldPlus, LogOut } from "lucide-react";
import { base44 } from "./base44Client";
import { toast } from "./use-toast";
import Login from "./Login";
import Register from "./Register";
import Forgot from "./ForgotPassword";
import Reset from "./ResetPassword";
const pages = [
  ["/", "Overview", lazy(() => import("./Dashboard"))],
  ["/incidents", "Incidents", lazy(() => import("./Incidents"))],
  ["/victims", "Victims", lazy(() => import("./Victims"))],
  ["/resources", "Resources", lazy(() => import("./Resources"))],
  ["/alerts", "Alerts", lazy(() => import("./Alerts"))],
  ["/predictions", "Predictions", lazy(() => import("./Predictions"))],
  ["/damage-assessment", "Damage", lazy(() => import("./DamageAssessment"))],
  ["/analytics", "Analytics", lazy(() => import("./Analytics"))],
];
function Workspace() {
  const [health, setHealth] = useState();
  useEffect(() => {
    if (!localStorage.getItem("base44_access_token"))
      return base44.auth.redirectToLogin();
    Promise.all([base44.auth.me(), fetch("/api/health").then((r) => r.json())])
      .then(([, h]) => setHealth(h))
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
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <nav className="bg-slate-950 text-white">
        <div className="max-w-screen-2xl mx-auto px-4 py-3 flex flex-wrap xl:flex-nowrap items-center gap-3">
          <strong className="flex gap-2 text-xl items-center mr-auto">
            <ShieldPlus className="text-red-400" />
            RescueAI
          </strong>
          <div className="flex overflow-x-auto w-full xl:w-auto order-last xl:order-none">
            {pages.map(([path, name]) => (
              <NavLink
                key={path}
                to={path}
                className={({ isActive }) =>
                  "px-3 py-2 text-sm font-medium rounded-lg " +
                  (isActive
                    ? "bg-white text-slate-900"
                    : "text-slate-300 hover:bg-slate-800")
                }
              >
                {name}
              </NavLink>
            ))}
          </div>
          <button
            className="flex text-sm items-center gap-2 ml-auto"
            onClick={() => base44.auth.logout(true)}
          >
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      </nav>
      <main className="max-w-screen-2xl mx-auto p-4 md:p-7">
        <aside className="text-sm bg-amber-50 text-amber-950 px-4 py-3 mb-6 rounded-lg border border-amber-200">
          {health.demo ? "Demo data · " : ""}Planning only. No emergency
          dispatch.{" "}
          {health.ai
            ? "AI sends inputs to OpenAI. Verify all suggestions independently."
            : "AI unavailable. Configure OPENAI_API_KEY to enable analysis."}
        </aside>
        <Suspense fallback={<p>Loading…</p>}>
          <Routes>
            {pages.map(([path, , Page]) => (
              <Route key={path} path={path} element={<Page />} />
            ))}
            <Route path="*" element={<Navigate replace to="/" />} />
          </Routes>
        </Suspense>
      </main>
    </div>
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
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<Forgot />} />
        <Route path="/reset-password" element={<Reset />} />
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
