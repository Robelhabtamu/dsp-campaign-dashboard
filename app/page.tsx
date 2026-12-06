import { Suspense } from "react";
import sql from "@/lib/db";
import { hourlyMetrics } from "@/lib/hourly";
import { dailyRows } from "@/lib/data";
import {
  campaignLabel,
  cpa,
  cpaRule,
  ctrDefinition,
  days,
  filters,
  fmt,
  href,
  comparisonCtr,
  ids,
  percent,
  ratio,
  summarize,
  type Filters as Selection,
  type Params,
  type Row,
} from "@/lib/metrics";
import Link from "next/link";
import CampaignComparison from "@/components/CampaignComparison";
import OverviewMetrics from "@/components/OverviewMetrics";
import Filters from "@/components/Filters";
import { ResultsTable } from "@/components/MetricsUI";
import PerformanceInsights from "@/components/PerformanceInsights";
import HourlyChart from "@/components/HourlyChart";
import { ReplayHealthSummary } from "@/components/ReplayEvidence";
import LinkedCtr from "@/components/LinkedCtr";
import InsightsSection from "@/components/InsightsSection";

async function HourlyActivity({ selection: f, rows, campaigns }: {
  selection: Selection;
  rows: Row[];
  campaigns: string[];
}) {
  const hourly = await sql`
    SELECT event_date::text AS date, advertiser_id, event_hour, impressions, clicks
    FROM public.hourly_campaign_metrics
    WHERE (${f.campaign}::text = 'all' OR advertiser_id = ${f.campaign})
      AND event_date >= ${f.from}::date AND event_date <= ${f.to}::date
    ORDER BY event_date, advertiser_id, event_hour
  `;
  const hourlyData = hourlyMetrics(
    hourly.map((row) => ({
      date: String(row.date),
      advertiser_id: String(row.advertiser_id),
      event_hour: Number(row.event_hour),
      impressions: row.impressions === null ? null : Number(row.impressions),
      clicks: row.clicks === null ? null : Number(row.clicks),
    })),
    rows,
    campaigns,
    f.from,
    f.to,
  );
  return <HourlyChart key={`${f.campaign}-${f.from}-${f.to}`} data={hourlyData} />;
}

