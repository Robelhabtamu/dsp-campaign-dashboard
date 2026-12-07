import { campaignBudgets } from "../config/budgets.ts";
export type Params = Record<string, string | string[] | undefined>;
export type Filters = {
  campaign: string;
  from: string;
  to: string;
  error?: string;
};
export type Row = {
  date: string;
  advertiser_id: string;
  impressions: number;
  clicks: number;
  conversions: number;
  cost: number | null;
  unusablePrices: number;
  priceFlags: number;
};
export const ids = Object.keys(campaignBudgets);
const campaignNames: Record<string, string> = {
  "1458": "Campaign A · 1458 · Chinese vertical e-commerce",
  "3358": "Campaign B · 3358 · Software",
  "3386": "Campaign C · 3386 · International e-commerce",
  "3427": "Campaign D · 3427 · Oil",
  "3476": "Campaign E · 3476 · Tires",
};
export const campaignLabel = (id: string) =>
  campaignNames[id] ?? `Campaign ${id}`;
export const ctrDefinition = "Distinct click records per 100 distinct ad-view records, counted on their recorded dates. Repeat clicks count, even when the impression occurred on an earlier date.";
export const ctrComparisonMinimum = 10_000;
export const cpaMinimum = 10;
export const ctrComparisonRule = "Comparisons require 10,000 impressions per group to limit swings from a few clicks.";
export const cpaRule = "CPA requires at least 10 conversions because one event can sharply change the result. It also requires complete costs.";

export function percent(value: number | null, digits = 3) {
  return value === null ? "Unavailable" : `${value.toFixed(digits)}%`;
}

export function comparisonCtr(clicks: number | null, impressions: number | null) {
  return (impressions ?? 0) >= ctrComparisonMinimum ? ratio(clicks, impressions, 100) : null;
}

export function cpa(cost: number | null, conversions: number | null) {
  return (conversions ?? 0) >= cpaMinimum ? ratio(cost, conversions) : null;
}

export const cpaUnit = "Scaled units / conversion";

export function cpaDisplay(cost: number | null, conversions: number | null) {
  const value = cpa(cost, conversions);
  const note = cost === null ? "Incomplete cost data"
    : conversions === null ? "Conversion count unavailable"
    : conversions === 0 ? "No conversions"
    : conversions < cpaMinimum ? `Insufficient conversions (${fmt(conversions)})`
    : cpaUnit;
  return { value, text: value === null ? "—" : fmt(value, 1), note };
}

export function days(from: string, to: string): string[] {
  const result: string[] = [];
  for (
    let time = Date.parse(from + "T00:00:00Z");
    time <= Date.parse(to + "T00:00:00Z");
    time += 86400000
  )
    result.push(new Date(time).toISOString().slice(0, 10));
  return result;
}
export function filters(params: Params, dates: string[]): Filters {
  const value = (key: string, fallback: string) =>
    params[key] === undefined
      ? fallback
      : typeof params[key] === "string"
        ? params[key]
        : "";
  const campaign = value("campaign", "all");
  const from = value("from", dates[0] ?? "2013-06-06");
  const to = value("to", dates.at(-1) ?? "2013-06-12");
  const error =
    campaign !== "all" && !ids.includes(campaign)
      ? "Choose an available campaign."
      : !dates.includes(from) || !dates.includes(to)
        ? "Choose From and To dates within the available reporting period."
        : from > to
          ? "From date must be on or before To date."
          : undefined;
  return { campaign, from, to, error };
}
export function href(route: string, f: Filters) {
  return (
    route +
    "?" +
    new URLSearchParams({ campaign: f.campaign, from: f.from, to: f.to })
  );
}
export function select(rows: Row[], f: Filters) {
  return rows.filter(
    (r) =>
      (f.campaign === "all" || r.advertiser_id === f.campaign) &&
      r.date >= f.from &&
      r.date <= f.to,
  );
}
export function summarize(
  rows: Row[],
  campaigns: string[],
  from: string,
  to: string,
) {
  const scoped = select(rows, { campaign: "all", from, to }).filter((r) =>
    campaigns.includes(r.advertiser_id),
  );
  const keys = new Set(scoped.map((r) => `${r.advertiser_id}|${r.date}`));
  const complete = days(from, to).every((day) =>
    campaigns.every((id) => keys.has(`${id}|${day}`)),
  );
  const costComplete =
    complete && scoped.every((r) => r.cost !== null && r.unusablePrices === 0);
  const sum = (key: "impressions" | "clicks" | "conversions" | "priceFlags") =>
    complete ? scoped.reduce((n, r) => n + r[key], 0) : null;
  return {
    complete,
    costComplete,
    impressions: sum("impressions"),
    clicks: sum("clicks"),
    conversions: sum("conversions"),
    priceFlags: sum("priceFlags"),
    cost: costComplete ? scoped.reduce((n, r) => n + (r.cost ?? 0), 0) : null,
  };
}
export function ratio(a: number | null, b: number | null, scale = 1) {
  return a !== null && b !== null && b > 0 ? (a / b) * scale : null;
}
export function fmt(value: number | null, digits = 0) {
  return value === null
    ? "Unavailable"
    : value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
export function pacing(
  rows: Row[],
  campaigns: string[],
  from: string,
  to: string,
) {
  const budget = campaigns.reduce((n, id) => n + campaignBudgets[id].amount, 0);
  const start = campaignBudgets[campaigns[0]].start;
  const end = campaignBudgets[campaigns[0]].end;
  const elapsed = days(start, to).length;
  const total = days(start, end).length;
  const cumulative = summarize(rows, campaigns, start, to).cost;
  const range = summarize(rows, campaigns, from, to).cost;
  const planned = (budget * elapsed) / total;
  return {
    budget,
    range,
    cumulative,
    planned,
    remaining: cumulative === null ? null : budget - cumulative,
    difference: cumulative === null ? null : cumulative - planned,
    used: ratio(cumulative, budget, 100),
    final:
      cumulative === null
        ? null
        : to === end
          ? cumulative
          : (cumulative / elapsed) * total,
    atEnd: to === end,
    start,
    end,
  };
}
