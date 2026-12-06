import { useId } from "react";
type Metric = { label: string; value: string; definition: string; note?: string };

export default function OverviewMetrics({ headline }: { headline: Metric[] }) {
  const id = useId();
  return (
    <section aria-label="Key metrics" className="panel overview-metrics">
      <dl className="overview-headline">
        {headline.map(({ label, value, definition, note }, index) => {
          const description = `${id}-headline-${index}`;
          return <div key={label}>
            <dt>{label}</dt>
            <dd aria-describedby={note ? `${description} ${description}-note` : description}>{value}</dd>
            <dd className="sr-only" id={description}>{definition}</dd>
            {note && <dd id={`${description}-note`} className="overview-headline-note">
              {note}
              <details className="evidence-disclosure mt-1">
                <summary>CPA eligibility</summary>
                <p>{definition}</p>
              </details>
            </dd>}
          </div>;
        })}
      </dl>
    </section>
  );
}
