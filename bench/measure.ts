import { readdirSync, readFileSync } from "node:fs";
import { checkNotices, type FactType, type Report, type Row } from "../src/core/index.ts";
import { unify } from "../src/core/compare.ts";
import { KEYS, LANGS, makeFacts, plant, random, write, type FactKey, type Facts, type Lang } from "./generate.ts";

export interface Planted { version: number; type: FactType; right: string; wrong: string | null }

export interface Case {
  id: string;
  set: "development" | "held-out" | "independent";
  title: string;
  /** `wrong` is null when the fact was left out. */
  planted: null | Planted;
  versions: { lang: string; text: string }[];
}

const dir = new URL("./cases/", import.meta.url);
/** One file per notice in cases/, and the reviewer's pairs in independent.json. */
export function loadCases(): Case[] {
  const own = readdirSync(dir).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8")));
  return [...own, ...JSON.parse(readFileSync(new URL("../independent.json", dir), "utf8"))];
}

/** Whether a row shows the planted error: the changed version has the wrong value, or lacks the right one that others have. */
function shows(r: Row, p: Planted): boolean {
  const has = (v: number, target: string | null) => target !== null && r.cells[v].facts.some((f) => f.values.some((value) => unify({ type: r.type, value }, { type: p.type, value: target }) !== null));
  const others = r.cells.some((c) => c.version !== p.version && has(c.version, p.right));
  return has(p.version, p.wrong) || (others && !has(p.version, p.right));
}

/**
 * caught: marked as a mismatch, and with three or more versions the changed one is named as odd.
 * unnamed: marked as a mismatch without naming the changed version. review: marked as unclear.
 */
export type Outcome = "caught" | "unnamed" | "review" | "missed";

export function judge(report: Report, p: Planted): { outcome: Outcome; about: Row[] } {
  const about = report.rows.filter((r) => (r.status === "mismatch" || r.status === "ambiguous") && shows(r, p));
  const wrong = about.filter((r) => r.status === "mismatch");
  const named = wrong.some((r) => (report.versions.length === 2 && !r.odd.length) || r.odd.includes(p.version));
  return { outcome: named ? "caught" : wrong.length ? "unnamed" : about.length ? "review" : "missed", about };
}

export interface CaseResult { id: string; planted: string | null; outcome: Outcome | null; falseAlarms: string[]; review: number; facts: number }

export function runCase(c: Case): CaseResult {
  const report = checkNotices(c.versions);
  const { outcome, about }: { outcome: Outcome | null; about: Row[] } = c.planted ? judge(report, c.planted) : { outcome: null, about: [] };
  const others = report.rows.filter((r) => !about.includes(r));
  const warnings = report.warnings.filter((w) => !(c.planted && w.version === c.planted.version && /date|weekday/.test(c.planted.type)));
  return {
    id: c.id, planted: c.planted && `${c.planted.type} (${c.versions[c.planted.version].lang})`, outcome,
    falseAlarms: [...others.filter((r) => r.status === "mismatch").map((r) => `${r.type}: ${r.cells.map((x) => `${c.versions[x.version].lang} ${x.facts.map((f) => f.text).join(" + ") || "none"}`).join(", ")}`), ...warnings.map((w) => w.message)],
    review: others.filter((r) => r.status === "ambiguous").length, facts: report.rows.length,
  };
}

export interface Tally { planted: number; caught: number; facts: number; falseAlarms: number }
const zero = (): Tally => ({ planted: 0, caught: 0, facts: 0, falseAlarms: 0 });

