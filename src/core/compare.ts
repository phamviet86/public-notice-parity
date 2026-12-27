import { extractFacts } from "./extract.ts";
import { detectLanguage, getLanguage, LANGUAGES } from "./lang/index.ts";
import { fold } from "./text.ts";
import { explainFix, explainRow, explainWarning } from "./messages.ts";
import type {
  Cell, CellFact, CheckOptions, Fact, FactType, Fix, Reading, Report, ReportStatus, Row, RowStatus, VersionInfo, VersionInput, Warning,
} from "./types.ts";

export const DISCLAIMER =
  "This checks facts, not meaning. A match does not mean the translation is right. Ask a person who reads each language before you publish.";

/** Longest text accepted for one version, in UTF-16 units. */
export const MAX_LENGTH = 20_000;

const DOLLARS = new Set(["USD", "CAD", "AUD", "MXN"]);

function sameCurrency(a: string, b: string): string | null {
  if (a === b) return a;
  for (const [x, y] of [[a, b], [b, a]]) {
    if (x === "$" && (DOLLARS.has(y) || y === "DOLLAR" || y === "PESO")) return y;
    if (x === "DOLLAR" && DOLLARS.has(y) && y !== "MXN") return y;
    if (x === "PESO" && y === "MXN") return y;
    if (x === "¥" && (y === "CNY" || y === "JPY")) return y;
    if (x === "DIRHAM" && (y === "AED" || y === "MAD")) return y;
    if (x === "RIYAL" && y === "SAR") return y;
  }
  return null;
}

/** The more exact of two values when they can be the same fact, otherwise null. */
export function unify(a: Reading, b: Reading): Reading | null {
  if (a.type !== b.type) return null;
  if (a.value === b.value) return a;
  if (a.type === "date") {
    const [x, y] = [a, b].map((r) => ({ r, year: r.value.startsWith("--") ? null : r.value.slice(0, 4), rest: r.value.replace(/^(?:--|\d{4}-)/, "") }));
    if (x.rest !== y.rest || (x.year && y.year)) return null;
    return x.year ? a : b;
  }
  if (a.type === "amount") {
    const [ca, va] = a.value.split(":");
    const [cb, vb] = b.value.split(":");
    const cur = va === vb ? sameCurrency(ca, cb) : null;
    return cur ? { type: "amount", value: `${cur}:${va}` } : null;
  }
  if (a.type === "phone") {
    const [long, short] = [a, b].sort((x, y) => y.value.length - x.value.length);
    if (long.value.replace("+", "") === short.value.replace("+", "")) return long;
    if (short.value.startsWith("+")) return null;
    const l = long.value.replace("+", "");
    const s = short.value.replace(/^0/, "");
    const extra = l.length - s.length;
    // National and international forms: the difference must be a country code.
    return s.length >= 8 && l.endsWith(s) && extra >= 1 && extra <= 3 && (long.value.startsWith("+") || l.startsWith("1")) ? long : null;
  }
  return null;
}

interface Item extends Fact { version: number; pos: number }

/** One fact, once in each version at most. */
interface Unit { type: FactType; value: Reading; all: Reading[]; items: (Item | null)[] }

function place(units: Unit[], item: Item, readings: Reading[], needGap: boolean): boolean {
  let best: { u: Unit; value: Reading; cost: number } | null = null;
  for (const u of units) {
    if (u.items[item.version]) continue;
    for (const r of readings) {
      const hit = u.all.map((x) => unify(x, r)).find((x) => x !== null);
      if (!hit) continue;
      const others = u.items.filter((x): x is Item => x !== null);
      const cost = Math.min(...others.map((o) => Math.abs(o.pos - item.pos))) - others.length * 0.05;
      if (!best || cost < best.cost) best = { u, value: hit, cost };
    }
  }
  if (!best) return false;
  if (needGap && best.u.items.filter(Boolean).length === 0) return false;
  best.u.items[item.version] = item;
  best.u.value = best.value;
  best.u.all = best.u.all.length > 1 && readings.length > 1
    ? best.u.all.filter((x) => readings.some((r) => unify(x, r))) : [best.value];
  return true;
}

