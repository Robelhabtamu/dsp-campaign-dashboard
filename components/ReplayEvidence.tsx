import { replayAuctionMetrics, type ReplayAuctionRow } from "@/lib/auction";
import snapshot from "@/data/week4.json";
import { campaignLabel, days, fmt, href, percent, type Filters } from "@/lib/metrics";

type Replay = {
  date: string;
  status: string;
  reconciliation: string;
  rows_by_step?: Record<string, object> | null;
  run_id?: string | null;
  stage?: string | null;
  error_type?: string | null;
  duration_seconds?: number | null;
  validation?: Record<string, string> | null;
  above_bid_payments: number | null;
  last_success: string | null;
  logs: Record<string, { input_rows: number; selected_rows?: number; invalid_event_rows?: number; daily_rows?: number; missing_hours?: number[] }>;
  auction: {
    input_rows: number;
    missing_hours?: number[];
    rows: ReplayAuctionRow[];
  } | null;
};
const replays: Replay[] = snapshot.replays;
const loadTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Addis_Ababa",
});

export function AuctionEvidence({ selection, exchange }: { selection: Filters; exchange?: string }) {
  const source = replays.filter(r => r.auction);
  const selected = source.filter(r => r.date >= selection.from && r.date <= selection.to);
  const complete = days(selection.from, selection.to).every(date =>
    selected.some(day => day.date === date && day.auction?.missing_hours?.length === 0));
  const latest = selected.map(day => day.last_success).filter(Boolean).sort().at(-1);
  const rows = replayAuctionMetrics(selected.flatMap(day => day.auction?.rows ?? []).filter(row =>
    (selection.campaign === "all" || selection.campaign === row.advertiser) && (!exchange || row.exchange === exchange)));
  const maxPrice = Math.max(0, ...rows.flatMap(row => [row.averageBid ?? 0, row.averagePaid ?? 0]));
  return <section className="panel mt-6">
    <h2 className="text-xl font-semibold">Auction health by campaign and exchange</h2>
    <p className="my-3 text-sm text-slate-600">Win rate divides matched distinct winning bids by all distinct logged bids. The calculation sums daily counts within each campaign and exchange. Price means weight each day by its usable winning-impression price counts and use raw dataset units.</p>
    <p className="my-3 text-sm text-slate-600">Static replay snapshot · source dates {source[0]?.date} to {source.at(-1)?.date}. Latest successful replay in this selection {latest ? <time dateTime={latest}>{loadTime.format(new Date(latest))} Addis Ababa</time> : "unavailable"}.</p>
    {rows.length ? <>
      <p className="my-3 text-sm text-slate-600">Replay coverage in this selection · {selected.map(r => r.date).join(", ")}. A rate is unavailable when a day lacks bid coverage, an observed win cannot be matched, or the bid denominator is zero. A 0% rate indicates positive bid coverage with no observed wins.</p>
      <ul className="auction-comparison">{rows.map(row => {
        const target = new URL(href("/auction", { ...selection, campaign: row.campaign }), "https://dashboard.invalid");
        target.searchParams.set("exchange", row.exchange);
        return <li key={`${row.campaign}/${row.exchange}`}>
          <a className="workspace-link" href={target.pathname + target.search + "#price-quality"}>{campaignLabel(row.campaign)} · Exchange {row.exchange}</a>
          <div className="auction-price-bars">
            {[["Average bid", row.averageBid], ["Average paid", row.averagePaid]].map(([label, value]) => {
              const amount = typeof value === "number" ? value : null;
              return <div key={label}><span>{label}</span><span aria-hidden="true" className="comparison-track"><span style={{width: `${maxPrice && amount !== null ? amount / maxPrice * 100 : 0}%`}} /></span><strong>{fmt(amount, 1)}</strong></div>;
            })}
          </div>
          <p>Matched win rate: <strong>{percent(complete ? row.winRate : null, 1)}</strong></p>
        </li>;
      })}</ul>
      <details className="evidence-disclosure mt-4"><summary>Exact exchange evidence</summary><div className="table-scroll" tabIndex={0} role="region" aria-label="Exchange evidence table">
      <table>
        <thead><tr>{["Campaign", "Exchange", "Bids", "Win rate", "Average bid (raw units)", "Average paid (raw units)"].map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{rows.map(row => <tr key={`${row.campaign}-${row.exchange}`}>
          <th scope="row">{campaignLabel(row.campaign)}</th><td>{row.exchange}</td>
          <td>{fmt(row.bidRequests)}</td><td>{percent(complete ? row.winRate : null, 1)}</td>
          <td>{fmt(row.averageBid, 1)}</td><td>{fmt(row.averagePaid, 1)}</td>
        </tr>)}</tbody>
      </table>
      </div></details>
    </> : <p role="status">No replayed bids for this selection.</p>}
  </section>;
}

function selectedReplay(selection: Filters) {
  return replays.filter(day => day.date >= selection.from && day.date <= selection.to);
}

export function ReplayHealthSummary({ selection }: { selection: Filters }) {
  const selected = selectedReplay(selection);
  const expected = days(selection.from, selection.to).length;
  const reconciled = selected.filter(day => day.reconciliation === "passed").length;
  const exported = snapshot.monitoring.exported_at;
  return (
    <section className="panel overview-health" aria-labelledby="overview-health-title">
      <h2 id="overview-health-title">Data health</h2>
      <p className="overview-health-source">Historical replay · all campaigns</p>
      {selected.length ? (
        <p className="overview-health-result" data-state={reconciled === expected ? "complete" : "incomplete"}>
          <strong>{reconciled}/{expected}</strong> days reconciled
        </p>
      ) : <p role="status">Replay evidence is unavailable for these dates.</p>}
      {exported && <p className="overview-health-source">
        Exported <time dateTime={exported}>{loadTime.format(new Date(exported))}</time> Addis Ababa
      </p>}
      <a className="workspace-link" href={href("/data-health", selection)}>Inspect replay evidence</a>
    </section>
  );
}

export function DataHealth({ selection }: { selection: Filters }) {
  const selected = selectedReplay(selection);
  const last = selected.map(r => r.last_success).filter(Boolean).sort().at(-1);
  const exported = snapshot.monitoring.exported_at;
  return <section className="panel mt-6 overflow-x-auto">
    <h2 className="text-xl font-semibold">Data health</h2>
    <p className="mt-2 text-sm text-slate-600">Static historical replay evidence across all campaigns. Replay loads isolated local DuckDB snapshots. The campaign KPI cards read Neon Postgres. Latest successful local load in this selection {last ? <time dateTime={last}>{loadTime.format(new Date(last))} Addis Ababa</time> : "unavailable"}. {exported && <>Exported <time dateTime={exported}>{loadTime.format(new Date(exported))} Addis Ababa</time>.</>}</p>
    <p className="mt-2 text-sm text-slate-600">An unobserved impression hour fails coverage. Click and conversion hours with no recorded events can occur in a valid partition. Those hours alone cannot establish source completeness.</p>
    {selected.length ? selected.map(day => <details key={day.date} className="mt-4" open={selected.length === 1 || day.status !== "passed"}>
      <summary className="cursor-pointer font-semibold">{day.date} · {day.status === "reused" ? "Validated load reused" : day.status}</summary>
      <p className="my-2 text-sm">Latest successful local load for this source date {day.last_success ? <time dateTime={day.last_success}>{loadTime.format(new Date(day.last_success))} Addis Ababa</time> : "unavailable"}.</p>
      {day.run_id && <p className="my-2 text-sm">Attempt {day.run_id}{day.duration_seconds != null && ` · ${fmt(day.duration_seconds, 1)} seconds`}{day.error_type && ` · ${day.stage ?? "Unknown stage"} · ${day.error_type}`}</p>}
      {day.validation && <p className="my-2 text-sm">Checks {Object.entries(day.validation).map(([name, status]) => `${name.replaceAll("_", " ")}: ${status}`).join(" · ")}</p>}
      <p className="my-2 text-sm">Hourly and daily reconciliation {day.reconciliation ?? "Unavailable"}. Above-bid payments {fmt(day.above_bid_payments)}.</p>
      <table>
        <thead><tr>{["Log", "Source rows", "Selected rows or distinct bids", "Invalid required events", "Modeled events", "Hours without eligible records"].map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{(["imp", "clk", "conv"] as const).map(log => {
          const row = day.logs?.[log];
          return <tr key={log}>
            <th scope="row">{{ imp: "Impressions", clk: "Clicks", conv: "Conversions" }[log]}</th>
            <td>{fmt(row?.input_rows ?? null)}</td><td>{fmt(row?.selected_rows ?? null)}</td>
            <td>{fmt(row?.invalid_event_rows ?? null)}</td><td>{fmt(row?.daily_rows ?? null)}</td>
            <td>{row?.missing_hours?.length ? row.missing_hours.map(h => String(h).padStart(2, "0")).join(", ") : row?.missing_hours ? "None" : "Unavailable"}</td>
          </tr>;
        })}{day.auction && <tr><th scope="row">Bids</th><td>{fmt(day.auction.input_rows)}</td><td>{fmt(day.auction.rows.reduce((n, row) => n + row.bid_requests, 0))}</td><td>Unavailable</td><td>Unavailable</td><td>{day.auction.missing_hours?.length ? day.auction.missing_hours.join(", ") : day.auction.missing_hours ? "None" : "Unavailable"}</td></tr>}</tbody>
      </table>
    </details>) : <p className="mt-3" role="status">No replay evidence for this date range.</p>}
  </section>;
}

type OperationalSummary = {
  source: string; from: string; to: string; exported_at: string;
  outputs: number; ask_requests: number; judge_decisions: number;
  judge_pass_rate: number | null; withheld_rate: number | null; fallback_rate: number | null;
  completed_calls: number; unfinished_calls: number; provider_failure_rate: number | null;
  provider_latency: { samples: number; mean_ms: number | null; p95_ms: number | null };
  ask_response_latency: { samples: number; mean_ms: number | null; p95_ms: number | null };
  by_provider: { feature: string; provider: string; calls: number }[];
};

function OperationalEvidence({ summary }: { summary: OperationalSummary | null }) {
  const rate = (value: number | null) => value === null ? "Unavailable" : percent(value * 100, 1);
  const latency = (value: OperationalSummary["provider_latency"]) =>
    value.samples ? `${fmt(value.mean_ms, 1)} ms mean · ${fmt(value.p95_ms, 1)} ms p95 · ${fmt(value.samples)} samples` : "Unavailable";
  return <section className="panel mt-6" aria-label="AI operational monitoring">
    <h2 className="text-xl font-semibold">AI operational monitoring</h2>
    {summary ? <>
      <p className="mt-2 text-sm">{summary.source}. Completed parent records from {summary.from} inclusive through {summary.to} exclusive. Static export {summary.exported_at}.</p>
      <p className="mt-2 text-sm">{fmt(summary.outputs)} work items, including {fmt(summary.ask_requests)} Ask requests. {fmt(summary.completed_calls)} completed provider calls and {fmt(summary.unfinished_calls)} unfinished call records in the extract.</p>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2">{[
        ["Judge pass rate", rate(summary.judge_pass_rate) + ` · ${fmt(summary.judge_decisions)} decisions`],
        ["Withheld work-item rate", rate(summary.withheld_rate)],
        ["Work-item fallback rate", rate(summary.fallback_rate)],
        ["Provider failure rate", rate(summary.provider_failure_rate)],
        ["Provider-call latency", latency(summary.provider_latency)],
        ["Ask agent response latency", latency(summary.ask_response_latency)],
      ].map(([label, value]) => <div key={label}><dt className="font-semibold">{label}</dt><dd>{value}</dd></div>)}</dl>
      {!!summary.by_provider.length && <table className="mt-3">
        <caption>Completed calls by feature and provider</caption>
        <thead><tr><th scope="col">Feature</th><th scope="col">Provider</th><th scope="col">Calls</th></tr></thead>
        <tbody>{summary.by_provider.map(row => <tr key={`${row.feature}/${row.provider}`}>
          <th scope="row">{row.feature.replaceAll("_", " ")}</th><td>{row.provider}</td><td>{fmt(row.calls)}</td>
        </tr>)}</tbody>
      </table>}
    </> : <p className="mt-2 text-sm" role="status">Unavailable. This dashboard snapshot has no authorized operational extract for a stated time window.</p>}
  </section>;
}

