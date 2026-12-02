import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";
import React, { type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as preview from "../lib/changes-preview.ts";
import * as metrics from "../lib/metrics.ts";
import * as changes from "../lib/changes.ts";
const require = createRequire(import.meta.url);
const code = ts.transpileModule(readFileSync(new URL("../components/ChangesPanel.tsx", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
const exports: Record<string, unknown> = {};
vm.runInNewContext(code, { exports, require: (name: string) => name === "@/lib/changes" ? changes : name === "@/lib/changes-preview" ? preview : name === "@/lib/metrics" ? metrics : require(name) });
const Panel = exports.default as ComponentType<{ state: changes.ChangesState }>;
const render = (state: changes.ChangesState) => renderToStaticMarkup(React.createElement(Panel, { state }));
test("unconnected, error and empty states are honest and show no fake counters", () => {
  for (const status of ["unconfigured", "error", "empty"] as const) {
    const html = render({ status, items: [], omitted: 0, limited: false });
    assert.ok(!html.includes("Published changes summary"));
    assert.ok(!html.includes("Validated change"));
    if (status === "unconfigured") assert.ok(html.includes("not connected yet") && html.includes("No live alerts"));
    if (status === "error") assert.ok(html.includes('role="alert"'));
    if (status === "empty") assert.ok(html.includes("does not mean there were no anomalies"));
  }
});
test("validated card emphasizes observation and baseline with collapsed method details", () => {
  const state: changes.ChangesState = { status: "ready", omitted: 0, limited: false, items: [{ id: "a".repeat(64), provider: "gemini", attempts: 1, evidence: { advertiser_id: "1458", observation_timestamp: "2013-06-07T03:00:00", metric: "clicks", observed_value: 16, baseline_mean: 10, baseline_stddev: 2, baseline_sample_count: 3, z_score: 3, direction: "above", baseline_window: ["2013-06-07T00:00:00", "2013-06-07T03:00:00"] } }] };
  const html = render(state);
  assert.ok(html.includes("Clicks above baseline"));
  assert.ok(html.includes("Recorded 16 clicks") && html.includes("mean of 10"));
  assert.ok(html.includes("View baseline &amp; validation details"));
  assert.ok(!html.includes("<details open"));
  assert.ok(html.includes("cause") || html.includes("Cause"));
});

test("published provenance labels only recorded fields", () => {
  const Provenance = exports.ChangeProvenance as ComponentType<{ item: changes.Change }>;
  const item = { provider: "gemini", attempts: 1 } as changes.Change;
  const renderProvenance = (change: changes.Change) => renderToStaticMarkup(React.createElement(Provenance, { item: change }));
  assert.match(renderProvenance(item), /Generator gemini/);
  assert.doesNotMatch(renderProvenance(item), /Judge|Generated/);
  const html = renderProvenance({ ...item, model: "gemini-test", judge: "cohere-test", generatedAt: "2026-12-02T09:00:00Z" });
  assert.match(html, /Generator gemini-test/);
  assert.match(html, /Judge cohere-test/);
  assert.match(html, /datetime="2026-12-02T09:00:00Z"/i);
});

test("overview caps approved anomaly insights at three and leaves SQL collapsed", async () => {
  const evidence = { advertiser_id: "1458", observation_timestamp: "2013-06-07T03:00:00",
    metric: "clicks", observed_value: 16, baseline_mean: 10, baseline_stddev: 2,
    baseline_sample_count: 3, z_score: 3, direction: "above",
    baseline_window: ["2013-06-07T00:00:00", "2013-06-07T03:00:00"] } as changes.ChangeEvidence;
  const state: changes.ChangesState = { status: "ready", omitted: 0, limited: false,
    items: Array.from({ length: 4 }, (_, i) => ({ id: String(i), evidence, provider: "gemini", attempts: 1 })) };
  const overview: Record<string, unknown> = {};
  const source = ts.transpileModule(readFileSync(new URL("../components/InsightsSection.tsx", import.meta.url), "utf8"),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
  vm.runInNewContext(source, { exports: overview, require: (name: string) => {
    if (name === "./ChangesPanel") return exports;
    if (name === "@/lib/changes-data") return { publishedChanges: async () => state };
    if (name === "@/lib/metrics") return metrics;
    if (name === "@/lib/changes") return changes;
    if (name === "next/link") return { __esModule: true, default: "a" };
    return require(name);
  } });
  const renderOverview = overview.default as (props: { selection: metrics.Filters }) => Promise<React.ReactElement>;
  const html = renderToStaticMarkup(await renderOverview({ selection: { campaign: "all", from: "2013-06-06", to: "2013-06-12" } }));
  assert.match(html, /Judged anomaly insights/);
  assert.equal(html.match(/SQL to verify the source values/g)?.length, 3);
  assert.doesNotMatch(html, /<details open|Judge Cohere/);
});

test("batch messages require explicit exact-scope status and keep approved cards independent", () => {
  const selection = { campaign: "1458", metric: "clicks", from: "2013-06-06", to: "2013-06-06" };
  assert.equal(changes.exactBatchScope(selection), true);
  assert.equal(changes.exactBatchScope({ ...selection, campaign: "all" }), false);
  assert.equal(changes.exactBatchScope({ ...selection, direction: "above" }), false);
  assert.equal(changes.batchStatus("arbitrary"), undefined);
  for (const [key, message] of Object.entries(changes.batchMessages)) {
    assert.ok(render({ status: "empty", items: [], limited: false, omitted: 0,
      batchStatus: changes.batchStatus(key) }).includes(message));
  }
  assert.doesNotMatch(render({ status: "empty", items: [], limited: false, omitted: 0 }), /scored every expected hour/);
});