function buildUnits(items: Item[], n: number): Unit[] {
  const units: Unit[] = [];
  const add = (item: Item) =>
    units.push({ type: item.type, value: item.readings[0], all: item.readings, items: Array.from({ length: n }, (_, v) => (v === item.version ? item : null)) });
  const specific = (i: Item) => (i.type === "date" && !i.readings[0].value.startsWith("--") ? 0 : i.type === "phone" && i.readings[0].value.startsWith("+") ? 0 : 1);

  // From the clearest facts to the vaguest, so that vague ones join clear ones.
  const clear = items.filter((i) => !i.soft && i.readings.length === 1 && !i.alts.length).sort((a, b) => specific(a) - specific(b));
  const withAlts = items.filter((i) => !i.soft && i.readings.length === 1 && i.alts.length).sort((a, b) => specific(a) - specific(b));
  const vague = items.filter((i) => !i.soft && i.readings.length > 1);
  for (const i of clear) if (!place(units, i, i.readings, false)) add(i);
  const later: Item[] = [];
  for (const i of withAlts) if (!place(units, i, i.readings, false)) later.push(i);
  for (const i of later) if (!place(units, i, i.readings, false) && !place(units, i, i.alts, false)) add(i);
  for (const i of vague) if (!place(units, i, i.readings, false) && !(i.alts.length && place(units, i, i.alts, false))) add(i);
  // A second chance for facts whose other reading only turned up later.
  for (const u of [...units]) {
    const its = u.items.filter((x): x is Item => x !== null);
    if (its.length === n || its.some((x) => !x.alts.length)) continue;
    const other = units.find((o) => o !== u && apart(u, o) && its.every((it) => it.alts.some((r) => o.all.some((x) => unify(x, r)))));
    if (!other) continue;
    for (const it of its) place([other], it, it.alts, true);
    units.splice(units.indexOf(u), 1);
  }
  for (const i of items.filter((x) => x.soft)) if (!place(units, i, i.readings, true)) place(units, i, i.alts, true);
  // A link that differs only by its language part ("/en/", "/es/").
  mergeBy(units, (a, b) => a.type === "url" && b.type === "url" && neutral(a) !== null && neutral(a) === neutral(b));
  return units;
}

const neutral = (u: Unit): string | null => u.items.flatMap((x) => x?.alts ?? []).find((r) => r.type === "url")?.value ?? null;
const apart = (a: Unit, b: Unit) => a.items.every((x, v) => !(x && b.items[v]));

function mergeBy(units: Unit[], test: (a: Unit, b: Unit) => boolean): void {
  for (let i = 0; i < units.length; i++) for (let j = units.length - 1; j > i; j--) {
    if (apart(units[i], units[j]) && test(units[i], units[j])) {
      units[i].items = units[i].items.map((x, v) => x ?? units[j].items[v]);
      units.splice(j, 1);
    }
  }
}

interface Group { units: Unit[] }

const NUMERIC = new Set<FactType>(["number", "amount", "percent", "phone", "time", "date"]);
const digitsOf = (r: Reading) => r.value.replace(/^[^:]*:(?=\d+(?:\.|$))/, "").replace(/\D/g, "");

/** Pairs facts found only in some versions with the facts that stand in their place in the others. */
function groupUnits(units: Unit[], n: number): Group[] {
  const versionsOf = (u: Unit) => u.items.flatMap((x, v) => (x ? [v] : []));
  const group = new Map<Unit, Group>(units.map((u) => [u, { units: [u] }]));
  const open = units.filter((u) => versionsOf(u).length < n).map((u) => {
    const at = u.items.filter((x): x is Item => x !== null).map((x) => x.pos);
    return { u, pos: at.reduce((x, y) => x + y, 0) / at.length };
  }).sort((a, b) => a.pos - b.pos);
  const pairs: { a: Unit; b: Unit; cost: number }[] = [];
  open.forEach((x, i) => {
    for (let j = i + 1; j < open.length && open[j].pos - x.pos < 0.3; j++) {
      const y = open[j];
      if (!apart(x.u, y.u)) continue;
      let cost = y.pos - x.pos;
      // A bare hour is a number that can stand where another version has a time.
      const hour = [[x.u, y.u], [y.u, x.u]].some(([a, b]) => b.type === "time" && a.items.some((i) => i?.alts.some((r) => r.type === "time")));
      if (x.u.type !== y.u.type && !hour) {
        if (!NUMERIC.has(x.u.type) || !NUMERIC.has(y.u.type) || digitsOf(x.u.value) !== digitsOf(y.u.value)) continue;
        cost += 0.1;
      }
      if (cost < 0.3) pairs.push({ a: x.u, b: y.u, cost });
    }
  });
  pairs.sort((p, q) => p.cost - q.cost);
  for (const { a, b } of pairs) {
    const [ga, gb] = [group.get(a)!, group.get(b)!];
    if (ga === gb || !ga.units.every((x) => gb.units.every((y) => apart(x, y)))) continue;
    ga.units.push(...gb.units);
    for (const u of gb.units) group.set(u, ga);
  }
  return [...new Set(group.values())];
}

