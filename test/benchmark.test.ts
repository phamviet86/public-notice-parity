import assert from "node:assert/strict";
import { test } from "node:test";
import { loadCases, runCase, runGenerated } from "../bench/measure.ts";

// Regression gate. The limits are the published results; lower them only with a reason in the changelog.
test("hand-written notices", () => {
  const limit = {
    development: { notCaught: [], alarms: 2 },
    // 12 is a pair of swapped times, 27 a missing year and 37 a copied "1,000". The last two are sent to review.
    independent: { notCaught: ["independent-12", "independent-27", "independent-37"], alarms: 0 },
    "held-out": { notCaught: [], alarms: 2 },
  };
  const cases = loadCases();
  assert.ok(cases.length >= 82);
  for (const set of ["development", "independent", "held-out"] as const) {
    const rs = cases.filter((c) => c.set === set).map(runCase);
    assert.deepEqual(rs.filter((r) => r.outcome && r.outcome !== "caught").map((r) => r.id), limit[set].notCaught, set);
    const alarms = rs.flatMap((r) => r.falseAlarms);
    assert.ok(alarms.length <= limit[set].alarms, `${set} false alarms:\n${alarms.join("\n")}`);
    assert.deepEqual(rs.filter((r) => r.outcome === "review").map((r) => r.id), limit[set].notCaught.slice(1), set);
  }
});

test("an error counts as caught only when the changed version is named", () => {
  const v = (...texts: string[]) => texts.map((text, i) => ({ lang: ["en", "fr", "es"][i], text }));
  const planted = { version: 1, type: "number", right: "12", wrong: "13" } as const;
  const run = (...texts: string[]) => runCase({ id: "x", set: "development", title: "", planted, versions: v(...texts) });
  assert.equal(run("Room 12", "Salle 13", "Aula 14").outcome, "unnamed");
  assert.equal(run("Room 12", "Salle 13", "Aula 12").outcome, "caught");
  assert.equal(run("Room 12", "Salle 13").outcome, "caught");
  assert.equal(run("Room 12", "Salle 12", "Aula 12").outcome, "missed");
  // A flag on something else does not count.
  const other = run("Room 12, 5 May", "Salle 12, 6 mai", "Aula 12, 5 de mayo");
  assert.deepEqual([other.outcome, other.falseAlarms.length], ["missed", 1]);
});

test("generated notices", () => {
  const g = runGenerated(4, 7);
  assert.equal(g.cleanFlagged, 0, g.examples.join("\n"));
  const caught = Object.values(g.byLang).reduce((a, t) => a + t.caught, 0);
  assert.ok(caught / g.errors >= 0.99, g.examples.join("\n"));
});
