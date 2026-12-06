"use client";

import { useState } from "react";
import Link from "next/link";
import { cpa, cpaRule, ctrDefinition, fmt, href, percent, ratio, type Filters } from "@/lib/metrics";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Row = {
  date: string;
  impressions: number | null;
  clicks: number | null;
  conversions: number | null;
  cost: number | null;
  incomplete: boolean;
};
const metrics = {
  cost: "Recorded spend", impressions: "Impressions", clicks: "Clicks", ctr: "Event CTR",
  conversions: "Conversions", cpc: "CPC", cpm: "CPM", cpa: "CPA",
} as const;
type Metric = keyof typeof metrics;
const count = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

export default function PerformanceInsights({ rows, selection }: { rows: Row[]; selection: Filters }) {
  const [metric, setMetric] = useState<Metric>("cost");
  const [period, setPeriod] = useState(selection.to);
  const dates = [...new Set(rows.map(row => row.date))].sort();
  const points = dates.map(date => {
    const group = rows.filter(row => row.date === date);
    const sum = (field: "cost" | "impressions" | "clicks" | "conversions") =>
      group.every(row => !row.incomplete && row[field] !== null)
        ? group.reduce((total, row) => total + (row[field] ?? 0), 0) : null;
    const cost = sum("cost"), impressions = sum("impressions"), clicks = sum("clicks"), conversions = sum("conversions");
    return { date, cost, impressions, clicks, conversions, ctr: ratio(clicks, impressions, 100),
      cpc: ratio(cost, clicks), cpm: ratio(cost, impressions, 1000), cpa: cpa(cost, conversions) };
  });
  const efficiency = metric === "cpc" || metric === "cpm" || metric === "cpa";
  const format = (value: number | null) => metric === "ctr" ? percent(value) : fmt(value, efficiency ? 1 : 0);
  const selected = points.find(point => point.date === period);
  return <section className="panel overview-trend investigation-panel" aria-labelledby="overview-trend-title">
    <header><h2 id="overview-trend-title">Performance over time</h2>
      <label>Metric <select aria-label="Metric" value={metric} onChange={event => setMetric(event.target.value as Metric)}>
        {Object.entries(metrics).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
      </select></label>
    </header>
    <p className="overview-trend-description">{metric === "ctr" ? ctrDefinition : metric === "cpa" ? cpaRule : efficiency ? "Cost ratios are in scaled dataset units and require complete costs and a positive denominator." : metric === "cost" ? "Recorded spend in scaled dataset units." : "Events by recorded date."} Unavailable values leave gaps.</p>
    {points.some(point => point[metric] !== null) ? <div className="overview-trend-plot">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={points} margin={{ top: 8, right: 10, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey="date" tickLine={false} minTickGap={14} tickFormatter={label => String(label).slice(5)} />
          <YAxis width={62} tickLine={false} axisLine={false}
            tickFormatter={value => metric === "ctr" || efficiency ? format(Number(value)) : count.format(Number(value))} />
          <Tooltip formatter={value => [format(Number(value)), metrics[metric]]} />
          {metric === "ctr" || efficiency ? <Line dataKey={metric} stroke="var(--accent)" strokeWidth={2} dot
            connectNulls={false} isAnimationActive={false} /> : <Bar dataKey={metric} fill="var(--accent)" maxBarSize={44} isAnimationActive={false} />}
        </ComposedChart>
      </ResponsiveContainer>
    </div> : <p className="workspace-status" role="status">No eligible values for this metric in the selected range.</p>}
    <div className="investigation-controls">
      <label>Investigate a date <select aria-label="Investigate a date" value={period} onChange={event => setPeriod(event.target.value)}>
        {dates.map(date => <option key={date}>{date}</option>)}
      </select></label>
      <span>{metrics[metric]}: <strong>{format(selected?.[metric] ?? null)}</strong></span>
      <Link className="workspace-link" href={href("/", { ...selection, from: period, to: period }) + "#hourly"}>Open day breakdown</Link>
    </div>
  </section>;
}
