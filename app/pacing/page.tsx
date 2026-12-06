import Link from "next/link";
import { Suspense } from "react";
import { dailyRows } from "@/lib/data";
import { campaignLabel, days, filters, fmt, href, ids, pacing, type Params } from "@/lib/metrics";
import Filters from "@/components/Filters";

import SpendingChart from "@/components/SpendingChart";

async function Pacing({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const rows = await dailyRows();
  if (!rows.length)
    return (
      <p className="panel" role="status">
        No campaign data available. Daily metrics have not been loaded.
      </p>
    );
  const dates = [...new Set(rows.map((r) => r.date))].sort();
  const f = filters(params, dates);
  const heading = (
    <>
      <Link className="workspace-link" href={href("/", f)}>← Campaign overview</Link>
      <h1 className="text-3xl font-bold">Budget &amp; pacing</h1>
      <Filters route="/pacing" value={f} dates={dates} />
    </>
  );
  if (f.error) return heading;
  const campaigns = f.campaign === "all" ? ids : [f.campaign];
  const p = pacing(rows, campaigns, f.from, f.to);
  const chart = days(p.start, f.to).map((date) => {
    const point = pacing(rows, campaigns, p.start, date);
    return { date, actual: point.cumulative, planned: point.planned };
  });
  return (
    <>
      {heading}
      <p className="panel mb-6 border-amber-200 bg-amber-50 text-sm text-amber-900">
        <strong>DEMO budget assumption:</strong> 250,000 scaled dataset units
        per campaign for June 6–12, 2013. Even daily allocation. Actual budgets
        are not provided.
      </p>
      <p className="mb-5 text-sm text-slate-600">
        Selected range: {f.from} to {f.to} (inclusive). Cumulative values always
        start June 6.
      </p>
      {(p.cumulative === null || p.range === null) && (
        <p role="status" className="panel mb-5 text-amber-800">
          Required campaign-day coverage or usable cost is missing. Affected
          spending totals, pacing conclusions, and final spending estimates are
          unavailable.
        </p>
      )}
      <section className="panel">
        <h2>Spend against the modeled plan</h2>
        <dl className="summary-strip">
          <div><dt>Actual cumulative</dt><dd>{fmt(p.cumulative)}</dd></div>
          <div><dt>Expected cumulative</dt><dd>{fmt(p.planned)}</dd></div>
          <div><dt>Simulated budget used</dt><dd>{p.used === null ? "Unavailable" : `${fmt(p.used, 1)}%`}</dd></div>
          <div><dt>Spend in selected dates</dt><dd>{fmt(p.range)}</dd></div>
        </dl>
        {p.used !== null && <progress className="pacing-progress" max={100} value={Math.min(p.used, 100)} aria-label="Simulated budget utilization" aria-valuetext={`${fmt(p.used, 1)} percent`} />}
        <details className="evidence-disclosure mt-3"><summary>Budget and projection details</summary>
          <p>Simulated budget {fmt(p.budget)} · Remaining / over budget {fmt(p.remaining)} · Ahead / behind plan {fmt(p.difference)} · {p.atEnd ? "Actual final" : "Estimated final"} {fmt(p.final)}. All amounts in scaled dataset units.</p>
        </details>
      </section>
      {p.difference !== null && (
        <p className="mt-5 text-sm text-slate-600">
          {p.difference > 0
            ? "Spending faster than the DEMO plan."
            : p.difference < 0
              ? "Spending slower than the DEMO plan."
              : "Spending matches the DEMO plan."}{" "}
          This describes spending pace, not campaign success.
        </p>
      )}
      <SpendingChart data={chart} />
      {campaigns.length > 1 && <section className="panel mt-6"><h2>Spending by campaign</h2><p className="investigation-note">Actual spend as a share of the simulated budget. Open a campaign for its trajectory.</p>
        <ul className="comparison-list">{campaigns.map(id => {
          const row = pacing(rows, [id], f.from, f.to);
          return <li key={id}><Link className="workspace-link" href={href("/pacing", { ...f, campaign: id })}>{campaignLabel(id)}</Link>
            {row.used === null ? <span>Unavailable</span> : <progress className="pacing-progress" max={100} value={Math.min(row.used, 100)} aria-label={`Budget utilization for ${campaignLabel(id)}`} aria-valuetext={`${fmt(row.used, 1)} percent`} />}
            <strong>{fmt(row.cumulative)}</strong></li>;
        })}</ul>
      </section>}
      {campaigns.length > 1 && (
        <details className="panel evidence-disclosure mt-6 overflow-x-auto">
          <summary>Exact campaign budget comparisons</summary>
          <table>
            <caption className="mb-3 text-left text-sm text-slate-500">
              All amounts in scaled dataset units. Cumulative values: June 6
              through {f.to}.
            </caption>
            <thead>
              <tr>
                {[
                  "Campaign",
                  "DEMO budget",
                  "Selected period spending",
                  "Cumulative spending",
                  "Remaining / over budget",
                  "Planned cumulative",
                  "Ahead / behind plan",
                  "Budget used (%)",
                  p.atEnd ? "Actual final" : "Estimated final",
                ].map((h) => (
                  <th scope="col" key={h}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {campaigns.map((id) => {
                const s = pacing(rows, [id], f.from, f.to);
                return (
                  <tr key={id}>
                    <th scope="row">{campaignLabel(id)}</th>
                    <td>{fmt(s.budget)}</td>
                    <td>{fmt(s.range)}</td>
                    <td>{fmt(s.cumulative)}</td>
                    <td>
                      {s.remaining === null
                        ? "Unavailable"
                        : `${fmt(Math.abs(s.remaining))} ${s.remaining < 0 ? "over" : "remaining"}`}
                    </td>
                    <td>{fmt(s.planned)}</td>
                    <td>
                      {s.difference === null
                        ? "Unavailable"
                        : `${fmt(Math.abs(s.difference))} ${s.difference >= 0 ? "ahead" : "behind"}`}
                    </td>
                    <td>{fmt(s.used, 1)}</td>
                    <td>{fmt(s.final)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </details>
      )}
      <p className="mt-6 text-sm text-slate-600">
        Profitability is unavailable because revenue is not provided.
        Conversions are events, not sales. Remaining budget is not profit.
      </p>
    </>
  );
}
export default function Page({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  return (
    <main className="dashboard">
      <Suspense fallback={<p role="status">Loading budget pacing…</p>}>
        <Pacing searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
