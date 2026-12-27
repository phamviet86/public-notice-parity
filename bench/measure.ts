import { readdirSync, readFileSync } from "node:fs";
import { checkNotices, type FactType, type Report, type Row } from "../src/core/index.ts";
import { unify } from "../src/core/compare.ts";
import { KEYS, LANGS, makeFacts, plant, random, write, type FactKey, type Lang } from "./generate.ts";

export interface Case {
  id: string;
  set: "development" | "held-out";
  title: string;
  planted: null | { version: number; type: FactType; right: string; wrong: string };
  versions: { lang: string; text: string }[];
}

const dir = new URL("./cases/", import.meta.url);
export function loadCases(): Case[] {
  return readdirSync(dir).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8")));
}

/** A row is about the planted error when the changed version shows the wrong value or lacks the right one. */
function about(r: Row, p: NonNullable<Case["planted"]>): boolean {
  if (r.status !== "mismatch") return false;
  const same = (value: string, target: string) => unify({ type: p.type, value }, { type: p.type, value: target }) !== null;
  const cell = r.cells[p.version];
  const wrong = cell.facts.some((f) => f.values.some((v) => same(v, p.wrong)));
  const right = r.type === p.type && !cell.facts.some((f) => f.values.some((v) => same(v, p.right))) &&
    r.cells.some((c) => c.version !== p.version && c.facts.some((f) => f.values.some((v) => same(v, p.right))));
  return (wrong || right) && (r.odd.length === 0 || r.odd.includes(p.version));
}

export interface CaseResult { id: string; planted: string | null; caught: boolean | null; falseAlarms: string[]; review: number; facts: number }

export function runCase(c: Case): CaseResult {
  const report = checkNotices(c.versions);
  const hits = c.planted ? report.rows.filter((r) => about(r, c.planted!)) : [];
  const others = report.rows.filter((r) => r.status === "mismatch" && !hits.includes(r));
  const warnings = report.warnings.filter((w) => !(c.planted && w.version === c.planted.version && /date|weekday/.test(c.planted.type)));
  return {
    id: c.id, planted: c.planted && `${c.planted.type} (${c.versions[c.planted.version].lang})`, caught: c.planted ? hits.length > 0 : null,
    falseAlarms: [...others.map((r) => `${r.type}: ${r.cells.map((x) => `${c.versions[x.version].lang} ${x.facts.map((f) => f.text).join(" + ") || "none"}`).join(", ")}`), ...warnings.map((w) => w.message)],
    review: report.rows.filter((r) => r.status === "ambiguous").length, facts: report.rows.length,
  };
}

export interface Tally { planted: number; caught: number; facts: number; falseAlarms: number }
const zero = (): Tally => ({ planted: 0, caught: 0, facts: 0, falseAlarms: 0 });

const TYPE: Record<FactKey, FactType> = { date: "date", weekday: "weekday", time: "time", phone: "phone", amount: "amount", percent: "percent", number: "number", url: "url", email: "email" };
/** Facts of each type in a generated notice: two dates and two times, one of the rest. */
const PER_NOTICE: Record<FactKey, number> = { date: 2, weekday: 1, time: 2, phone: 1, amount: 1, percent: 1, number: 1, url: 1, email: 1 };

export interface GeneratedResult { notices: number; errors: number; byLang: Record<Lang, Tally>; byType: Record<FactKey, Tally>; cell: Record<Lang, Record<FactKey, Tally>>; examples: string[]; cleanFlagged: number; naiveFlagged: number }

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
    const hit = report.rows.filter((x) => x.status === "mismatch" && x.type === TYPE[key] && (x.odd.length === 0 || x.odd.includes(0)));
    for (const t of [cell[lang][key], byLang[lang], byType[key]]) { t.planted++; if (hit.length) t.caught++; }
    if (!hit.length && examples.length < 12) examples.push(`missed ${key} in ${lang}: ${bad[0].text.replace(/\n/g, " ")}`);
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
  return { notices, errors, byLang, byType, cell, examples, cleanFlagged, naiveFlagged };
}

/** What a check that only compares digit groups would do: true when it raises a flag. */
export function naiveFlags(texts: string[]): boolean {
  const groups = texts.map((t) => (t.replace(/[\u0660-\u0669\u0966-\u096f]/g, (d) => String((d.charCodeAt(0) - (d < "\u0900" ? 0x660 : 0x966)))).match(/\d+/g) ?? []).map(Number).sort((a, b) => a - b).join(" "));
  return new Set(groups).size > 1;
}
