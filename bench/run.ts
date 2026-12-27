/** Runs the benchmark. With --write it also writes BENCHMARK.md and bench/results.json. */
import { writeFileSync } from "node:fs";
import { getLanguage } from "../src/core/index.ts";
import { KEYS, LANGS } from "./generate.ts";
import { loadCases, naiveFlags, runCase, runGenerated, type Tally } from "./measure.ts";

const ROUNDS = 20;
const g = runGenerated(ROUNDS);
const cases = loadCases();
const results = cases.map((c) => ({ ...runCase(c), set: c.set, title: c.title, langs: c.versions.map((v) => v.lang), naive: naiveFlags(c.versions.map((v) => v.text)) }));

const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(1)}%` : "n/a");
const name = (l: string) => getLanguage(l)!.english;
const sum = (set: string) => {
  const rs = results.filter((r) => r.set === set);
  const planted = rs.filter((r) => r.planted);
  const clean = rs.filter((r) => !r.planted);
  return {
    cases: rs.length, planted: planted.length, caught: planted.filter((r) => r.caught).length, clean: clean.length,
    cleanFlagged: clean.filter((r) => r.falseAlarms.length).length, naiveFlagged: clean.filter((r) => r.naive).length,
    rows: rs.reduce((a, r) => a + r.facts, 0), falseAlarms: rs.reduce((a, r) => a + r.falseAlarms.length, 0),
  };
};
const dev = sum("development");
const held = sum("held-out");
const total = (ts: Tally[]) => ts.reduce((a, t) => ({ planted: a.planted + t.planted, caught: a.caught + t.caught, facts: a.facts + t.facts, falseAlarms: a.falseAlarms + t.falseAlarms }));
const all = total(Object.values(g.byLang));

const handRow = (label: string, s: typeof dev) =>
  `| ${label} | ${s.cases} | ${s.caught} of ${s.planted} | ${s.falseAlarms} of ${s.rows} (${pct(s.falseAlarms, s.rows)}) | ${s.cleanFlagged} of ${s.clean} | ${s.naiveFlagged} of ${s.clean} |`;

const md = `# Benchmark

This file is written by \`npm run bench\`. Do not edit it by hand.

**Read this first.** The same author wrote the tool, the notices and the errors planted in them. Real notices are messier, so expect more misses and more false alarms than the numbers below. No real notice was used.

- **Caught:** the changed fact appears in a row marked as a mismatch, and the changed version is among those named.
- **False alarm:** a mismatch row, or a weekday warning, that is not about the planted error.
- **Digits only:** what a check that just compares groups of digits would do with the same clean notices.

## Hand-written notices

Realistic notices with invented organisations, each in three or four languages. Held-out notices were written after the reader was last changed because of a case, and the reader has not been changed because of them.

| Set | Notices | Errors caught | False alarms, of all fact rows | Clean notices wrongly flagged | The same with digits only |
|---|---|---|---|---|---|
${handRow("Development", dev)}
${handRow("**Held out**", held)}

How the development set came about: the first 16 notices were written before the reader was tuned. On its first run it caught 8 of 8 planted errors and raised 16 false alarms in 178 rows. Eight of those 16 notices were kept apart; after tuning on the rest and on 4 new ones, they still gave 7 false alarms in 94 rows. They were then opened, used for tuning, and replaced by the 8 held-out notices above.

### Every false alarm and miss

${results.filter((r) => r.falseAlarms.length || r.caught === false).map((r) => `- \`${r.id}\` (${r.set}): ${[...(r.caught === false ? [`missed the planted ${r.planted}`] : []), ...r.falseAlarms].join("; ")}`).join("\n") || "None."}

### All cases

| Case | Set | Languages | Planted error | Result | False alarms |
|---|---|---|---|---|---|
${results.map((r) => `| ${r.id} | ${r.set} | ${r.langs.join(", ")} | ${r.planted ?? "none"} | ${r.caught === null ? "clean" : r.caught ? "caught" : "**missed**"} | ${r.falseAlarms.length} |`).join("\n")}

## Generated notices

${g.notices} clean notices and ${g.errors} with one planted error, each in three languages, built from structured facts by code kept apart from the reader (\`bench/generate.ts\`, seed 20270101). They cover number words, native digits, 12 and 24-hour times, shared ranges such as "9 to 11:30 a.m." and all-number dates, but every notice follows one template. These numbers show that the formats are read correctly. They say little about free text.

Clean notices wrongly flagged: ${g.cleanFlagged} of ${g.notices}. With digits only: ${g.naiveFlagged} of ${g.notices}.

| Language | Errors caught | False alarms, of facts written |
|---|---|---|
${LANGS.map((l) => `| ${name(l)} | ${g.byLang[l].caught} of ${g.byLang[l].planted} (${pct(g.byLang[l].caught, g.byLang[l].planted)}) | ${g.byLang[l].falseAlarms} of ${g.byLang[l].facts} |`).join("\n")}
| All | ${all.caught} of ${all.planted} (${pct(all.caught, all.planted)}) | ${all.falseAlarms} of ${all.facts} |

| Fact type | Errors caught | False alarms, of facts written |
|---|---|---|
${KEYS.map((k) => `| ${k} | ${g.byType[k].caught} of ${g.byType[k].planted} (${pct(g.byType[k].caught, g.byType[k].planted)}) | ${g.byType[k].falseAlarms} of ${g.byType[k].facts} |`).join("\n")}

Errors caught by language and fact type, of ${ROUNDS} each:

| Language | ${KEYS.join(" | ")} |
|---|${KEYS.map(() => "---").join("|")}|
${LANGS.map((l) => `| ${name(l)} | ${KEYS.map((k) => g.cell[l][k].caught).join(" | ")} |`).join("\n")}
`;

const json = { schema: "notice-parity-benchmark/1", generated: { notices: g.notices, errors: g.errors, cleanFlagged: g.cleanFlagged, naiveFlagged: g.naiveFlagged, byLanguage: g.byLang, byType: g.byType }, handWritten: { development: dev, heldOut: held } };
if (process.argv.includes("--write")) {
  writeFileSync(new URL("../BENCHMARK.md", import.meta.url), md);
  writeFileSync(new URL("./results.json", import.meta.url), JSON.stringify(json, null, 2) + "\n");
}
console.log(`Hand-written, development: ${dev.caught}/${dev.planted} caught, ${dev.falseAlarms} false alarms in ${dev.rows} rows, digits only flags ${dev.naiveFlagged}/${dev.clean} clean`);
console.log(`Hand-written, held out:    ${held.caught}/${held.planted} caught, ${held.falseAlarms} false alarms in ${held.rows} rows, digits only flags ${held.naiveFlagged}/${held.clean} clean`);
console.log(`Generated: ${all.caught}/${all.planted} caught, ${all.falseAlarms} false alarms in ${all.facts} facts, clean flagged ${g.cleanFlagged}/${g.notices}, digits only ${g.naiveFlagged}/${g.notices}`);
g.examples.slice(0, 5).forEach((e) => console.log(e));
