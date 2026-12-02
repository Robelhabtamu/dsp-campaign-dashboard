import assert from "node:assert/strict";
import { test } from "node:test";
import { linkedCtr, wilson95 } from "../lib/linked-ctr.ts";
import { comparisonCtr, cpa } from "../lib/metrics.ts";

test("Wilson uses binary counts, including zero success, and rejects undefined rates", () => {
  const result = wilson95(5, 10)!;
  assert.equal(result.rate, 50);
  assert.ok(Math.abs(result.low - 23.659309) < 0.00001);
  assert.ok(Math.abs(result.high - 76.340691) < 0.00001);
  assert.equal(wilson95(0, 10)?.low, 0);
  assert.ok(wilson95(0, 10)!.high > 0);
  assert.equal(wilson95(10, 10)?.high, 100);
  for (const [x, n] of [[0, 0], [11, 10], [-1, 10], [0.1, 10]]) assert.equal(wilson95(x, n), null);
});

test("linked CTR pools counts and withholds absent or duplicate coverage", () => {
  const from = "2013-06-06", to = "2013-06-07";
  const selection = { campaign: "1458", from, to };
  const a = { advertiser_id: "1458", date: from, trials: 100, clicked: 10 };
  const b = { advertiser_id: "1458", date: to, trials: 900, clicked: 0 };
  assert.equal(linkedCtr([a, b], selection)?.interval?.rate, 1);
  assert.equal(linkedCtr([a, a], selection), null);
  assert.equal(linkedCtr([b], selection), null);
  assert.equal(linkedCtr([b], { ...selection, from: to })?.interval?.rate, 0);
  assert.equal(linkedCtr([{ ...b, trials: 0 }], { ...selection, from: to })?.interval, null);
});

test("event CTR comparison and CPA enforce inclusive operational thresholds", () => {
  assert.equal(comparisonCtr(1, 9_999), null);
  assert.equal(comparisonCtr(1, 10_000), 0.01);
  assert.equal(comparisonCtr(null, 10_000), null);
  assert.equal(cpa(100, 9), null);
  assert.equal(cpa(100, 10), 10);
  assert.equal(cpa(null, 10), null);
});
