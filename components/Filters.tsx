import { campaignLabel, ids, type Filters as Selection } from "@/lib/metrics";
export default function Filters({
  value,
  dates,
  route,
  campaignIds = ids,
  compact = false,
  showCampaign = true,
  extra,
}: {
  value: Selection;
  dates: string[];
  route: "/" | "/pacing" | "/auction" | "/changes" | "/ask" | "/data-health";
  campaignIds?: string[];
  compact?: boolean;
  showCampaign?: boolean;
  extra?: import("react").ReactNode;
}) {
  return (
    <>
      <form
        key={`${value.campaign}-${value.from}-${value.to}`}
        action={route}
        method="get"
        className={compact ? (showCampaign ? "workspace-filters" : "workspace-filters workspace-date-filters") : "panel mb-6 grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-5"}
        aria-label="Campaign and date filters"
      >
        {showCampaign ? <label>
          Campaign
          <select aria-label="Campaign" name="campaign" defaultValue={value.campaign}>
            <option value="all">All campaigns</option>
            {campaignIds.map((id) => (
              <option key={id} value={id}>
                {campaignLabel(id)}
              </option>
            ))}
          </select>
        </label> : <input type="hidden" name="campaign" value={value.campaign} />}
        <label>
          From date
          <input
            name="from"
            type="date"
            required
            min={dates[0]}
            max={dates.at(-1)}
            defaultValue={value.from}
          />
        </label>
        <label>
          To date
          <input
            name="to"
            type="date"
            required
            min={dates[0]}
            max={dates.at(-1)}
            defaultValue={value.to}
          />
        </label>
        {extra}
        <button className="action" type="submit">
          Apply filters
        </button>
        <a
          className={compact ? "workspace-reset" : "rounded-lg border border-slate-300 px-4 py-3 text-center text-blue-700"}
          href={route}
        >
          Reset filters
        </a>
      </form>
      {value.error && (
        <p role="alert" className="panel mb-6 text-red-700">
          {value.error}
        </p>
      )}
    </>
  );
}
