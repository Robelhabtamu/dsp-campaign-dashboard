import { useId } from "react";
type Metric = { label: string; value: string; definition: string };

export default function OverviewMetrics({ headline }: { headline: Metric[] }) {
  const id = useId();
  return (
    <section aria-label="Key metrics" className="panel overview-metrics">
      <dl className="overview-headline">
        {headline.map(({ label, value, definition }, index) => {
          const description = `${id}-headline-${index}`;
          return <div key={label}>
            <dt>{label}</dt>
            <dd aria-describedby={description}>{value}</dd>
            <dd className="sr-only" id={description}>{definition}</dd>
          </div>;
        })}
      </dl>
    </section>
  );
}