async function Performance({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const params = await searchParams;
  const rows = await dailyRows();
  const dates = [...new Set(rows.map((r) => r.date))].sort();
  const f = filters(params, dates);
  const campaigns = f.campaign === "all" ? ids : [f.campaign];
  const heading = <header className="overview-heading">
    <h1>Campaign overview</h1>
    <p>Event-date reporting · Recorded spend in scaled dataset units</p>
  </header>;
  if (!rows.length) return <>
    {heading}
    <p className="workspace-status" role="status">No campaign data available. Daily metrics have not been loaded.</p>
  </>;
  const controls = <>
    {heading}
    {f.campaign !== "all" && <Link className="workspace-link" href={href("/", { ...f, campaign: "all" })}>← Compare all campaigns</Link>}
    <Filters compact route="/" value={f} dates={dates} />
  </>;
  if (f.error) return controls;
  const t = summarize(rows, campaigns, f.from, f.to);
  const selectedDays = days(f.from, f.to);
  // Build every expected campaign/day, retaining missing coverage as null in charts.
  const chartRows = selectedDays.flatMap((date) =>
    campaigns.map((id) => {
      const total = summarize(rows, [id], date, date);
      return {
        date,
        advertiser_id: id,
        impressions: total.impressions,
        clicks: total.clicks,
        cost: total.cost,
      conversions: total.conversions,
        incomplete: !total.complete,
      };
    }),
  );
  return (
    <>
      {controls}
      {!t.complete && (
        <p role="status" className="workspace-status workspace-warning">
          Campaign-day coverage is incomplete. Aggregate metrics are
          unavailable; missing records do not mean zero activity.
        </p>
      )}
      {t.complete && !t.costComplete && (
        <p role="status" className="workspace-status workspace-warning">
          Some cost records are missing or unusable. Cost totals and ratios are
          unavailable.
        </p>
      )}
      <OverviewMetrics
        headline={[
          { label: "Recorded spend", value: fmt(t.cost), definition: "Total recorded spending in scaled dataset units." },
          { label: "Impressions", value: fmt(t.impressions), definition: "Number of times ads were displayed." },
          { label: "Clicks", value: fmt(t.clicks), definition: "Distinct eligible click records on their click date, including repeat and unmatched clicks." },
          { label: "Event CTR", value: percent(ratio(t.clicks, t.impressions, 100)), definition: ctrDefinition },
          { label: "Conversions", value: fmt(t.conversions), definition: "Distinct eligible conversion events on their recorded date, including unmatched events. These can represent actions other than purchases." },
          { label: "CPA · scaled units", value: fmt(cpa(t.cost, t.conversions), 1), definition: cpaRule },
        ]}
      />
      <div className="overview-analysis">
        <PerformanceInsights key={`${f.campaign}-${f.from}-${f.to}`} rows={chartRows} selection={f} />
        <aside className="overview-review" aria-label="Findings and data quality">
          {t.priceFlags !== null && t.priceFlags > 0 && <section className="panel attention-panel">
            <h2>{fmt(t.priceFlags)} impressions paid above bid</h2>
            <p>These records are included in spend for the selected scope. Check price quality before drawing bidding conclusions.</p>
            <Link className="workspace-link" href={href("/auction", f) + "#price-quality"}>Investigate auction prices</Link>
          </section>}
          <ReplayHealthSummary selection={f} />
          <Suspense fallback={<p className="workspace-status" role="status">Loading judged anomaly insights…</p>}>
            <InsightsSection selection={f} />
          </Suspense>
        </aside>
      </div>
      {campaigns.length > 1 && <CampaignComparison selection={f} campaigns={campaigns.map(id => {
        const total = summarize(rows, [id], f.from, f.to);
        return { id, spend: total.cost, impressions: total.impressions, ctr: comparisonCtr(total.clicks, total.impressions),
          conversions: total.conversions, cpa: cpa(total.cost, total.conversions) };
      })} />}
      {selectedDays.length === 1 && <section id="hourly" aria-label="Selected day breakdown">
        <Suspense fallback={<p role="status">Loading hourly activity…</p>}>
          <HourlyActivity selection={f} rows={rows} campaigns={campaigns} />
        </Suspense>
      </section>}
      <details className="panel supporting-analysis">
        <summary>Supporting performance evidence</summary>
      {campaigns.length > 1 && (
        <ResultsTable
          title="Campaign comparison"
          firstHeader="Campaign"
          rows={rows}
          groups={campaigns.map((id) => ({
            label: campaignLabel(id),
            campaigns: [id],
            from: f.from,
            to: f.to,
          }))}
        />
      )}
      {selectedDays.length > 1 && (
        <ResultsTable
          title="Daily results"
          firstHeader="Date"
          rows={rows}
          groups={selectedDays.map((day) => ({
            label: day,
            campaigns,
            from: day,
            to: day,
          }))}
        />
      )}
      {selectedDays.length > 1 && <div className="mt-6">
        <Suspense fallback={<p className="workspace-status" role="status">Loading hourly activity…</p>}>
          <HourlyActivity selection={f} rows={rows} campaigns={campaigns} />
        </Suspense>
      </div>}
      <LinkedCtr selection={f} />
      </details>
      <details className="panel mt-6 text-sm text-slate-600">
        <summary className="cursor-pointer font-semibold">
          About this data
        </summary>
        <p className="mt-3">
          Historical records, June 6–12, 2013. Events use their recorded date.
          Repeat clicks and conversion events are included. Exact duplicate
          records count once. Cost is already scaled; prices above bid remain
          included and flagged. Missing records are not assumed to be zero.
        </p>
      </details>
    </>
  );
}
export default function Home({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  return (
    <main className="dashboard overview">
      <Suspense fallback={<p className="workspace-status" role="status">Loading campaign performance…</p>}>
        <Performance searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
