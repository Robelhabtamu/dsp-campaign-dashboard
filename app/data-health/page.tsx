import { Suspense } from "react";
import Link from "next/link";
import Filters from "@/components/Filters";
import { DataHealth, EvaluationEvidence } from "@/components/ReplayEvidence";
import { changesDates } from "@/lib/changes";
import { filters, href, type Params } from "@/lib/metrics";

async function Evidence({ searchParams }: { searchParams: Promise<Params> }) {
  const selection = filters(await searchParams, changesDates);
  return <>
    <Link href={href("/", selection)} className="workspace-link">← Campaign overview</Link>
    <Filters route="/data-health" value={selection} dates={changesDates} compact showCampaign={false} />
    {!selection.error && <DataHealth selection={selection} />}
    <EvaluationEvidence />
  </>;
}

export default function Page({ searchParams }: { searchParams: Promise<Params> }) {
  return <main className="dashboard"><h1>Data health and evaluation</h1>
    <Suspense fallback={<p role="status">Loading evidence…</p>}><Evidence searchParams={searchParams} /></Suspense>
  </main>;
}
