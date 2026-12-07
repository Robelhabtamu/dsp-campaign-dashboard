import snapshot from "@/data/linked-ctr.json";
import { linkedCtrAssumption, linkedCtrDefinition } from "@/lib/linked-ctr";
import { cpaMinimum, ctrComparisonMinimum, ctrDefinition, fmt } from "@/lib/metrics";

const definitions = [
  ["Event CTR", ctrDefinition + ` Comparisons require ${fmt(ctrComparisonMinimum)} impressions. No binomial interval applies.`],
  ["Impression-linked CTR", linkedCtrDefinition],
  ["Clicks", "Distinct eligible click events by recorded date."],
  ["Conversions", "Distinct eligible conversion events by recorded date. Conversions can include actions other than purchases."],
  ["Cost per click (CPC)", "Recorded spend ÷ eligible clicks. Requires complete costs and at least one click.", "cpc"],
  ["Cost per 1,000 views (CPM)", "Recorded spend × 1,000 ÷ eligible impressions. Requires complete costs and at least one impression.", "cpm"],
  ["Cost per conversion (CPA)", `Recorded spend divided by conversion events. Requires complete costs and at least ${cpaMinimum} conversions.`, "cpa"],
  ["Prices above bid", "Impression records with a usable paid price above the bid. Flagged prices remain included in recorded spend.", "above-bid"],
  ["Win rate", "Distinct bids with an observed impression divided by distinct logged bids in the same campaign, exchange and day. Coverage must reconcile for the rate to appear."],
  ["Price units", "Mean bid and paid prices use raw units from usable winning-impression prices. Recorded spend uses total usable paid prices ÷ 1,000."],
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
      <p className="mt-2">Event-date totals use each event’s recorded date and hour, including unmatched and ambiguous events. Impression-date attribution assigns eligible linked clicks to the impression date.</p>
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
      </table></div><p className="mt-3">Chronological audit: 73 ambiguous clicks, five ambiguous conversions, and 655 clicks with only later candidate impressions. The key-level audit found {fmt(snapshot.attribution.clicked_bid_linkage.ambiguous_impression_records)} clicked bid keys matching multiple distinct impressions, all on a single possible date per click.</p></details>
      <h3 className="mt-6 font-semibold">Impression-linked CTR cohort</h3>
      <p className="mt-2">The cohort uses each known user ID’s earliest eligible impression across campaigns after deduplication. Eligibility requires a unique advertiser and bid ID and 24 hours of follow-up. June 12 lacks full follow-up. Clicks must match advertiser and bid ID and fall in the 24-hour window starting at the impression. Repeat clicks count once.</p>
      <p className="mt-2">Linked CTR is descriptive and requires complete snapshot coverage and eligible impressions.</p>
      <p className="mt-2">{linkedCtrAssumption}</p>
      <p className="mt-2"><a className="text-blue-700 underline" href="https://contest.ipinyou.com/ipinyou-dataset.pdf#page=4">Campaign industry labels in the iPinYou dataset paper</a></p>
    </section>
  </main>;
}
