import { days, ids, type Filters } from "./metrics.ts";

export const linkedCtrDefinition = "Percent of eligible index impressions with at least one matched click in the 24 hours starting at the impression timestamp. Each impression counts once, under its impression date.";
export const linkedCtrAssumption = "The nominal 95% Wilson interval assumes independent Bernoulli outcomes within the selected cohort. Using one impression per recorded user ID reduces repeat-ID dependence. Shared IDs, placements and traffic patterns can still affect coverage. Interval overlap alone does not establish significance.";

type LinkedRow = { advertiser_id: string; date: string; trials: number; clicked: number };

export function wilson95(clicked: number, trials: number) {
  if (!Number.isSafeInteger(clicked) || !Number.isSafeInteger(trials) ||
      trials <= 0 || clicked < 0 || clicked > trials) return null;
  const z = 1.959963984540054;
  const p = clicked / trials;
  const denominator = 1 + z ** 2 / trials;
  const center = (p + z ** 2 / (2 * trials)) / denominator;
  const margin = z * Math.sqrt(p * (1 - p) / trials + z ** 2 / (4 * trials ** 2)) / denominator;
  return { rate: 100 * p, low: 100 * (clicked === 0 ? 0 : Math.max(0, center - margin)),
    high: 100 * (clicked === trials ? 1 : Math.min(1, center + margin)) };
}

export function linkedCtr(rows: LinkedRow[], selection: Filters) {
  const campaigns = selection.campaign === "all" ? ids : [selection.campaign];
  const expected = days(selection.from, selection.to).flatMap(date => campaigns.map(id => `${id}/${date}`));
  const selected = rows.filter(r => campaigns.includes(r.advertiser_id) && r.date >= selection.from && r.date <= selection.to);
  const actual = new Set(selected.map(r => `${r.advertiser_id}/${r.date}`));
  if (selection.error || !expected.length || selected.length !== expected.length || !expected.every(key => actual.has(key)) ||
      selected.some(r => !Number.isSafeInteger(r.trials) || !Number.isSafeInteger(r.clicked) ||
        r.trials < 0 || r.clicked < 0 || r.clicked > r.trials)) return null;
  const trials = selected.reduce((n, r) => n + r.trials, 0);
  const clicked = selected.reduce((n, r) => n + r.clicked, 0);
  return { trials, clicked, interval: wilson95(clicked, trials) };
}