function context(text: string, start: number, end: number): { before: string; after: string } {
  const b = text.slice(Math.max(0, start - 40), start).replace(/\s+/g, " ");
  const a = text.slice(end, end + 40).replace(/\s+/g, " ");
  return {
    before: start > 40 ? "…" + b.replace(/^\S{0,15}\s/, "") : b,
    after: end + 40 < text.length ? a.replace(/\s\S{0,15}$/, "") + "…" : a,
  };
}

function weekdayOf(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
}

/** Puts a date without a year in the year closest to the reference date. */
function withYear(value: string, ref?: string): string | null {
  if (/^\d{4}-\d\d-\d\d$/.test(value)) return valid(value) ? value : null;
  if (!ref || !/^--\d\d-\d\d$/.test(value)) return null;
  const at = Date.parse(ref);
  const y = +ref.slice(0, 4);
  return [y - 1, y, y + 1].map((x) => `${x}${value.slice(1)}`).filter(valid)
    .sort((a, b) => Math.abs(Date.parse(a) - at) - Math.abs(Date.parse(b) - at))[0] ?? null;
}

function valid(date: string): boolean {
  const d = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === date;
}

function checkWeekdays(text: string, facts: Fact[], version: number, ref?: string): Warning[] {
  const out: Warning[] = [];
  const dates = facts.filter((f) => f.type === "date" && !f.soft);
  const weekdays = facts.filter((f) => f.type === "weekday");
  const leads = (w: Fact, d: Fact) => w.end <= d.start && d.start - w.end < 10 && /^[\s,.،،(]*(?:the |el |le |día |dia |ngày |يوم )?\s*$/i.test(text.slice(w.end, d.start));
  // "April 5, 2027 Tuesday", but not a weekday that opens the next date, a list of days, or "Mondays".
  const trails = (w: Fact, d: Fact) => w.start >= d.end && /^[^\S\n]*(?:[(（,،，]\s*)?(?:يوم\s+)?$/.test(text.slice(d.end, w.start)) &&
    !dates.some((x) => leads(w, x)) && !weekdays.some((x) => x.start >= w.end && x.start - w.end < 8) && !/days$/i.test(w.text);
  for (const d of dates) {
    const w = weekdays.find((f) => leads(f, d)) ?? weekdays.find((f) => trails(f, d));
    if (!w) continue;
    const days = d.readings.map((r) => withYear(r.value, ref));
    if (days.some((x) => x === null)) continue;
    const written = +w.readings[0].value;
    if (days.some((x) => weekdayOf(x!) === written)) continue;
    const actual = weekdayOf(days[0]!);
    if (out.some((x) => x.dateText === d.text)) continue;
    out.push({ kind: "weekday-date", version, dateText: d.text, weekdayText: w.text, date: days[0]!, written, actual, message: "" });
  }
  return out;
}

export function checkNotices(inputs: VersionInput[], options: CheckOptions = {}): Report {
  if (inputs.length < 2 || inputs.length > 10) throw new Error("Give between 2 and 10 versions of the notice.");
  const n = inputs.length;
  const source = options.source ?? null;
  if (source !== null && !(Number.isInteger(source) && source >= 0 && source < n)) throw new Error("The source version does not exist.");
  if (options.referenceDate && !valid(options.referenceDate)) throw new Error("The reference date must be a real date written as YYYY-MM-DD.");

  const versions: VersionInfo[] = [];
  const all: Fact[][] = [];
  inputs.forEach((v, index) => {
    if (!v.text.trim()) throw new Error(`Version ${index + 1}${v.name ? ` (${v.name})` : ""} has no text.`);
    if (v.text.includes("\0")) throw new Error(`Version ${index + 1}${v.name ? ` (${v.name})` : ""} contains NUL characters. It may be saved as UTF-16. Save it as UTF-8 text.`);
    if (v.text.length > MAX_LENGTH) throw new Error(`Version ${index + 1} is longer than ${MAX_LENGTH} characters. Check it in parts.`);
    const found = v.lang ? null : detectLanguage(v.text);
    const pack = getLanguage(v.lang ?? found!.code);
    if (!pack) throw new Error(`Language "${v.lang}" is not supported. Use one of: ${LANGUAGES.map((l) => l.code).join(", ")}.`);
    const facts = extractFacts(v.text, pack);
    all.push(facts);
    versions.push({
      index, name: v.name ?? pack.english, lang: pack.code, langDetected: !v.lang, langCertain: found ? found.certain : true,
      dir: pack.dir, facts: facts.filter((f) => !f.soft).length,
    });
  });

  const items = all.flatMap((facts, version) => facts.map((f): Item => ({ ...f, version, pos: f.start / inputs[version].text.length })));
  const units = buildUnits(items, n);
  const groups = groupUnits(units, n);
  const digits = inputs.map((v) => fold(v.text));
  /** Whether a version gives this year anywhere, for example only in its heading. */
  const statesYear = (v: number, year: string) => digits[v].includes(year) || all[v].some((f) => f.type === "date" && f.readings.some((r) => r.value.startsWith(year)));
  const cellFact = (i: Item): CellFact => ({
    text: i.text, start: i.start, end: i.end, values: i.readings.map((r) => r.value), ...context(inputs[i.version].text, i.start, i.end),
  });

  const firstAt = (g: Group) => {
    const its = g.units.flatMap((u) => u.items.filter((x): x is Item => x !== null));
    const lead = its.find((x) => x.version === (source ?? 0));
    return lead?.pos ?? Math.min(...its.map((x) => x.pos));
  };
  groups.sort((a, b) => firstAt(a) - firstAt(b));

  const rows: Row[] = groups.map((g, i) => makeRow(g, `r${i + 1}`, n, source, units, statesYear, cellFact));

  // Repeats of the same matching fact share one row.
  for (let i = 0; i < rows.length; i++) for (let j = rows.length - 1; j > i; j--) {
    const [a, b] = [rows[i], rows[j]];
    if (a.status === "match" && b.status === "match" && a.type === b.type && a.value === b.value) {
      a.cells.forEach((c, v) => c.facts.push(...b.cells[v].facts));
      a.count += b.count;
      rows.splice(j, 1);
    }
  }

  const warnings = all.flatMap((facts, v) => checkWeekdays(inputs[v].text, facts, v, options.referenceDate));
  const summary = { match: 0, resolved: 0, ambiguous: 0, mismatch: 0, warnings: warnings.length };
  for (const r of rows) summary[r.status]++;
  const status: ReportStatus = !rows.length ? "no-facts"
    : summary.mismatch || warnings.length ? "mismatch" : summary.ambiguous ? "ambiguous" : "match";
  const fixes = rows.flatMap((r) => makeFixes(r, source));
  for (const r of rows) r.message = explainRow(r, versions, source);
  for (const f of fixes) f.message = explainFix(f, rows.find((r) => r.id === f.row)!, versions);
  for (const w of warnings) w.message = explainWarning(w, versions);
  return { schema: "notice-parity/1", status, source, versions, summary, rows, warnings, fixes, disclaimer: DISCLAIMER };
}

/** Readings of the fact's own type, with the negative one when a dash before it may be a minus sign. */
const open = (item: Item) => (item.dash === "maybe" ? [...item.readings, ...item.alts.filter((r) => r.type === item.type)] : item.readings);

/**
 * False when the item could stand with another unit just as well: "03/04" next to "3 avril" in one
 * version and "4 de marzo" in another. Such a fact says nothing about which of them is right.
 */
function firm(item: Item, u: Unit, units: Unit[]): boolean {
  return !units.some((o) => o !== u && o.type === item.type && !o.items[item.version] && !unify(o.value, u.value) &&
    o.items.every((x, v) => !x || v === item.version || !u.items[v]) &&
    open(item).some((r) => o.all.some((x) => unify(x, r))));
}

/** "3/4/2027" and "03/04/27" are the same writing; "3 April 2027" is not. Nor are "1,250" and "1.250". */
function notation(text: string): string {
  const s = fold(text);
  if (!/\d\s*[/.-]\s*\d/.test(s)) return s.replace(/[^\d.,' ]+/g, "").replace(/^\D+|\D+$/g, "");
  return s.replace(/\D+/g, "/").replace(/^\/|\/$/g, "").split("/").map((x, i) => (i === 2 && x.length === 2 ? `20${x}` : x.replace(/^0+(?=\d)/, ""))).join("/");
}

/** Versions with one reading whose text is only the ambiguous text of another version, copied. */
function copies(items: (Item | null)[]): Set<number> {
  const vague = items.filter((x): x is Item => !!x && x.readings.length > 1 && x.type !== "time");
  const digits = (x: Item) => x.type !== "date" || /\d\s*[/.-]\s*\d/.test(fold(x.text));
  return new Set(items.flatMap((x, v) => (x && x.readings.length === 1 && digits(x) &&
    vague.some((y) => y.type === x.type && notation(y.text) === notation(x.text)) ? [v] : [])));
}

function makeRow(g: Group, id: string, n: number, source: number | null, units: Unit[], statesYear: (v: number, year: string) => boolean, cellFact: (i: Item) => CellFact): Row {
  const owner: (Unit | null)[] = Array.from({ length: n }, (_, v) => g.units.find((u) => u.items[v]) ?? null);
  const item = (v: number) => owner[v]?.items[v] ?? null;
  const base = { id, type: g.units[0].type, count: 1, odd: [] as number[], resolvedBy: [] as number[], reason: null as Row["reason"], message: "" };
  const cell = (v: number, state: Cell["state"]): Cell => ({ version: v, state, facts: item(v) ? [cellFact(item(v)!)] : [] });
  const every = Array.from({ length: n }, (_, v) => v);

  const copied = copies(every.map(item));

  if (g.units.length === 1 && every.every((v) => item(v))) {
    const u = g.units[0];
    // "-€50" in one version and "€50" in another: a list marker, or a lost minus sign.
    const maybe = every.filter((v) => item(v)!.dash === "maybe");
    if (maybe.length && !/^(?:[^:]*:)?-/.test(u.value.value) && every.some((v) => !item(v)!.dash)) {
      return { ...base, status: "ambiguous", value: null, reason: "sign-unclear", cells: every.map((v) => cell(v, maybe.includes(v) ? "ambiguous" : "ok")) };
    }
    const vague = every.filter((v) => item(v)!.readings.length > 1 && item(v)!.type === u.type);
    // Only some versions give the year, and the others give it nowhere.
    const year = u.type === "date" && /^\d{4}-/.test(u.value.value) ? u.value.value.slice(0, 4) : null;
    const without = every.filter((v) => year && item(v)!.type === "date" && item(v)!.readings.every((r) => r.value.startsWith("--")) && !statesYear(v, year));
    const review = { ...base, status: "ambiguous" as RowStatus, value: null, reason: "year-missing" as const, cells: every.map((v) => cell(v, without.includes(v) ? "ambiguous" : "ok")) };
    if (!vague.length) return without.length ? review : { ...base, status: "match", value: u.value.value, cells: every.map((v) => cell(v, "ok")) };
    const clear = every.filter((v) => !vague.includes(v) && !item(v)!.soft);
    // "03/04" copied into a language that reads it day first settles nothing.
    const settled = clear.filter((v) => !copied.has(v));
    const states = every.map((v) => cell(v, vague.includes(v) ? "ambiguous" : "ok"));
    if (settled.length && without.length) return review;
    if (settled.length) return { ...base, reason: "two-readings", status: "resolved", value: u.value.value, cells: states, resolvedBy: settled };
    // Every version leaves out "morning" or "evening" in the same way.
    if (u.type === "time" && !clear.length) return { ...base, status: "match", value: u.value.value, cells: every.map((v) => cell(v, "ok")) };
    return { ...base, status: "ambiguous", value: null, reason: "two-readings", cells: states };
  }

  // The unit that more than half of the versions share, or the source's. A fact that fits two units has no vote.
  const votes = new Map<Unit | null, number>();
  const fixed = every.map((v) => !item(v) || firm(item(v)!, owner[v]!, units));
  // A copy of a text that fits two units is no better than that text.
  const counts = every.map((v) => fixed[v] && !(copied.has(v) && every.some((x) => !fixed[x] && notation(item(x)!.text) === notation(item(v)!.text))));
  every.forEach((v) => { if (counts[v]) votes.set(owner[v], (votes.get(owner[v]) ?? 0) + 1); });
  const [top, count] = [...votes].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
  const known = source !== null ? counts[source] : n >= 3 && count > n / 2;
  const right = known ? (source !== null ? owner[source] : top) : undefined;
  const fits = (v: number) => owner[v] === right || (!counts[v] && !!right && open(item(v)!).some((r) => right.all.some((x) => unify(x, r))));
  const odd = known ? every.filter((v) => !fits(v)) : [];
  const cells = every.map((v) => {
    if (!known) return cell(v, item(v) ? "different" : "missing");
    if (fits(v)) return cell(v, right ? "ok" : "absent");
    return cell(v, item(v) ? "different" : "missing");
  });
  // The agreed text itself has two readings and nothing but copies of it, so there is no value to give.
  const agreed = every.filter((v) => cells[v].state === "ok" && item(v));
  const vague = agreed.filter((v) => item(v)!.type === right?.type && item(v)!.readings.length > 1);
  const unsettled = !!right && (right.all.length > 1 || (vague.length > 0 && agreed.every((v) => vague.includes(v) || copied.has(v))));
  const signed = !!right && agreed.length > 0 && agreed.every((v) => item(v)!.dash === "maybe") && !/^(?:[^:]*:)?-/.test(right.value.value);
  return {
    ...base, type: (right ?? g.units[0]).type, status: "mismatch" as RowStatus, value: unsettled || signed ? null : right?.value.value ?? null, cells, odd,
    reason: unsettled ? "two-readings" : signed ? "sign-unclear" : null,
  };
}

function makeFixes(r: Row, source: number | null): Fix[] {
  if (r.status === "match" || r.status === "resolved") return [];
  const fact = (v: number) => r.cells[v].facts[0]?.text ?? null;
  if (r.status === "ambiguous") {
    const clear = r.reason === "year-missing" || r.reason === "sign-unclear" ? r.cells.find((c) => c.state === "ok") : undefined;
    return r.cells.filter((c) => c.state === "ambiguous").map((c) => ({
      row: r.id, version: c.version, action: "check", type: r.type, found: fact(c.version), expected: null,
      example: clear ? { version: clear.version, text: clear.facts[0].text } : null, message: "",
    }));
  }
  if (!r.odd.length) {
    return r.cells.map((c) => ({ row: r.id, version: c.version, action: "check", type: r.type, found: fact(c.version), expected: null, example: null, message: "" }));
  }
  // Show the text that can be read in two ways when that is the problem, and otherwise a clear one.
  const several = (c: Cell) => (c.facts[0]?.values.length ?? 0) > 1;
  const fine = r.cells.filter((c) => c.state === "ok");
  const copy = (c: Cell) => fine.some((x) => x !== c && several(x) && notation(x.facts[0].text) === notation(c.facts[0]?.text ?? ""));
  const suits = (c: Cell) => (r.reason === "two-readings" ? several(c) : !several(c) && !copy(c));
  const good = (source !== null && suits(r.cells[source]) ? r.cells[source] : fine.find(suits)) ?? (source !== null ? r.cells[source] : fine[0]);
  const example = good?.facts[0] ? { version: good.version, text: good.facts[0].text } : null;
  return r.odd.map((v) => ({
    row: r.id, version: v, action: !example || r.value === null ? "check" : fact(v) === null ? "add" : "replace", type: r.type, found: fact(v), expected: r.value, example, message: "",
  }));
}
