import { campaignLabel, fmt, href } from "@/lib/metrics";
import { batchMessages, causeStatement, formatChangeNumber, type Change, type ChangeEvidence } from "@/lib/changes";

import { percentageChange, type DisplayChangesState } from "@/lib/changes-preview";

const emptyStates = {
  insufficient_history: { title: "Insufficient baseline", detail: "Scoring requires complete hours and a varying baseline." },
  unconfigured: { title: "Anomaly service not configured", detail: "" },
  error: { title: "Anomaly service unavailable", detail: "Reload to retry." },
  empty: { title: "No published anomalies for these filters", detail: "Detection status is unknown." },
};
export function ChangeProvenance({ item }: { item: Change }) {
  return <ul className="mt-2 flex flex-wrap gap-x-4 text-sm text-slate-600" aria-label="Published anomaly provenance">
    <li>Generator {item.model ?? item.provider}</li>
    {item.judge && <li>Judge {item.judge}</li>}
    {item.generatedAt && <li>Generated <time dateTime={item.generatedAt}>{item.generatedAt}</time></li>}
  </ul>;
}
export function ChangeSqlEvidence({ evidence: e }: { evidence: ChangeEvidence }) {
  return <details className="mt-3">
            <summary className="cursor-pointer text-sm font-semibold text-blue-700">SQL evidence</summary>
            <pre className="mt-2 overflow-auto text-xs"><code>{`SELECT event_date, event_hour, ${e.metric}
FROM public.hourly_campaign_metrics
WHERE advertiser_id = $1
  AND event_date + make_interval(hours => event_hour) BETWEEN $2 AND $3
ORDER BY event_date, event_hour;`}</code></pre>
            <p className="text-xs">Parameters {e.advertiser_id} · {e.baseline_window[0]} through {e.observation_timestamp}. The final row is the observation.</p>
          </details>;
}
export default function ChangesPanel({ state }: { state: DisplayChangesState }) {
  const preview = !!state.preview;
  const diagnostics = state.preview && <details className="panel mt-5"><summary className="cursor-pointer font-semibold">Coverage &amp; baseline diagnostics</summary><p className="mt-3 text-sm">Selected hourly metric observations: {fmt(state.preview.samples)}. Diagnostic counts do not have a direction because no anomaly score was established.</p><dl className="mt-3 grid gap-3 sm:grid-cols-2">{Object.entries(state.preview.diagnostics).map(([name, count]) => <div key={name}><dt>{name.replaceAll("_", " ")}</dt><dd>{fmt(count)}</dd></div>)}</dl></details>;
  const batch = !preview && state.batchStatus && <p className="panel mb-4" role="status">{batchMessages[state.batchStatus]}</p>;
  if (state.status !== "ready") {
    const message = preview && state.status === "empty" ? { title: "No synthetic alerts for this selection", detail: "No fixture anomaly matches these filters. This is a synthetic preview and says nothing about live campaigns." } : emptyStates[state.status];
    return <>{batch}<section className="panel" role={state.status === "error" ? "alert" : "status"}>
      <h2 className="text-xl font-semibold">{message.title}</h2>
      {message.detail && !state.batchStatus && <p className="mt-2 text-slate-600">{message.detail}</p>}
    </section>{diagnostics}</>;
  }
  return <>
    {batch}
    <p className="investigation-note">{fmt(state.items.length)} {preview ? "synthetic alerts" : "published alerts"}</p>
    {state.omitted > 0 && <p role="status" className="mb-4 text-sm text-amber-800">Unvalidated records omitted.</p>}
    {state.limited && <p role="status" className="mb-4 text-sm text-slate-600">Latest 100 alerts. Narrow the filters for earlier results.</p>}
    <section aria-label="Published anomaly explanations" className="space-y-5">
      {state.items.map(item => {
        const e = item.evidence;
        const metric = e.metric.charAt(0).toUpperCase() + e.metric.slice(1);
        return <article key={item.id} id={`anomaly-${encodeURIComponent(item.id)}`} className="panel anomaly-card">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><p className="text-sm text-slate-500">{campaignLabel(e.advertiser_id)} · <time dateTime={e.observation_timestamp}>{e.observation_timestamp.slice(0, 10)} at {e.observation_timestamp.slice(11, 16)}</time></p>
              <h2 className="mt-1 text-xl font-semibold">{metric} {e.direction} baseline</h2></div>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${e.direction === "above" ? "bg-amber-50 text-amber-800" : "bg-blue-50 text-blue-800"}`}>{preview ? "Synthetic statistical alert" : "Validated change"}</span>
          </div>
          {item.provider !== "deterministic" && <ChangeProvenance item={item} />}
          {preview && <p className="mt-3 text-xs font-semibold text-amber-800">Deterministic statistical description · not AI-generated</p>}
          <dl className="mt-4 grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-3">
            {[["Observed", e.observed_value], ["Baseline mean", e.baseline_mean], ["Z-score", e.z_score]].map(([label, value]) => <div key={String(label)}><dt className="text-sm text-slate-500">{label}</dt><dd className="mt-1 text-xl font-semibold">{formatChangeNumber(value as number)}</dd></div>)}
          </dl>
          <p className="mt-3 text-sm text-slate-600">Change from baseline: {percentageChange(e.observed_value, e.baseline_mean)}</p>
          <details className="mt-4 border-t border-slate-100 pt-4">
            <summary className="cursor-pointer text-sm font-semibold text-blue-700">Baseline and validation</summary>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              {[["Baseline starts", e.baseline_window[0].replace("T", " ")], ["Baseline ends (exclusive)", e.baseline_window[1].replace("T", " ")],
                ["Prior hourly observations", formatChangeNumber(e.baseline_sample_count)], ["Sample standard deviation", formatChangeNumber(e.baseline_stddev)],
                ["Method", item.provider === "deterministic" ? "Deterministic statistics (no AI calls)" : item.provider], ["Generation rounds", item.attempts]].map(([label, value]) => <div key={label}><dt className="text-slate-500">{label}</dt><dd>{value}</dd></div>)}
            </dl>
            <p className="mt-4 text-sm text-slate-600">{causeStatement} This score describes deviation, not statistical significance. Only prior observations from the same advertiser are compared. Missing hours are never filled with zero.</p>
          </details>
          {!preview && <>
            <a className="workspace-link" href={href("/", { campaign: e.advertiser_id, from: e.observation_timestamp.slice(0, 10), to: e.observation_timestamp.slice(0, 10) }) + "#hourly"}>Inspect affected day</a>
            <ChangeSqlEvidence evidence={e} />
          </>}
        </article>;
      })}
    </section>
    {diagnostics}
    <p className="mt-5 text-xs text-slate-500">{preview ? "Source: deterministic synthetic hourly observations; not live campaign data." : "Published hourly anomalies only."} Recorded-hour timezone is unconfirmed.</p>
  </>;
}
