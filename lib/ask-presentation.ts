import { campaignLabel, fmt, percent } from "./metrics.ts";

/** Presentation only: accepts the approved canonical answer; never judges claims. */
export type AnswerItem = { label: string; value: string; note?: string; evidence?: number; row?: number };
export const askCpaNote = "CPA eligibility unverified";

export function isCpaColumn(column: string) {
  return /(?:^|_)(?:cpa|cost_per_conversion)(?:_|$)/.test(column);
}

export function metricLabel(column: string): string {
  const metrics: Record<string, string> = {
    clicks: "Clicks", impressions: "Impressions", conversions: "Conversions",
    recorded_cost: "Recorded cost (scaled units)", ctr_percent: "CTR",
    avg_bid: "Average bid (raw price units)", avg_paid: "Average paid price (raw price units)",
    advertiser_id: "Campaign", event_date: "Date", event_hour: "Recorded hour",
    paying_above_bid_rows: "Prices above bid", unusable_paying_price_rows: "Unusable paying prices",
  };
  if (isCtrColumn(column)) return "CTR";
  if (isCpaColumn(column)) return "CPA";
  if (metrics[column]) return metrics[column];
  for (const metric of ["clicks", "impressions", "conversions", "recorded_cost"]) {
    const label = metrics[metric];
    if ([`sum_${metric}`, `total_${metric}`, `${metric}_total`].includes(column)) return `Total ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
    if (column === `avg_${metric}`) return `Average ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
  }
  return column.replaceAll("_", " ").replace(/^./, c => c.toUpperCase());
}
export function formatExactValue(value: string): string {
  // Group digits as strings; never coerce BIGINT/Decimal through floating point.
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(value)) return value;
  const [integer, decimal] = value.split(".");
  return integer.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (decimal === undefined ? "" : `.${decimal}`);
}
export function isCtrColumn(column: string): boolean {
  return column === "ctr" || column === "ctr_percent";
}

export function formatMetricValue(column: string, value: string): string {
  // Query evidence does not certify complete campaign-day cost coverage.
  if (isCpaColumn(column)) return "—";
  if (column === "advertiser_id") return campaignLabel(value);
  if (column === "event_hour" && /^\d{1,2}$/.test(value)) return `${value.padStart(2, "0")}:00`;
  if (!/^[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(value)) return value;

  const number = Number(value);
  if (isCtrColumn(column)) return Number.isFinite(number) ? percent(number) : value;
  if (column.includes("recorded_cost") && /^[+-]?\d+(?:\.\d+)?$/.test(value)) {
    // Round display units without losing any digits in a database decimal.
    const [integer, fraction] = value.replace(/^[+-]/, "").split(".");
    const rounded = BigInt(integer) + BigInt(fraction && fraction[0] >= "5" ? 1 : 0);
    return formatExactValue(`${value.startsWith("-") && rounded !== BigInt(0) ? "-" : ""}${rounded}`);
  }
  if (column.includes("recorded_cost") && Number.isFinite(number)) return fmt(number);
  if (Number.isFinite(number) && ["avg_bid", "avg_paid", "cpc", "cpm"].includes(column)) return fmt(number, 1);
  return formatExactValue(value);
}

export function answerItems(answer: string, includeReferences = false): AnswerItem[] | null {
  const text = answer.replace(/; Results may be incomplete at the row limit\.$/, "");
  const parts = text.split("; ");
  if (!parts.length || parts.length > 10) return null;
  const items: AnswerItem[] = [];
  for (const part of parts) {
    const match = /^([a-z_][a-z0-9_]{0,62}) = ([+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\d{4}-\d{2}-\d{2}) \(evidence ([1-5]), row ([1-9]\d{0,3})\)$/.exec(part);
    if (!match) return null;
    items.push({ label: metricLabel(match[1]), value: formatMetricValue(match[1], match[2]),
      ...(isCpaColumn(match[1]) ? { note: askCpaNote } : {}),
      ...(includeReferences ? { evidence: Number(match[3]), row: Number(match[4]) } : {}) });
  }
  return items;
}
