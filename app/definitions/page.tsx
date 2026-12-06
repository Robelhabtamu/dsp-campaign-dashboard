import snapshot from "@/data/linked-ctr.json";
import { linkedCtrAssumption, linkedCtrDefinition } from "@/lib/linked-ctr";
import { cpaMinimum, ctrComparisonMinimum, ctrDefinition, fmt } from "@/lib/metrics";

const definitions = [
  ["Event CTR", ctrDefinition + " The dashboard divides total clicks by total impressions over the selected recorded dates. CTR comparison tables require " + fmt(ctrComparisonMinimum) + " impressions per row. Repeat clicks and cross-day events make a binomial confidence interval inappropriate for this event rate."],
  ["Impression-linked CTR", linkedCtrDefinition],
  ["Clicks", "Each distinct eligible click record counts on its recorded date. Exact duplicate records count once."],
  ["Conversions", "Each distinct eligible conversion event counts on its recorded date. A conversion can represent an action other than a purchase."],
  ["Cost per click (CPC)", "Recorded spend divided by eligible click events. Requires complete costs and at least one click.", "cpc"],
  ["Cost per 1,000 views (CPM)", "Recorded spend multiplied by 1,000 and divided by eligible impression events. Requires complete costs and at least one impression.", "cpm"],
  ["Cost per conversion (CPA)", `Recorded spend divided by conversion events. Requires complete prices and at least ${cpaMinimum} conversions to limit sensitivity to single events.`, "cpa"],
  ["Prices above bid", "Impression records with a usable paid price above the bid. Flagged prices remain included in recorded spend.", "above-bid"],
  ["Win rate", "Distinct bids with an observed impression divided by distinct logged bids in the same campaign, exchange and day. Coverage must reconcile for the rate to appear."],
  ["Price units", "Average bid and paid prices use usable winning-impression prices in raw dataset units. Recorded spend sums usable paying prices divided by 1,000. Above-bid payments remain included and flagged."],
];

const topics = [
  { title: "Delivery", key: "delivery", items: [["Impressions", "Count of eligible ad-display events on their recorded dates. Multiple displays to one user can count."]] },
  { title: "Engagement", key: "engagement", items: definitions.slice(0, 3) },
  { title: "Conversion", key: "conversion", items: [definitions[3], definitions[6]] },
  { title: "Spending", key: "spending", items: definitions.slice(4, 6) },
  { title: "Auction", key: "auction", items: definitions.slice(7) },
];

export default function MetricDefinitions() {
  return <main className="dashboard">
    <h1 className="text-3xl font-bold">Metric definitions</h1>
    <nav className="workspace-segments mb-4" aria-label="Definition topics">
      {topics.map(topic => <a key={topic.key} className="workspace-link px-2 py-1" href={`#${topic.key}`}>{topic.title}</a>)}
      <a className="workspace-link px-2 py-1" href="#attribution">Attribution and statistics</a>
      <a className="workspace-link px-2 py-1" href="/data-health">Data quality</a>
    </nav>
    {topics.map(topic => <section key={topic.key} id={topic.key} className="panel mt-3 metric-definition-target">
      <h2 className="text-lg font-semibold">{topic.title}</h2>
      <dl className="mt-3 space-y-3">{topic.items.map(([label, text, anchor]) => <div key={label} id={anchor} className="metric-definition-target">
        <dt className="font-semibold">{label}</dt><dd className="mt-1 text-slate-700">{text}</dd>
      </div>)}</dl>
    </section>)}
    <section id="attribution" className="panel mt-6 overflow-x-auto">
      <h2 className="text-xl font-semibold">Event date and impression date</h2>
      <p className="mt-2">Operational totals use each event’s own recorded date and hour. An impression on June 8 and its click on June 9 contribute to different operational dates. Impression-date attribution assigns an eligible linked click back to June 8. Unmatched and ambiguous events remain in operational totals.</p>
      <details className="evidence-disclosure mt-4"><summary>Exact attribution audit counts</summary><div className="table-scroll">
      <table className="mt-4">
        <caption className="text-left">Advertiser and bid ID date audit, June 6–12, 2013</caption>
        <thead><tr>{["Event", "Eligible", "Same impression date", "Different impression date", "Unmatched", "Multiple possible dates"].map(label =>
          <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{(["clk", "conv"] as const).map(log => {
          const a = snapshot.attribution[log];
          return <tr key={log}><th scope="row">{log === "clk" ? "Click" : "Conversion"}</th>
            {[a.eligible_events, a.same_day, a.different_day, a.unmatched, a.ambiguous_date].map((count, i) =>
              <td key={i}>{fmt(count)}</td>)}</tr>;
        })}</tbody>
      </table></div></details>
      <p className="mt-3">Date matching checks possible dates. Notebook 02’s stricter chronological record audit found 73 ambiguous click events and five ambiguous conversion events. It also found 655 clicks with only later candidate impressions. In a separate key-level audit, {fmt(snapshot.attribution.clicked_bid_linkage.ambiguous_impression_records)} clicked bid keys matched multiple distinct impression records even though no click had multiple possible impression dates.</p>
      <h3 className="mt-6 font-semibold">Impression-linked CTR cohort</h3>
      <p className="mt-2">The historical snapshot removes exact duplicate records. An eligible impression requires a unique advertiser and bid ID across the week, a known recorded user ID, and 24 hours of available follow-up logs. June 12 impressions lack full follow-up and are excluded. Each recorded user ID contributes its earliest eligible impression across all campaigns. A click must match the advertiser and bid ID and occur at or after the impression and before the end of its 24-hour window. Repeated clicks count once. Unmatched, pre-impression, and late clicks cannot mark an impression as clicked.</p>
      <p className="mt-2">The event CTR comparison threshold is {fmt(ctrComparisonMinimum)} impressions. The linked CTR is a descriptive cohort estimate and applies no comparison test. It is unavailable when the snapshot has missing rows or zero eligible impressions.</p>
      <p className="mt-2">{linkedCtrAssumption}</p>
      <p className="mt-2"><a className="text-blue-700 underline" href="https://contest.ipinyou.com/ipinyou-dataset.pdf#page=4">Campaign industry labels in the iPinYou dataset paper</a></p>
    </section>
  </main>;
}
