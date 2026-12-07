import Link from "next/link";
import { Suspense } from "react";
import { dailyRows } from "@/lib/data";
import { cpaDisplay, summarize, campaignLabel, days, filters, fmt, href, ids, pacing, type Params } from "@/lib/metrics";
import Filters from "@/components/Filters";

import SpendingChart from "@/components/SpendingChart";

async function Pacing({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const rows = await dailyRows();
  if (!rows.length)
    return (
      <p className="panel" role="status">
        No spending data for this period.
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
  const period = summarize(rows, campaigns, f.from, f.to);
  const acquisition = cpaDisplay(period.cost, period.conversions);
  const chart = days(p.start, f.to).map((date) => {
    const point = pacing(rows, campaigns, p.start, date);
    return { date, actual: point.cumulative, planned: point.planned };
  });
  return (
    <>
      {heading}
      <p className="panel mb-6 border-amber-200 bg-amber-50 text-sm text-amber-900">
        <strong>Simulated budget:</strong> 250,000 scaled units per campaign, allocated evenly across June 6–12. Actual budgets are unavailable.
      </p>
      {(p.cumulative === null || p.range === null) && (
        <p role="status" className="panel mb-5 text-amber-800">
          Incomplete cost or campaign coverage. Spending and estimates are unavailable.
        </p>
      )}
      <section className="panel">
        <h2>Actual vs. planned spend</h2>
        <dl className="summary-strip">
          <div><dt>Actual cumulative</dt><dd>{fmt(p.cumulative)}</dd></div>
          <div><dt>Expected cumulative</dt><dd>{fmt(p.planned)}</dd></div>
          <div><dt>Simulated budget used</dt><dd>{p.used === null ? "Unavailable" : `${fmt(p.used, 1)}%`}</dd></div>
          <div><dt>Spend in selected dates</dt><dd>{fmt(p.range)}</dd></div>
          <div><dt>CPA in selected dates</dt><dd>{acquisition.text}</dd><dd className="pacing-cpa-note">{acquisition.note}</dd></div>
        </dl>
        {p.used !== null && <progress className="pacing-progress" max={100} value={Math.min(p.used, 100)} aria-label="Simulated budget utilization" aria-valuetext={`${fmt(p.used, 1)} percent`} />}
        <details className="evidence-disclosure mt-3"><summary>Budget and forecast</summary>
          <p>Simulated budget {fmt(p.budget)} · Remaining / over budget {fmt(p.remaining)} · Ahead / behind plan {fmt(p.difference)} · {p.atEnd ? "Actual final" : "Estimated final"} {fmt(p.final)}. All amounts in scaled dataset units.</p>
        </details>
      </section>
      {p.difference !== null && (
        <p className="mt-5 text-sm text-slate-600">
          {p.difference > 0
            ? "Ahead of plan."
            : p.difference < 0
              ? "Behind plan."
              : "On plan."}
        </p>
      )}
      <SpendingChart data={chart} />
      {campaigns.length > 1 && <section className="panel mt-6"><h2>Spending by campaign</h2><p className="investigation-note">Simulated budget utilization · cumulative spend in scaled units</p>
        <ul className="comparison-list">{campaigns.map(id => {
          const row = pacing(rows, [id], f.from, f.to);
          return <li key={id}><Link className="workspace-link" href={href("/pacing", { ...f, campaign: id })}>{campaignLabel(id)}</Link>
            {row.used === null ? <span>Unavailable</span> : <progress className="pacing-progress" max={100} value={Math.min(row.used, 100)} aria-label={`Budget utilization for ${campaignLabel(id)}`} aria-valuetext={`${fmt(row.used, 1)} percent`} />}
            <strong>{fmt(row.cumulative)}</strong></li>;
        })}</ul>
      </section>}
      {campaigns.length > 1 && (
        <details className="panel evidence-disclosure mt-6 overflow-x-auto">
          <summary>Campaign budget details</summary>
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
