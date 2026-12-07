import { days, ratio } from "./metrics.ts";

export type AuctionRow = {
  date: string;
  advertiser_id: string;
  impressions: number | null;
  avgBid: number | null;
  avgPaid: number | null;
  cost: number | null;
  unusablePrices: number | null;
  priceFlags: number | null;
};

const count = (n: number | null): n is number =>
  n !== null && Number.isSafeInteger(n) && n >= 0;
const price = (n: number | null): n is number =>
  n !== null && Number.isFinite(n) && n >= 0;

export function auctionMetrics(
  rows: AuctionRow[], campaigns: string[], from: string, to: string,
) {
  const selected = rows.filter((r) => campaigns.includes(r.advertiser_id) && r.date >= from && r.date <= to);
  const keys = new Set(selected.map((r) => `${r.advertiser_id}|${r.date}`));
  const complete = campaigns.length > 0 && days(from, to).length > 0 &&
    keys.size === selected.length && days(from, to).every((day) =>
      campaigns.every((id) => keys.has(`${id}|${day}`)));
  const impressionsValid = complete && selected.every((r) => count(r.impressions));
  const qualityValid = impressionsValid && selected.every((r) =>
    count(r.unusablePrices) && count(r.priceFlags) &&
    r.unusablePrices <= r.impressions! && r.priceFlags <= r.impressions!);
  const impressions = impressionsValid ? selected.reduce((n, r) => n + r.impressions!, 0) : null;
  const unusablePrices = qualityValid ? selected.reduce((n, r) => n + r.unusablePrices!, 0) : null;
  const priceFlags = qualityValid ? selected.reduce((n, r) => n + r.priceFlags!, 0) : null;
  const usablePrices = impressions !== null && unusablePrices !== null ? impressions - unusablePrices : null;
  // avg_paid's exact denominator is recoverable from the mart quality count.
  const paidValid = qualityValid && selected.every((r) =>
    r.impressions! === r.unusablePrices || price(r.avgPaid));
  const avgPaid = paidValid && usablePrices !== null && usablePrices > 0
    ? selected.reduce((n, r) => {
      const usable = r.impressions! - r.unusablePrices!;
      return usable > 0 ? n + r.avgPaid! * usable : n;
    }, 0) / usablePrices
    : null;
  const costComplete = qualityValid && unusablePrices === 0 && selected.every((r) => price(r.cost));
  const cost = costComplete ? selected.reduce((n, r) => n + r.cost!, 0) : null;
  return { complete, impressions, unusablePrices, usablePrices, priceFlags,
    aboveBidPercent: ratio(priceFlags, impressions, 100), avgPaid, cost, costComplete };
}
export type ReplayAuctionRow = {
  advertiser: string;
  exchange: string;
  bid_requests: number;
  matched_wins: number;
  observed_wins: number;
  avg_bid: number | null;
  avg_paid: number | null;
  bid_price_rows: number;
  paid_price_rows: number;
};

export function replayAuctionMetrics(rows: ReplayAuctionRow[]) {
  const groups = new Map<string, ReplayAuctionRow[]>();
  for (const row of rows) {
    const key = `${row.advertiser}/${row.exchange}`;
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, group]) => {
    const bidRequests = group.reduce((sum, row) => sum + row.bid_requests, 0);
    const matches = group.reduce((sum, row) => sum + row.matched_wins, 0);
    const weighted = (price: "avg_bid" | "avg_paid", count: "bid_price_rows" | "paid_price_rows") =>
      group.every(row => Number.isSafeInteger(row[count]) && row[count] >= 0 && (row[count] === 0 || (row[price] !== null && Number.isFinite(row[price]) && row[price] >= 0)))
        ? ratio(group.reduce((sum, row) => row[count] ? sum + row[price]! * row[count] : sum, 0),
          group.reduce((sum, row) => sum + row[count], 0))
        : null;
    return {
      campaign: group[0].advertiser,
      exchange: group[0].exchange,
      bidRequests,
      winRate: group.every(row => count(row.bid_requests) && count(row.matched_wins) &&
        row.matched_wins <= row.bid_requests && row.matched_wins === row.observed_wins) ? ratio(matches, bidRequests, 100) : null,
      averageBid: weighted("avg_bid", "bid_price_rows"),
      averagePaid: weighted("avg_paid", "paid_price_rows"),
    };
  });
}