const TYPE: Record<FactKey, FactType> = { date: "date", weekday: "weekday", time: "time", phone: "phone", amount: "amount", percent: "percent", number: "number", url: "url", email: "email" };
/** The planted value in the form the report uses. */
function planted(key: FactKey, right: Facts, wrong: Facts): Planted {
  const clock = (t: number) => `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
  const value = (f: Facts): string => {
    if (key === "time") return clock(right.open !== wrong.open ? f.open : f.close);
    if (key === "amount") return `${f.amount.currency}:${f.amount.value}`;
    if (key === "phone") return f.phone.replace(/\D/g, "");
    if (key === "url") return f.url.replace(/^www\./, "");
    return String(f[key]);
  };
  return { version: 0, type: TYPE[key], right: value(right), wrong: value(wrong) };
}

/** Facts of each type in a generated notice: two dates and two times, one of the rest. */
const PER_NOTICE: Record<FactKey, number> = { date: 2, weekday: 1, time: 2, phone: 1, amount: 1, percent: 1, number: 1, url: 1, email: 1 };

export interface GeneratedResult { notices: number; errors: number; byLang: Record<Lang, Tally>; byType: Record<FactKey, Tally>; cell: Record<Lang, Record<FactKey, Tally>>; examples: string[]; cleanFlagged: number; naiveFlagged: number; changedRows: number; changedFalse: number; changedFlagged: number }

/** For each language, fact type and round: one clean notice in three languages, then the same notice with one error. */
export function runGenerated(rounds: number, seed = 20270101): GeneratedResult {
  const byLang = Object.fromEntries(LANGS.map((l) => [l, zero()])) as Record<Lang, Tally>;
  const byType = Object.fromEntries(KEYS.map((k) => [k, zero()])) as Record<FactKey, Tally>;
  const cell = Object.fromEntries(LANGS.map((l) => [l, Object.fromEntries(KEYS.map((k) => [k, zero()]))])) as Record<Lang, Record<FactKey, Tally>>;
  const examples: string[] = [];
  let notices = 0;
  let errors = 0;
  let cleanFlagged = 0;
  let naiveFlagged = 0;
  let changedRows = 0;
  let changedFalse = 0;
  let changedFlagged = 0;
  let s = seed;
  for (const lang of LANGS) for (const key of KEYS) for (let i = 0; i < rounds; i++) {
    const r = random(s++);
    const others = LANGS.filter((l) => l !== lang);
    const a = r.pick(others);
    const b = r.pick(others.filter((l) => l !== a));
    const langs: Lang[] = [lang, a, b];
    const facts = makeFacts(r);
    const texts = langs.map((l) => ({ lang: l, text: write(l, facts, r) }));

    const clean = checkNotices(texts);
    notices++;
    langs.forEach((l) => KEYS.forEach((k) => { cell[l][k].facts += PER_NOTICE[k]; byLang[l].facts += PER_NOTICE[k]; }));
    KEYS.forEach((k) => { byType[k].facts += PER_NOTICE[k]; });
    countFalse(clean, langs, texts);
    if (clean.status === "mismatch") cleanFlagged++;
    if (naiveFlags(texts.map((t) => t.text))) naiveFlagged++;

    const wrong = plant(facts, key, r);
    const bad = [{ lang, text: write(lang, wrong, r) }, ...texts.slice(1)];
    const report = checkNotices(bad);
    errors++;
    const { outcome, about } = judge(report, planted(key, facts, wrong));
    for (const t of [cell[lang][key], byLang[lang], byType[key]]) { t.planted++; if (outcome === "caught") t.caught++; }
    // Alarms about anything else on the changed notice.
    const extra = report.rows.filter((x) => x.status === "mismatch" && !about.includes(x)).length +
      report.warnings.filter((w) => !(w.version === 0 && /date|weekday/.test(key))).length;
    changedRows += report.rows.length;
    changedFalse += extra;
    if (extra) changedFlagged++;
    if (outcome !== "caught" && examples.length < 12) examples.push(`${outcome} ${key} in ${lang}: ${bad[0].text.replace(/\n/g, " ")}`);
  }
  function countFalse(report: Report, langs: Lang[], texts: { text: string }[]): void {
    for (const x of report.rows) {
      if (x.status !== "mismatch") continue;
      const k = x.type as FactKey;
      byType[k].falseAlarms++;
      for (const v of x.odd.length ? x.odd : [0, 1, 2]) { cell[langs[v]][k].falseAlarms++; byLang[langs[v]].falseAlarms++; }
      if (examples.length < 12) examples.push(`false ${k} (${x.odd.map((v) => langs[v])}): ${x.cells.map((c) => c.facts[0]?.text ?? "none").join(" | ")} :: ${texts[x.odd[0] ?? 0].text.replace(/\n/g, " ")}`);
    }
    for (const w of report.warnings) { byType.weekday.falseAlarms++; byLang[langs[w.version]].falseAlarms++; cell[langs[w.version]].weekday.falseAlarms++; }
  }
  return { notices, errors, byLang, byType, cell, examples, cleanFlagged, naiveFlagged, changedRows, changedFalse, changedFlagged };
}

/** What a check that only compares digit groups would do: true when it raises a flag. */
export function naiveFlags(texts: string[]): boolean {
  const groups = texts.map((t) => (t.replace(/[\u0660-\u0669\u0966-\u096f]/g, (d) => String((d.charCodeAt(0) - (d < "\u0900" ? 0x660 : 0x966)))).match(/\d+/g) ?? []).map(Number).sort((a, b) => a - b).join(" "));
  return new Set(groups).size > 1;
}
