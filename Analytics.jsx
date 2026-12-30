import Backup from "./Backup";
import History from "./History";
import Insights from "./Insights";
import { Feed, stamp, inRegion } from "./Feed";
import { SnapshotButton } from "./Observations";
import React, { useState, useEffect, useContext } from "react";
import { base44 } from "@/api/base44Client";
import { PageHeader, Card, StatusBadge, StatCard } from "@/components/shared";
import {
  BarChart3,
  Clock,
  Brain,
  TrendingUp,
  AlertTriangle,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  RadialBarChart,
  RadialBar,
} from "recharts";

const PIE_COLORS = [
  "#ef4444",
  "#f97316",
  "#f59e0b",
  "#3b82f6",
  "#10b981",
  "#8b5cf6",
];

export default function Analytics() {
  const { data, error } = useContext(Feed);
  const [area, setArea] = useState("World");
  const feeds = data?.feeds.slice(0, 2) || [];
  const available = feeds.filter((f) => f.status === "ok");
  const rows = (data?.events || []).filter(
    (e) => !e.stale && (area === "World" || inRegion(e)),
  );
  const types = [...new Set(rows.map((e) => e.type))]
    .map((type) => ({
      type,
      count: rows.filter((e) => e.type === type).length,
    }))
    .sort((a, b) => b.count - a.count);
  const sourceCount = (name) =>
    available.some((f) => f.name === name)
      ? rows.filter((e) => e.source === name).length
      : "—";
  return (
    <>
      <PageHeader
        title="Disaster reports"
        subtitle="Seven days of USGS earthquake occurrences and GDACS hazard updates"
        icon={BarChart3}
        actions={
          <select
            className="border rounded-lg p-2"
            aria-label="Analytics region"
            value={area}
            onChange={(e) => setArea(e.target.value)}
          >
            <option>World</option>
            <option>Northeast</option>
          </select>
        }
      />
      <div className="text-xs text-slate-600 mb-4 flex flex-wrap gap-4">
        {feeds.map((f) => (
          <span key={f.name}>
            {f.name} · {f.status} {f.at && stamp(f.at)}
          </span>
        ))}
        <SnapshotButton />
      </div>
      {available.length < 2 && (
        <p className="text-sm mb-4" role="status">
          {!data && !error
            ? "Checking sources…"
            : "Incomplete coverage. Cached reports are excluded."}
        </p>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="All reports"
          icon={BarChart3}
          value={available.length ? rows.length : "—"}
          accent="blue"
        />
        <StatCard
          label="Earthquakes"
          icon={TrendingUp}
          value={sourceCount("USGS")}
          accent="red"
        />
        <StatCard
          label="Other hazards"
          icon={AlertTriangle}
          value={sourceCount("GDACS")}
          accent="amber"
        />
        <StatCard
          label="Past 24 hours"
          icon={Clock}
          value={
            available.length
              ? rows.filter((r) => r.time >= data.checked - 86400000).length
              : "—"
          }
          accent="violet"
        />
      </div>
      {rows.length > 0 && (
        <Card className="p-5 mb-6">
          <h2 className="font-semibold mb-4">Reports by hazard</h2>
          {types.map(({ type, count }) => (
            <div
              key={type}
              className="grid grid-cols-[7rem_1fr_3rem] gap-3 items-center my-3 text-sm"
            >
              <span>{type}</span>
              <div className="rounded-full h-2 bg-slate-100">
                <div
                  className="rounded-full bg-blue-600 h-full"
                  style={{ width: (100 * count) / rows.length + "%" }}
                />
              </div>
              <strong className="text-right">{count}</strong>
            </div>
          ))}
          <p className="text-xs mt-4 text-slate-600">
            Counts reflect source coverage. They do not measure damage or
            population affected. Northeast includes neighbouring areas.
          </p>
        </Card>
      )}
      <Insights
        key={area + data?.checked}
        types={types}
        area={area}
        feeds={feeds}
        checked={data?.checked}
      />
      <History />
      {import.meta.env.VITE_PREVIEW==="true" && <Backup />}
      <TeamAnalytics />
    </>
  );
}
function TeamAnalytics() {
  const [disasters, setDisasters] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [resources, setResources] = useState([]);
  const [victims, setVictims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    try {
      const [d, i, r, v] = await Promise.all([
        base44.entities.Disaster.list("-created_date", 50),
        base44.entities.IncidentReport.list("-created_date", 100),
        base44.entities.Resource.list("-created_date", 100),
        base44.entities.VictimReport.list("-created_date", 100),
      ]);
      setDisasters(d);
      setIncidents(i);
      setResources(r);
      setVictims(v);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  if (failed) return <p role="alert">Team records unavailable.</p>;
  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-red-500 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (
    !disasters.length &&
    !victims.length &&
    !resources.length &&
    !incidents.length
  )
    return (
      <p className="text-sm text-slate-500">No team records to analyse.</p>
    );
  const typeData = [...new Set(disasters.map((d) => d.type))]
    .map((type) => ({
      type: type.charAt(0).toUpperCase() + type.slice(1),
      count: disasters.filter((d) => d.type === type).length,
    }))
    .filter((t) => t.count > 0);

  const severityData = [...new Set(disasters.map((d) => d.severity))]
    .map((sev) => ({
      name: sev,
      value: disasters.filter((d) => d.severity === sev).length,
    }))
    .filter((s) => s.value > 0);

  const statusData = ["monitoring", "active", "contained", "resolved"].map(
    (st) => ({
      name: st,
      count: disasters.filter((d) => d.status === st).length,
    }),
  );

  const resourceStatusData = [
    {
      name: "Available",
      value: resources.filter((r) => r.status === "available").length,
      fill: "#10b981",
    },
    {
      name: "Deployed",
      value: resources.filter((r) => r.status === "deployed").length,
      fill: "#ef4444",
    },
    {
      name: "En Route",
      value: resources.filter((r) => r.status === "en_route").length,
      fill: "#f59e0b",
    },
  ].filter((r) => r.value > 0);

  const totalAffected = disasters.reduce(
    (s, d) => s + (d.affected_population || 0),
    0,
  );
  const avgRisk = disasters.length
    ? Math.round(
        disasters.reduce((s, d) => s + (d.risk_score || 0), 0) /
          disasters.length,
      )
    : 0;
  const rescueRate = victims.length
    ? Math.round(
        (victims.filter((v) => v.status === "rescued").length /
          victims.length) *
          100,
      )
    : 0;

  return (
    <div>
      <h2 className="text-lg font-semibold mb-2">Team records</h2>
      <p className="text-sm mb-4 text-slate-600">
        Manually entered figures from up to 50 disaster records and 100 records
        per other category. These figures are separate from public reports.
      </p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Total Disasters"
          value={disasters.length}
          icon={AlertTriangle}
          accent="red"
        />
        <StatCard
          label="People Affected"
          value={disasters.length ? totalAffected.toLocaleString() : "—"}
          icon={TrendingUp}
          accent="amber"
        />
        <StatCard
          label="Avg Risk Score"
          value={disasters.length ? avgRisk : "—"}
          icon={BarChart3}
          accent="violet"
        />
        <StatCard
          label="Rescue Rate"
          value={victims.length ? `${rescueRate}%` : "—"}
          icon={Brain}
          accent="emerald"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <Card className="p-5">
          <h2 className="font-semibold text-slate-800 mb-4">
            Disasters by Type
          </h2>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={typeData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="type" tick={{ fontSize: 12, fill: "#64748b" }} />
              <YAxis
                tick={{ fontSize: 12, fill: "#64748b" }}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0" }}
              />
              <Bar dataKey="count" fill="#ef4444" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card className="p-5">
          <h2 className="font-semibold text-slate-800 mb-4">
            Severity Distribution
          </h2>
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie
                data={severityData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={90}
                innerRadius={45}
              >
                {severityData.map((_, i) => (
                  <Cell key={i} fill={PIE_COLORS[i]} />
                ))}
              </Pie>
              <Legend />
              <Tooltip
                contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0" }}
              />
            </PieChart>
          </ResponsiveContainer>
        </Card>

        <Card className="p-5">
          <h2 className="font-semibold text-slate-800 mb-4">
            Disaster Status Breakdown
          </h2>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={statusData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis
                type="number"
                tick={{ fontSize: 12, fill: "#64748b" }}
                allowDecimals={false}
              />
              <YAxis
                dataKey="name"
                type="category"
                tick={{ fontSize: 12, fill: "#64748b" }}
                width={80}
              />
              <Tooltip
                contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0" }}
              />
              <Bar dataKey="count" fill="#3b82f6" radius={[0, 8, 8, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card className="p-5">
          <h2 className="font-semibold text-slate-800 mb-4">
            Resource Deployment
          </h2>
          <ResponsiveContainer width="100%" height={250}>
            <RadialBarChart
              data={resourceStatusData}
              innerRadius="30%"
              outerRadius="100%"
              startAngle={90}
              endAngle={-270}
            >
              <RadialBar dataKey="value" cornerRadius={8} />
              <Legend iconType="circle" />
              <Tooltip
                contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0" }}
              />
            </RadialBarChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}
