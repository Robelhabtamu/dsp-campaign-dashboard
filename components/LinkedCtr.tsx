import Link from "next/link";
import snapshot from "@/data/linked-ctr.json";
import { linkedCtr, linkedCtrAssumption, linkedCtrDefinition } from "@/lib/linked-ctr";
import { fmt, percent, type Filters } from "@/lib/metrics";

export default function LinkedCtr({ selection }: { selection: Filters }) {
  const result = linkedCtr(snapshot.rows, selection);
  const lastCohortDate = snapshot.rows.filter(row => row.trials > 0).at(-1)?.date;
  return <section className="panel mt-6" aria-labelledby="linked-ctr-title">
    <h2 id="linked-ctr-title" className="text-xl font-semibold">Impression-linked CTR</h2>
    <p className="mt-2 text-sm">Eligible impressions with a linked click within 24 hours.</p>
    {result?.interval ? <>
      <p className="mt-3 text-2xl font-semibold">{percent(result.interval.rate)}</p>
      <p className="mt-1">95% Wilson interval {percent(result.interval.low)} to {percent(result.interval.high)}.</p>
      <p className="mt-1 text-sm">{fmt(result.clicked)} clicked index impressions out of {fmt(result.trials)} eligible index impressions.</p>
    </> : <p className="mt-3" role="status">{result ? "No eligible impressions with 24 hours of follow-up." : "Incomplete cohort coverage for these dates."}</p>}
    <p className="mt-2 text-sm text-slate-600">Impressions {snapshot.from} to {lastCohortDate} · clicks through {snapshot.to}</p>
    <details className="evidence-disclosure copy-disclosure">
      <summary>Cohort and interval assumptions</summary>
      <p>{linkedCtrDefinition} Each known ID contributes its earliest eligible impression across the full snapshot. Filters select from that fixed cohort.</p>
      <p>{linkedCtrAssumption}</p>
    </details>
    <Link className="mt-2 inline-block text-blue-700 underline" href="/definitions#attribution">Attribution audit and cohort eligibility</Link>
  </section>;
}
