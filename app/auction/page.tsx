import Link from "next/link";
import snapshot from "@/data/week4.json";
import { Suspense } from "react";
import { auctionRows } from "@/lib/data";
import { auctionMetrics } from "@/lib/auction";
import { campaignLabel, filters, fmt, href, ids, type Params } from "@/lib/metrics";
import Filters from "@/components/Filters";
import { AuctionEvidence } from "@/components/ReplayEvidence";


async function Auction({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const rows = await auctionRows();
  const f = filters(params, [...new Set(rows.map((r) => r.date))].sort());
  const exchanges = [...new Set(snapshot.replays.flatMap(day => day.auction?.rows.map(row => row.exchange) ?? []))].sort();
  const exchange = typeof params.exchange === "string" && exchanges.includes(params.exchange) ? params.exchange : undefined;
  const heading = <>
    <Link href={href("/", f)} className="workspace-link">← Campaign overview</Link>
    <h1 className="text-3xl font-bold">Auction Analysis</h1>
    <Filters route="/auction" value={f} dates={[...new Set(rows.map((r) => r.date))].sort()} extra={<label>Replay exchange<select aria-label="Replay exchange" name="exchange" defaultValue={exchange ?? ""}><option value="">All exchanges</option>{exchanges.map(id => <option key={id}>{id}</option>)}</select></label>} />
  </>;
  if (!rows.length) return <>{heading}<p role="status" className="panel">No auction data for this period.</p></>;
  if (f.error) return heading;
  const campaigns = f.campaign === "all" ? ids : [f.campaign];
  const t = auctionMetrics(rows, campaigns, f.from, f.to);
  const selected = rows.filter((r) => campaigns.includes(r.advertiser_id) && r.date >= f.from && r.date <= f.to);
  const validPrice = (v: number | null) => v !== null && Number.isFinite(v) && v >= 0 ? fmt(v, 1) : "Unavailable";
  return <>
    {heading}
    {!t.complete && <p role="status" className="panel mb-5 text-amber-800">Missing or duplicate campaign records. Totals are unavailable.</p>}
    {t.complete && !t.costComplete && <p role="status" className="panel mb-5 text-amber-800">Incomplete price coverage. Recorded cost is unavailable.</p>}
    {params.exchange && !exchange && <p className="workspace-status" role="alert">Exchange unavailable. Showing all exchanges.</p>}
    <section className="panel attention-panel" id="price-quality">
      <h2>Price quality</h2>
      <p className="investigation-note">All exchanges · usable above-bid prices included in spend</p>
      <dl className="summary-strip">
        <div><dt>Prices above bid</dt><dd>{fmt(t.priceFlags)}</dd></div>
        <div><dt>Above-bid share</dt><dd>{t.aboveBidPercent === null ? "Unavailable" : `${fmt(t.aboveBidPercent, 1)}%`}</dd></div>
        <div><dt>Unusable paying prices</dt><dd>{fmt(t.unusablePrices)}</dd></div>
        <div><dt>Mean paid · raw units</dt><dd>{fmt(t.avgPaid, 1)}</dd></div>
      </dl>
    </section>
    <p className="investigation-note">{fmt(t.cost)} scaled units spent · {fmt(t.impressions)} impressions</p>
    <AuctionEvidence selection={f} exchange={exchange} />
    <details className="panel evidence-disclosure mt-6 overflow-x-auto">
      <summary>Daily price records</summary>
      <p className="mb-4 text-sm text-slate-600">Mean bid and paid prices exclude invalid values independently. Daily records lack the denominators for a pooled bid mean or paid-to-bid comparison.</p>
      <table>
        <caption className="mb-3 text-left text-sm text-slate-500">Observed daily records. Missing dates are omitted.</caption>
        <thead><tr>{["Date", "Campaign", "Impressions", "Mean bid (raw units)", "Mean paid (raw units)", "Cost (scaled units)", "Unusable paid", "Above bid"].map((h) => <th scope="col" key={h}>{h}</th>)}</tr></thead>
        <tbody>{selected.map((r, i) => {
          const day = auctionMetrics([r], [r.advertiser_id], r.date, r.date);
          return <tr key={`${r.date}-${r.advertiser_id}-${i}`}>
            <th scope="row">{r.date}</th><td>{campaignLabel(r.advertiser_id)}</td>
            <td>{fmt(day.impressions)}</td><td>{r.impressions !== null && r.impressions > 0 ? validPrice(r.avgBid) : "Unavailable"}</td>
            <td>{fmt(day.avgPaid, 1)}</td><td>{fmt(day.cost)}</td>
            <td>{fmt(day.unusablePrices)}</td><td>{fmt(day.priceFlags)}</td>
          </tr>;
        })}</tbody>
      </table>
    </details>
    <details className="panel mt-4 evidence-disclosure">
      <summary>Pricing limitations</summary>
      <p className="investigation-note">Daily prices come from recorded impressions. Exchange comparisons use historical bid logs. Bid and paid differences do not establish savings or a bidding effect. Revenue, profit and ROI are unavailable.</p>
    </details>
  </>;
}

export default function Page({ searchParams }: { searchParams: Promise<Params> }) {
  return <main className="dashboard"><Suspense fallback={<p role="status">Loading auction analysis…</p>}><Auction searchParams={searchParams} /></Suspense></main>;
}
