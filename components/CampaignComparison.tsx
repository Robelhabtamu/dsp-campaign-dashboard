"use client";

import { useState } from "react";
import Link from "next/link";
import { campaignLabel, fmt, href, percent, type Filters } from "@/lib/metrics";

const labels = { spend: "Spend", impressions: "Impressions", ctr: "Event CTR", conversions: "Conversions", cpa: "Eligible CPA" } as const;
type Metric = keyof typeof labels;
type Campaign = { id: string } & Record<Metric, number | null>;

export default function CampaignComparison({ campaigns, selection }: { campaigns: Campaign[]; selection: Filters }) {
  const [metric, setMetric] = useState<Metric>("spend");
  const ranked = [...campaigns].sort((a, b) => (b[metric] ?? -1) - (a[metric] ?? -1));
  const max = Math.max(0, ...campaigns.map(row => row[metric] ?? 0));
  return <section className="panel investigation-panel" aria-labelledby="campaign-comparison">
    <header><h2 id="campaign-comparison">Campaign performance</h2>
      <label>Compare by <select aria-label="Compare by" value={metric} onChange={event => setMetric(event.target.value as Metric)}>
        {Object.entries(labels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
      </select></label>
    </header>
    <p className="investigation-note">{metric === "ctr" ? "Event CTR is recorded clicks per 100 recorded impressions. Campaign comparisons require 10,000 impressions. CTR measures engagement." : metric === "cpa" ? "CPA requires complete costs and at least 10 conversions. Values are scaled units per conversion." : metric === "spend" ? "Recorded spend in scaled dataset units. Open Pacing to compare with the simulated plan." : "Recorded events in the selected date range."}</p>
    <ul className="comparison-list">{ranked.map(row => {
      const value = row[metric];
      const scope = { ...selection, campaign: row.id };
      return <li key={row.id}>
        <Link href={href("/", scope)} className="workspace-link">{campaignLabel(row.id)}</Link>
        <span className="comparison-track" aria-hidden="true"><span style={{width: `${value !== null && max > 0 ? value / max * 100 : 0}%`}} /></span>
        <strong>{metric === "ctr" ? percent(value) : fmt(value, metric === "cpa" ? 1 : 0)}</strong>
        {metric === "spend" && <Link href={href("/pacing", scope)} className="workspace-link" aria-label={`Pacing for ${campaignLabel(row.id)}`}>Pacing</Link>}
      </li>;
    })}</ul>
  </section>;
}