export function EvaluationEvidence() {
  const e = snapshot.evaluation;
  const trend: { date: string; requests: number; judge_decisions: number; judge_pass_rate: number | null;
    withheld_rate: number | null; fallback_rate: number | null }[] = e.by_day;
  const rate = (value: number | null) => value === null ? "Unavailable" : percent(value * 100, 1);
  const withheld = e.offline_outcomes?.withheld;
  const offlinePassRate = e.offline_cases ? rate(e.offline_passed / e.offline_cases) : "Unavailable";
  return <><section className="panel mt-6">
    <h2 className="text-xl font-semibold">Offline AI evaluation</h2>
    <p className="mt-2 text-sm text-slate-600">
      Scripted Ask agent checks using synthetic SQLite evidence.
      {e.offline_run_date && <> Last verified <time dateTime={e.offline_run_date}>{e.offline_run_date}</time>.</>}
      {" "}Live model quality and PostgreSQL permissions are outside this evaluation.
    </p>
    <dl className="mt-3 grid gap-3 sm:grid-cols-2">
      {[
        ["Scripted offline pass rate", `${offlinePassRate} · ${e.offline_passed}/${e.offline_cases} cases passed`],
        ["Scripted withholding", withheld == null || !e.offline_cases ? "Unavailable" : `${withheld}/${e.offline_cases} cases · ${rate(withheld / e.offline_cases)}`],
        ["Scripted Promptfoo CLI pass rate", e.promptfoo_pass_rate === null ? "Unavailable · no CLI run recorded" : rate(e.promptfoo_pass_rate)],
        ["Human–Cohere agreement", e.judge_agreement === null ? `Unavailable · ${e.human_labels}/${e.required_labels} human labels · ${e.live_judge_verdicts}/${e.required_labels} live judge verdicts` : rate(e.judge_agreement)],
      ].map(([label, value]) => <div key={label}><dt className="font-semibold">{label}</dt><dd>{value}</dd></div>)}
    </dl>
    <p className="mt-3 text-sm text-slate-600">Withholding measures outcomes in a deliberately constructed test suite.</p>
  </section>
    <OperationalEvidence summary={snapshot.operational} />
    {!snapshot.operational && trend.length > 0 && <section className="panel mt-6">
      <h2 className="text-xl font-semibold">Earlier Ask-only telemetry</h2>
      <p>Static extract · {e.log_window}</p>
      <table className="mt-3">
      <caption className="text-left text-sm">Ask outcomes by Addis Ababa date. Judge pass requires local claim validation and model approval.</caption>
      <thead><tr>{["Date", "Requests", "Judge decisions", "Judge pass", "Withheld", "Fallback"].map(label =>
        <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{trend.map(day => <tr key={day.date}>
        <th scope="row">{day.date}</th><td>{fmt(day.requests)}</td><td>{fmt(day.judge_decisions)}</td>
        <td>{rate(day.judge_pass_rate)}</td><td>{rate(day.withheld_rate)}</td><td>{rate(day.fallback_rate)}</td>
      </tr>)}</tbody>
    </table></section>}
  </>;
}
