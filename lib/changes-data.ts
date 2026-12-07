import "server-only";
import postgres from "postgres";
import { batchStatus, exactBatchScope, loadChanges, type ChangesState } from "./changes";
import type { Filters } from "./metrics";

let reader: ReturnType<typeof postgres> | undefined;

export async function publishedChanges(selection: Filters & { metric?: string; direction?: string }): Promise<ChangesState> {
  const url = process.env.AI_DASHBOARD_DATABASE_URL;
  if (!url) return { status: "unconfigured", items: [], omitted: 0, limited: false };
  const state = await loadChanges(async () => {
    // Deliberately independent of lib/db.ts and DATABASE_URL. Lazy configuration
    // keeps other routes working before the restricted reader is provisioned.
    reader ??= postgres(url, { ssl: "require", prepare: false, max: 2, connect_timeout: 10, idle_timeout: 20 });
    const result = await reader.begin("read only", async (sql) => {
      await sql`SET LOCAL statement_timeout = '10s'`;
      const [access] = await sql`SELECT
        pg_has_role(current_user, 'ai_dashboard_reader', 'USAGE') AS allowed,
        has_table_privilege(current_user, 'ai_store.explanations', 'SELECT') AS raw_access`;
      if (!access.allowed || access.raw_access) throw new Error("Restricted reader required");
      const rows = await sql`SELECT job_id, evidence, explanation, provider_used, attempt_count, publication_status,
        to_jsonb(published)->>'generator_model' AS generator_model,
        to_jsonb(published)->>'judge_model' AS judge_model,
        to_jsonb(published)->>'generated_at' AS generated_at
        FROM ai_store.published_outputs AS published
        WHERE publication_status = 'publishable'
          AND (${selection.campaign}::text = 'all' OR evidence->>'advertiser_id' = ${selection.campaign})
          AND (${selection.metric ?? 'all'}::text = 'all' OR evidence->>'metric' = ${selection.metric ?? 'all'})
          AND (${selection.direction ?? 'all'}::text = 'all' OR evidence->>'direction' = ${selection.direction ?? 'all'})
          AND left(evidence->>'observation_timestamp', 10) >= ${selection.from}
          AND left(evidence->>'observation_timestamp', 10) <= ${selection.to}
        ORDER BY evidence->>'observation_timestamp' DESC, job_id LIMIT 101`;
      return Array.from(rows);
    });
    return Array.from(result);
  }, selection);
  if (state.status === "error" || process.env.CHANGES_BATCH_STATUS_READ !== "1" ||
      !exactBatchScope(selection) || !reader) return state;
  try {
    const status = await reader.begin("read only", async sql => {
      await sql`SET LOCAL statement_timeout = '3s'`;
      const [access] = await sql`SELECT
        pg_has_role(current_user, 'ai_dashboard_reader', 'USAGE') AS allowed,
        has_any_column_privilege(current_user, 'ai_store.change_batch_status_events', 'SELECT') AS raw_access`;
      if (!access.allowed || access.raw_access) return undefined;
      const [row] = await sql`SELECT operational_status FROM ai_store.change_batch_status
        WHERE campaign = ${selection.campaign} AND metric = ${selection.metric!}
          AND from_date = ${selection.from}::date AND to_date = ${selection.to}::date`;
      return batchStatus(row?.operational_status);
    });
    return status ? { ...state, batchStatus: status } : state;
  } catch {
    return state; // Status rollout must not suppress approved cards.
  }
}
