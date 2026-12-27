import assert from "node:assert/strict";
import { test } from "node:test";
import { loadCases, runCase, runGenerated } from "../bench/measure.ts";

// Regression gate. The limits are the published results; lower them only with a reason in the changelog.
test("hand-written notices", () => {
  const limit = { development: { missed: 0, falseAlarms: 0 }, "held-out": { missed: 0, falseAlarms: 6 } };
  const cases = loadCases();
  assert.ok(cases.length >= 28);
  for (const set of ["development", "held-out"] as const) {
    const rs = cases.filter((c) => c.set === set).map(runCase);
    const missed = rs.filter((r) => r.caught === false).map((r) => r.id);
    const alarms = rs.flatMap((r) => r.falseAlarms);
    assert.ok(missed.length <= limit[set].missed, `${set} missed ${missed}`);
    assert.ok(alarms.length <= limit[set].falseAlarms, `${set} false alarms:\n${alarms.join("\n")}`);
  }
});

test("generated notices", () => {
  const g = runGenerated(4, 7);
  assert.equal(g.cleanFlagged, 0, g.examples.join("\n"));
  const caught = Object.values(g.byLang).reduce((a, t) => a + t.caught, 0);
  assert.ok(caught / g.errors >= 0.99, g.examples.join("\n"));
});
