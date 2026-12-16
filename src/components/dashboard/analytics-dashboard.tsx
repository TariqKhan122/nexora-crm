"use client";

import { useState } from "react";
import { AlertCircle, Briefcase, CheckCircle2, Clock3, DollarSign, Layers3, LoaderCircle, TrendingUp, Users } from "lucide-react";
import { CartesianGrid, Line, LineChart, Bar, BarChart, Pie, PieChart, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { PageHeader } from "@/components/shared/page-header";
import { KpiCard } from "@/components/shared/kpi-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency } from "@/lib/utils/format";
import type { dashboardService } from "@/services/dashboard.service";

type Analytics = Awaited<ReturnType<typeof dashboardService.getAnalytics>>;
const COLORS = ["#4f46e5", "#0d9488", "#f59e0b", "#e11d48", "#64748b", "#8b5cf6"];
const TITLES: Record<string, string> = { NEW_OPPORTUNITY: "New opportunity", IN_DISCUSSION: "In discussion", PROPOSAL: "Proposal", NEGOTIATION: "Negotiation", WON: "Won", LOST: "Lost" };

export function AnalyticsDashboard({ initialData, isAdmin, view }: { initialData: Analytics; isAdmin: boolean; view: "overview" | "reports" }) {
  const [data, setData] = useState(initialData);
  const [preset, setPreset] = useState("30d");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function load(nextPreset = preset) {
    setBusy(true); setError("");
    try {
      const params = new URLSearchParams({ range: nextPreset });
      if (nextPreset === "custom") { params.set("from", from); params.set("to", to); }
      const response = await fetch(`/api/dashboard/analytics?${params}`, { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message ?? "Could not load dashboard analytics.");
      setData(body.data as Analytics);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load dashboard analytics."); }
    finally { setBusy(false); }
  }
  const m = data.metrics;
  return <div className="space-y-6">
    <PageHeader title={view === "reports" ? "Sales Reports" : "Executive Overview"} description={view === "reports" ? "Detailed pipeline, outcomes, conversion, and sales performance from your CRM records." : "A quick view of sales, pipeline, and follow-up performance."} badge={<Badge variant="indigo">{view === "reports" ? "Reports" : "Analytics"}</Badge>} actions={<div className="flex flex-wrap items-center gap-2">
      <Select value={preset} onValueChange={(value) => { setPreset(value); if (value !== "custom") void load(value); }}><SelectTrigger className="w-40"><SelectValue /></SelectTrigger><SelectContent>
        {[ ["today","Today"],["7d","Last 7 days"],["30d","Last 30 days"],["90d","Last 90 days"],["month","This month"],["year","This year"],["custom","Custom range"] ].map(([value,label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
      </SelectContent></Select>
      {preset === "custom" && <><input aria-label="From date" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 rounded-md border border-slate-200 px-2 text-sm" /><input aria-label="To date" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 rounded-md border border-slate-200 px-2 text-sm" /><Button size="sm" onClick={() => void load("custom")} disabled={busy || !from || !to}>Apply</Button></>}
    </div>} />
    <p className="text-xs text-slate-500">Dates use UTC · {data.range.from} through {data.range.to} · Created and due dates follow this range; won and lost deals use their close dates.</p>
    {error && <div role="alert" className="flex items-center gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"><AlertCircle className="h-4 w-4" />{error}<Button variant="outline" size="sm" onClick={() => void load()}>Retry</Button></div>}
    {busy && <div className="flex items-center gap-2 text-xs text-slate-500"><LoaderCircle className="h-4 w-4 animate-spin" />Updating analytics…</div>}
    <section aria-label="Key performance indicators" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <KpiCard title="Total Leads" value={m.totalLeads} subtitle="Created in selected range" icon={Users} tone="indigo" />
      <KpiCard title="New / Qualified" value={`${m.newLeads} / ${m.qualifiedLeads}`} subtitle="Lead status at present" icon={TrendingUp} tone="emerald" />
      <KpiCard title="Active Deals" value={m.activeDeals} subtitle={`${formatCurrency(m.pipelineValue)} pipeline value`} icon={Briefcase} tone="indigo" />
      <KpiCard title="Won Revenue" value={formatCurrency(m.wonRevenue)} subtitle={`${m.wonDeals} deals closed won`} icon={DollarSign} tone="emerald" />
      <KpiCard title="Lost Deals" value={m.lostDeals} subtitle={`${m.conversionRate}% win rate of closed deals`} icon={Layers3} tone="slate" />
      {view === "reports" && <>
        <KpiCard title="Pending Tasks" value={m.pendingTasks} subtitle="Due in selected range" icon={Clock3} tone="amber" />
        <KpiCard title="Overdue Tasks" value={m.overdueTasks} subtitle="Pending and past due" icon={AlertCircle} tone="rose" />
        <KpiCard title="Completed Tasks" value={m.completedTasks} subtitle={`${m.taskTotal} tasks due in range`} icon={CheckCircle2} tone="emerald" />
      </>}
    </section>
    {view === "reports" && <h2 className="text-lg font-semibold text-slate-900">Sales performance details</h2>}
    <section aria-label={view === "reports" ? "Sales performance charts" : "Overview charts"} className="grid gap-5 lg:grid-cols-2">
      <ChartCard title="Leads created over time" description="Lead creation date"><ResponsiveContainer width="100%" height="100%"><LineChart data={data.charts.leadsOverTime}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" tick={{fontSize:10}} /><YAxis allowDecimals={false} /><Tooltip /><Line type="monotone" dataKey="count" stroke="#4f46e5" strokeWidth={2} /></LineChart></ResponsiveContainer></ChartCard>
      <ChartCard title="Sales revenue over time" description="Won revenue by close date"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.charts.revenueOverTime}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" tick={{fontSize:10}} /><YAxis /><Tooltip formatter={(value) => formatCurrency(Number(value))} /><Bar dataKey="revenue" fill="#0d9488" radius={[4,4,0,0]} /></BarChart></ResponsiveContainer></ChartCard>
      {view === "reports" && <>
        <ChartCard title="Deals by pipeline stage" description="Active deal counts and value"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.charts.pipelineByStage.filter((s) => s.count > 0)}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="stage" tickFormatter={(v) => TITLES[v] ?? v} tick={{fontSize:10}} /><YAxis /><Tooltip labelFormatter={(v) => TITLES[String(v)] ?? String(v)} formatter={(value, name) => name === "value" ? formatCurrency(Number(value)) : value} /><Bar dataKey="count" name="Deals" fill="#4f46e5" /><Bar dataKey="value" name="Value" fill="#a5b4fc" /></BarChart></ResponsiveContainer></ChartCard>
        <ChartCard title="Won versus lost" description="Deals closed in selected range"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data.charts.wonVsLost} dataKey="count" nameKey="outcome" outerRadius={90} label>{data.charts.wonVsLost.map((entry,index) => <Cell key={entry.outcome} fill={COLORS[index]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer></ChartCard>
        <ChartCard title="Lead conversion overview" description="Current status of leads created in range"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.charts.leadConversion}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="status" /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="count" fill="#6366f1" radius={[4,4,0,0]} /></BarChart></ResponsiveContainer></ChartCard>
        <ChartCard title="Task completion overview" description="Tasks due in selected range"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.charts.taskOverview}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="status" /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="count" fill="#0d9488" radius={[4,4,0,0]} /></BarChart></ResponsiveContainer></ChartCard>
      </>}
    </section>
    {view === "reports" && isAdmin && <Card><CardHeader><CardTitle>Sales performance by representative</CardTitle><CardDescription>Metrics by active sales representative for the selected date range.</CardDescription></CardHeader><CardContent className="overflow-x-auto"><table className="w-full min-w-[800px] text-left text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="p-2">Representative</th><th>Leads</th><th>Qualified</th><th>Active deals</th><th>Pipeline</th><th>Won</th><th>Revenue</th><th>Pending / done tasks</th></tr></thead><tbody>{(data.team ?? []).map((person) => <tr key={person.id} className="border-b last:border-0"><td className="p-2 font-medium">{person.name}</td><td>{person.assignedLeads}</td><td>{person.qualifiedLeads}</td><td>{person.activeDeals}</td><td>{formatCurrency(person.pipelineValue)}</td><td>{person.wonDeals}</td><td>{formatCurrency(person.wonRevenue)}</td><td>{person.pendingTasks} / {person.completedTasks}</td></tr>)}</tbody></table>{!data.team?.length && <p className="py-6 text-center text-sm text-slate-500">No representative data for this range.</p>}</CardContent></Card>}
  </div>;
}

function ChartCard({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return <Card><CardHeader><CardTitle>{title}</CardTitle><CardDescription>{description}</CardDescription></CardHeader><CardContent><div className="h-64">{children}</div></CardContent></Card>;
}
