import { useId } from "react";
import { cpaDisplay, cpaRule, comparisonCtr, ctrComparisonMinimum, ctrComparisonRule, ctrDefinition, fmt, percent, ratio, summarize, type Row } from "@/lib/metrics";
export function Cards({
  items,
}: {
  items: { label: string; value: string; definition: string }[];
}) {
  const id = useId();
  return (
    <section
      aria-label="Key metrics"
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {items.map((item, index) => (
        <article className="panel" key={item.label}>
          <h2 className="text-sm text-slate-600">{item.label}</h2>
          <p className="my-3 text-2xl font-semibold" aria-describedby={`${id}-definition-${index}`}>{item.value}</p>
          <p id={`${id}-definition-${index}`} className="text-xs leading-5 text-slate-500">{item.definition}</p>
        </article>
      ))}
    </section>
  );
}
export function ResultsTable({
  title,
  firstHeader,
  groups,
  rows,
}: {
  title: string;
  firstHeader: "Campaign" | "Date";
  groups: { label: string; campaigns: string[]; from: string; to: string }[];
  rows: Row[];
}) {
  return (
    <section className="panel overview-table">
      <h2>{title}</h2>
      <details className="evidence-disclosure copy-disclosure">
        <summary>CTR and CPA eligibility</summary>
        <p>{ctrDefinition} {ctrComparisonRule} {cpaRule}</p>
      </details>
      <p className="table-scroll-hint">Scroll horizontally to see all metrics.</p>
      <div className="table-scroll" role="region" aria-label={title + " table"} tabIndex={0}>
      <table>
        <caption className="sr-only">
          {title}; costs in scaled dataset units
        </caption>
        <thead>
          <tr>
            {[
              firstHeader,
              "Ad views",
              "Clicks",
              "CTR (%)",
              "Conversions",
              "Cost (scaled units)",
              "Cost / click",
              "Cost / 1,000 views",
              "CPA (scaled units / conversion)",
            ].map((h) => (
              <th scope="col" key={h}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => {
            const t = summarize(rows, g.campaigns, g.from, g.to);
            const acquisition = cpaDisplay(t.cost, t.conversions);
            return (
              <tr key={g.label}>
                <th scope="row">{g.label}</th>
                <td>{fmt(t.impressions)}</td>
                <td>{fmt(t.clicks)}</td>
                <td>{percent(comparisonCtr(t.clicks, t.impressions))}<span className="sr-only">{ctrDefinition}{t.impressions === null ? " Coverage is incomplete." : t.impressions < ctrComparisonMinimum ? " Below the 10,000-impression comparison minimum." : ""}</span></td>
                <td>{fmt(t.conversions)}</td>
                <td>{fmt(t.cost)}</td>
                <td>{fmt(ratio(t.cost, t.clicks), 1)}</td>
                <td>{fmt(ratio(t.cost, t.impressions, 1000), 1)}</td>
                <td>{acquisition.text}{acquisition.value === null && <small className="block text-slate-600">{acquisition.note}</small>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
    </section>
  );
}
