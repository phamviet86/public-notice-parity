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
  const changed = rs.filter((r) => r.planted);
  const clean = rs.filter((r) => !r.planted);
  const count = (o: string) => changed.filter((r) => r.outcome === o).length;
  const alarms = (xs: typeof rs) => ({ rows: xs.reduce((a, r) => a + r.facts, 0), falseAlarms: xs.reduce((a, r) => a + r.falseAlarms.length, 0), review: xs.reduce((a, r) => a + r.review, 0) });
  return {
    notices: rs.length, planted: changed.length, caught: count("caught"), unnamed: count("unnamed"), review: count("review"), missed: count("missed"),
    clean: { notices: clean.length, flagged: clean.filter((r) => r.falseAlarms.length).length, digitsOnlyFlagged: clean.filter((r) => r.naive).length, ...alarms(clean) },
    changed: alarms(changed),
  };
};
const dev = sum("development");
const held = sum("held-out");
const outside = sum("independent");
const total = (ts: Tally[]) => ts.reduce((a, t) => ({ planted: a.planted + t.planted, caught: a.caught + t.caught, facts: a.facts + t.facts, falseAlarms: a.falseAlarms + t.falseAlarms }));
const all = total(Object.values(g.byLang));

const handRow = (label: string, s: typeof dev) =>
  `| ${label} | ${s.notices} | ${s.caught} of ${s.planted} | ${s.review} | ${s.missed + s.unnamed} | ${s.clean.flagged} of ${s.clean.notices} | ${s.clean.falseAlarms} of ${s.clean.rows} | ${s.changed.falseAlarms} of ${s.changed.rows} | ${s.clean.digitsOnlyFlagged} of ${s.clean.notices} |`;

const md = `# Benchmark

This file is written by \`npm run bench\`. Do not edit it by hand.

**Read this first.** The same author wrote the tool, all notices except the independent pairs, and the errors planted in them. Real notices are messier, so expect more misses and more false alarms than the numbers below. No real notice was used.

- **Caught:** the changed fact is in a row marked as a mismatch. With three or more versions the changed one must also be named as the odd one out.
- **Sent to review:** the changed fact is only marked as unclear. This does not count as caught, and the command still exits 0 without \`--strict\`.
- **Missed:** nothing points at the changed fact, or the changed version is not named.
- **False alarm:** a mismatch row, or a weekday warning, that is not about the planted error. Notices without an error (clean) and with one (changed) are counted apart.
- **Digits only:** what a check that just compares groups of digits would do with the same clean notices.

## Hand-written notices

Notices with invented organisations.

| Set | Notices | Errors caught | Sent to review | Missed | Clean notices wrongly flagged | False alarms, of fact rows on clean notices | The same on changed notices | Clean notices flagged by digits only |
|---|---|---|---|---|---|---|---|---|
${handRow("Development", dev)}
${handRow("Independent, no longer unseen", outside)}
${handRow("**Held out**", held)}

- **Held out:** 12 notices in varied styles (text message, door sign, minutes, timetable and so on), written after the independent review and before the changes it led to. The reader has not been changed because of them. Their author knew what the review had found, and some of them contain the same kinds of text. Before those changes the tool caught 5 of 6, flagged 2 of 6 clean notices, and gave 4 false alarms in 44 rows on clean notices and 2 in 44 on changed ones.
- **Change to the held-out set:** one of the first 12, \`text-message-dentist\`, showed two false alarms. It was opened, the reader was fixed because of it, and it now counts as development. \`voicemail-script-surgery\` was written in its place before that fix, and had no false alarm before or after it. The earlier figures in the line above are for the first 12.
- **Independent:** 42 short pairs that a reviewer wrote for this project before looking at the code. On first contact the tool caught 26 of 29 and wrongly flagged 2 of 13 clean pairs. It has since been changed because of them, so the numbers in the table no longer show how it does on unseen text.
- **Second independent set, 21 pairs, not included in the repository:** the same review was repeated with new pairs after the first round of fixes. The tool caught 14 of 14 errors and flagged 0 of 7 clean pairs. The reviewer reported this result; \`npm run bench\` does not reproduce it.
- **Development:** 29 notices used for tuning. The first 16 were written before any tuning. On its first run the tool caught 8 of 8 planted errors in them and raised 16 false alarms in 178 rows. Two earlier held-out sets of 8 were later opened and moved here; they had given 7 false alarms in 94 rows and 6 in 93. So was one notice of the present set, see above.

### Every false alarm and miss

${results.filter((r) => r.falseAlarms.length || (r.outcome && r.outcome !== "caught")).map((r) => `- \`${r.id}\` (${r.set}): ${[...(r.outcome && r.outcome !== "caught" ? [`${r.outcome === "review" ? "only sent to review" : r.outcome}: the planted ${r.planted}`] : []), ...r.falseAlarms].join("; ")}`).join("\n") || "None."}

### All cases

| Case | Set | Languages | Planted error | Result | False alarms |
|---|---|---|---|---|---|
${results.map((r) => `| ${r.id} | ${r.set} | ${r.langs.join(", ")} | ${r.planted ?? "none"} | ${r.outcome === null ? "clean" : r.outcome === "caught" ? "caught" : `**${r.outcome}**`} | ${r.falseAlarms.length} |`).join("\n")}

## Generated notices

${g.notices} clean notices and ${g.errors} with one planted error, each in three languages, built from structured facts by code kept apart from the reader (\`bench/generate.ts\`, seed 20270101). They cover number words, native digits, 12 and 24-hour times, shared ranges such as "9 to 11:30 a.m." and all-number dates, but every notice follows one template. These numbers show that the formats are read correctly. They say little about free text.

Clean notices wrongly flagged: ${g.cleanFlagged} of ${g.notices}. With digits only: ${g.naiveFlagged} of ${g.notices}. On the notices with an error, ${g.changedFalse} of ${g.changedRows} fact rows were false alarms.

The false alarms in the tables below are counted on the ${g.notices} clean notices.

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

const json = { schema: "notice-parity-benchmark/1", generated: { notices: g.notices, errors: g.errors, cleanFlagged: g.cleanFlagged, naiveFlagged: g.naiveFlagged, changedRows: g.changedRows, changedFalse: g.changedFalse, changedFlagged: g.changedFlagged, byLanguage: g.byLang, byType: g.byType }, handWritten: { development: dev, heldOut: held, independent: outside } };
if (process.argv.includes("--write")) {
  writeFileSync(new URL("../BENCHMARK.md", import.meta.url), md);
  writeFileSync(new URL("./results.json", import.meta.url), JSON.stringify(json, null, 2) + "\n");
}
for (const [label, x] of [["development", dev], ["held out", held], ["independent", outside]] as const) {
  console.log(`${label}: ${x.caught}/${x.planted} caught, ${x.review} sent to review, ${x.unnamed} unnamed, ${x.missed} missed; clean notices flagged ${x.clean.flagged}/${x.clean.notices}; false alarms ${x.clean.falseAlarms}/${x.clean.rows} rows on clean, ${x.changed.falseAlarms}/${x.changed.rows} on changed; digits only flags ${x.clean.digitsOnlyFlagged}/${x.clean.notices} clean`);
}
console.log(`generated: ${all.caught}/${all.planted} caught, clean flagged ${g.cleanFlagged}/${g.notices}, ${all.falseAlarms} false alarms in ${all.facts} facts on clean, ${g.changedFalse}/${g.changedRows} rows on changed, digits only ${g.naiveFlagged}/${g.notices}`);
g.examples.slice(0, 5).forEach((e) => console.log(e));
