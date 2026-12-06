import { ChangeProvenance, ChangeSqlEvidence } from "./ChangesPanel";
import Link from "next/link";
import { publishedChanges } from "@/lib/changes-data";
import { formatChangeNumber } from "@/lib/changes";
import { campaignLabel, href, type Filters } from "@/lib/metrics";

export default async function InsightsSection({ selection }: { selection: Filters }) {
  const changes = await publishedChanges(selection);
  return <section className="panel my-6" aria-label="Published anomalies">
    <h2 className="text-xl font-semibold">Published anomalies</h2>
    {changes.status === "ready" ? <ul className="my-4 space-y-3">
      {changes.items.slice(0, 3).map(item => {
        const e = item.evidence;
        const date = e.observation_timestamp.slice(0, 10);
        const target = href("/changes", { campaign: e.advertiser_id, from: date, to: date });
        return <li key={item.id}>
          <p>{campaignLabel(e.advertiser_id)} had unusually {e.direction === "above" ? "high" : "low"} hourly {e.metric}. It recorded {formatChangeNumber(e.observed_value)} against a baseline of {formatChangeNumber(e.baseline_mean)}.</p>
          <ChangeProvenance item={item} />
          <Link className="workspace-link" href={`${target}&metric=${e.metric}&direction=${e.direction}#anomaly-${encodeURIComponent(item.id)}`}>Investigate this change</Link>
          <ChangeSqlEvidence evidence={e} />
        </li>;
      })}
    </ul> : <p className="my-3" role="status">{changes.status === "empty" ? "No published anomalies. Detection status is unknown." : changes.status === "unconfigured" ? "Anomaly service not configured." : "Anomaly service unavailable."}</p>}
    <Link href={href("/changes", selection)} className="workspace-link">What Changed</Link>
  </section>;
}
