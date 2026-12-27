import type { LanguagePack, Period } from "./lang/pack.ts";
import { B0, B1, W } from "./lang/pack.ts";
import { findChineseNumerals } from "./lang/zh.ts";
import { clean, rewrite, USED, WEAK, WORD, type Mapped } from "./text.ts";
import type { Fact, FactType, Reading } from "./types.ts";

/** A fact with its place in the folded text, used to see what stands next to it. */
interface Found extends Fact { from: number; to: number }

const cache = new Map<string, RegExp>();
function rx(source: string, flags = "gu"): RegExp {
  const key = flags + source;
  let r = cache.get(key);
  if (!r) cache.set(key, (r = new RegExp(source.normalize("NFC"), flags)));
  r.lastIndex = 0;
  return r;
}

const full = (source: string, text: string) => rx(`^(?:${source})$`, "u").test(text);
const any = (list: [string, unknown, unknown?][]) => list.map(([s]) => s).join("|");
const pad = (n: number) => String(n).padStart(2, "0");

const TLD = "com|org|net|edu|gov|info|example|test|int|io|eu|uk|vn|es|fr|mx|cn|in|us|ca|au|ar|co|ma|eg|ae|sa|health|school|city|gob|gouv";
const EMAIL = "[a-z0-9._%+-]+@[a-z0-9-]+(?:\\.[a-z0-9-]+)+";
const URL = `(?:https?://|www\\.)[^\\s<>"'\uE000，。；、（）()،؛。]+|(?<![\\w@.-])(?:[a-z0-9-]+\\.)+(?:${TLD})(?![\\w-])(?:/[^\\s<>"'，。；、（）()،؛]*)?`;

const DEGREES = /^[\d.,]+[\uE001\uE002]?\s*(?:℃|°|度)/;

/** Exact decimal text for digits with a fraction, times a whole number. */
function exact(int: string, frac: string, factor: bigint): string {
  const n = (BigInt(int + frac) * factor).toString().padStart(frac.length + 1, "0");
  const at = n.length - frac.length;
  const rest = n.slice(at).replace(/0+$/, "");
  return n.slice(0, at) + (rest && `.${rest}`);
}

class Reader {
  text: string;
  pack: LanguagePack;
  m: Mapped;
  /** Folded text with claimed parts blanked out. */
  s: string;
  facts: Found[] = [];
  b0: string;
  b1: string;

  constructor(text: string, pack: LanguagePack) {
    this.text = text;
    this.pack = pack;
    this.m = clean(text, pack.foldAccents);
    this.s = this.m.s;
    this.b0 = pack.unspaced ? "(?<![a-z0-9])" : B0;
    this.b1 = pack.unspaced ? "(?![a-z0-9])" : B1;
  }

  claim(from: number, to: number, type: FactType, values: string[], extra: { alts?: Reading[]; soft?: boolean; dash?: Fact["dash"] } = {}): Found {
    while (to > from && /[\s,.]/.test(this.s[to - 1]) && !/[ap]\.? ?m\.$/.test(this.s.slice(from, to))) to--;
    while (from < to && /\s/.test(this.s[from])) from++;
    const start = this.m.starts[from];
    const end = this.m.ends[to - 1];
    const f: Found = {
      type, text: this.text.slice(start, end), start, end, from, to,
      readings: [...new Set(values)].map((value) => ({ type, value })),
      alts: extra.alts ?? [], soft: extra.soft ?? false, dash: extra.dash,
    };
    this.facts.push(f);
    this.s = this.s.slice(0, from) + USED.repeat(to - from) + this.s.slice(to);
    return f;
  }

  original(from: number, to: number): string {
    return this.text.slice(this.m.starts[from], this.m.ends[to - 1]);
  }

  run(): Found[] {
    this.links();
    this.numberWords();
    this.weekdays();
    this.dates();
    this.percents();
    this.amounts();
    this.times();
    this.phones();
    this.numbers();
    return this.facts.sort((a, b) => a.start - b.start);
  }

  links(): void {
    for (const h of [...this.s.matchAll(rx(EMAIL))]) {
      this.claim(h.index, h.index + h[0].length, "email", [h[0].replace(/\.$/, "")]);
    }
    for (const h of [...this.s.matchAll(rx(URL))]) {
      const len = h[0].replace(/[.,;:!?]+$/, "").length;
      const raw = this.original(h.index, h.index + len).normalize("NFC").replace(/^https?:\/\//i, "").replace(/^www\./i, "");
      // Host in lower case, and no slash at the end of the path. A query or fragment is kept as it is.
      const value = raw.replace(/^[^/?#]+/, (host) => host.toLowerCase()).replace(/^([^?#]*)\/(?=[?#]|$)/, "$1");
      // Only the language of this version may be ignored: "/zh/" in a French notice is a real difference.
      const locale = `${this.pack.code}(?:[-_][a-z]{2,4})?`;
      const neutral = value
        .replace(new RegExp(`^${locale}\\.(?=[^/?#]+\\.)`), "*.")
        .replace(new RegExp(`^([^?#]*?)/${locale}(?=[/?#]|$)`, "i"), "$1/*");
      this.claim(h.index, h.index + len, "url", [value], { alts: neutral === value ? [] : [{ type: "url", value: neutral }] });
    }
  }

  /** Turns number words into digits, so that every later pattern only has to deal with digits. */
  numberWords(): void {
    const { pack, s } = this;
    const edits: { from: number; to: number; text: string }[] = [];
    if (pack.code === "zh") {
      for (const n of findChineseNumerals(s)) edits.push({ from: n.from, to: n.to, text: n.value + (n.weak ? WEAK : WORD) });
    } else {
      const tokens = [...s.matchAll(/[\p{L}\p{M}]+/gu)].map((t) => ({ w: t[0], from: t.index, to: t.index + t[0].length }));
      for (let i = 0; i < tokens.length; i++) {
        let key = "";
        let best: { n: number; key: string; skip: number } | null = null;
        for (let n = 0; n < 8 && i + n < tokens.length; n++) {
          if (n) {
            const gap = s.slice(tokens[i + n - 1].to, tokens[i + n].from);
            if (!/^(?: +|-|')$/.test(gap)) break;
            key += gap === "'" ? "'" : " ";
          }
          key += tokens[i + n].w;
          if (pack.words.has(key)) best = { n, key, skip: 0 };
          else if (pack.wordPrefixes?.includes(key[0]) && (key[0] === "و" || key.length > 3) && pack.words.has(key.slice(1)) && !best) best = { n, key: key.slice(1), skip: 1 };
          else if (best?.skip && pack.words.has(key.slice(1))) best = { n, key: key.slice(1), skip: 1 };
        }
        if (!best) {
          const w = tokens[i];
          if (pack.dualNoun?.test(w.w)) edits.push({ from: w.from, to: w.to, text: 2 + WEAK });
          continue;
        }
        const from = tokens[i].from + best.skip;
        const to = tokens[i + best.n].to;
        const word = pack.words.get(best.key)!;
        const use = pack.wordUse?.(best.key, s.slice(Math.max(0, from - 24), from), s.slice(to, to + 14)) ?? (word.weak ? "weak" : "strong");
        if (use !== "skip") edits.push({ from, to, text: (best.skip ? " " : "") + word.value + (use === "weak" ? WEAK : WORD) });
        i += best.n;
      }
    }
    this.m = rewrite({ ...this.m, s }, edits);
    this.s = this.m.s;
  }

  weekdays(): void {
    this.pack.weekdays.forEach((p, i) => {
      for (const h of [...this.s.matchAll(rx(`${this.b0}(?:${p})${this.pack.unspaced ? "" : this.b1}`))]) {
        this.claim(h.index, h.index + h[0].length, "weekday", [String(i + 1)]);
      }
    });
    this.pack.weekdayShort?.forEach((p, i) => {
      // Short names need a capital and a neighbour that belongs to a date or a range.
      const near = `(?:${this.b0}(?:${p})(?!\\p{L})(?=\\.?,?\\s*(?:\\d|-|&|/|to |a |al |au |đến |and |\\uE000))|(?<=(?:-|&|/|to |al |au |đến )\\s*)(?:${p})${this.b1})`;
      for (const h of [...this.s.matchAll(rx(near))]) {
        const orig = this.original(h.index, h.index + h[0].length);
        // Spanish and French write "lun. 5 de mayo" with a small letter and a full stop.
        if (/^\p{Lu}/u.test(orig) || /^\.,?\s*\d/.test(this.s.slice(h.index + h[0].length))) this.claim(h.index, h.index + h[0].length, "weekday", [String(i + 1)]);
      }
    });
  }

  dates(): void {
    const { pack } = this;
    const ymd = (y: string | undefined, m: number, d?: number) =>
      `${y ?? "-"}-${pad(m)}${d ? `-${pad(d)}` : ""}`;

    for (const h of [...this.s.matchAll(/(?<!\d)((?:19|20)\d\d)([-/.])(\d{1,2})\2(\d{1,2})(?!\d)/g)]) {
      if (+h[3] <= 12 && +h[4] <= 31 && +h[3] && +h[4]) this.claim(h.index, h.index + h[0].length, "date", [ymd(h[1], +h[3], +h[4])]);
    }

    for (const p of pack.dates) {
      for (const h of [...this.s.matchAll(rx(p))]) {
        const g = h.groups!;
        const mon = g.mn ? +g.mn : pack.months.findIndex((x, i) => full(x, g.mon) || (pack.monthsShort && full(pack.monthsShort[i], g.mon))) + 1;
        const base = h.index + h[0].indexOf(g.days);
        const nums = [...g.days.matchAll(/\d+/g)];
        const end = h.index + h[0].length;
        const monthFirst = h[0].indexOf(g.mon ?? `${g.mn}`) < h[0].indexOf(g.days) && pack.code !== "vi";
        nums.forEach((n, i) => {
          const last = i === nums.length - 1;
          const from = nums.length === 1 || (i === 0 && monthFirst) ? h.index : base + n.index;
          this.claim(from, last ? end : base + n.index + n[0].length, "date", [ymd(g.y, mon, +n[0])]);
        });
      }
    }

    const readings = (a: number, b: number, y: string | undefined): string[] => {
      const dm = b >= 1 && b <= 12 && a >= 1 && a <= 31 ? ymd(y, b, a) : null;
      const md = a >= 1 && a <= 12 && b >= 1 && b <= 31 ? ymd(y, a, b) : null;
      if (pack.dateOrder === "dmy") return dm ? [dm] : md && y ? [md] : [];
      if (pack.dateOrder === "ymd" && !y) return md ? [md] : [];
      return [dm, md].filter((x) => x !== null);
    };
    const numeric = /(?<![\d/.]|\d[ ]|\d{3}-|[-.]\d{1,2}-)(\d{1,2})([/.-])(\d{1,2})\2(\d{4}|\d{2})(?!\d)(?!\2\d)|(?<![\d/])(\d{1,2})\/(\d{1,2})(?![\d/])/g;
    for (const h of [...this.s.matchAll(numeric)]) {
      const y = h[4] ? (h[4].length === 2 ? `20${h[4]}` : h[4]) : undefined;
      const [a, b] = h[1] ? [+h[1], +h[3]] : [+h[5], +h[6]];
      const values = readings(a, b, y);
      if (!values.length) continue;
      if (h[0] === "24/7") {
        this.claim(h.index, h.index + h[0].length, "date", values, { soft: true, alts: [{ type: "number", value: "24" }] });
        continue;
      }
      this.claim(h.index, h.index + h[0].length, "date", values, { alts: y ? [] : [{ type: "number", value: String(a / b) }] });
      // "5-9/3" and "ngày 5 đến ngày 9/3": the first day takes the month of the second.
      const before = this.s.slice(0, h.index);
      const first = /(?<![\d/.:-])(\d{1,2})-$/.exec(before) ?? /ngày\s+(\d{1,2})\s*(?:-|đến|và|,)\s*(?:\uE000+,?\s*)?(?:ngày\s+)?$/.exec(before);
      if (first && pack.dateOrder === "dmy") {
        const at = first.index + first[0].indexOf(first[1]);
        this.claim(at, at + first[1].length, "date", readings(+first[1], b, y));
      }
    }

    for (const p of pack.monthOnly) {
      for (const h of [...this.s.matchAll(rx(p))]) {
        const g = h.groups!;
        const mon = g.mn ? +g.mn : pack.months.findIndex((x) => full(x, g.mon)) + 1;
        const cue = pack.monthCue;
        if (cue?.names.includes(g.mon) && !g.y) {
          const capital = /^\p{Lu}/u.test(this.original(h.index, h.index + 1));
          if (!capital || !cue.before.test(this.s.slice(0, h.index))) continue;
        }
        this.claim(h.index, h.index + h[0].length, "date", [ymd(g.y, mon)]);
      }
    }
  }

  /** Pattern for a number with separators. */
  get num(): string {
    const space = this.pack.spaceGroups ? "|\\d{1,3}(?: \\d{3})+(?:,\\d{1,2})?(?!\\d)" : "";
    return `(?:\\d{1,3}(?:([.,'])\\d{3})+(?:[.,]\\d{1,2})?(?!\\d)|\\d{1,2}(?:,\\d{2})+,\\d{3}(?!\\d)${space}|\\d+[.,]\\d+(?![.,]?\\d)|\\d+)`.replace("([.,'])", "[.,']");
  }

  get scale(): string {
    return `(?:\\s*(?:${Object.keys(this.pack.scales).join("|")})${this.pack.unspaced ? "" : "(?!\\p{L})"})*`;
  }

  /** All values the digits can stand for, the likeliest first, as exact decimal text. */
  parseNumber(written: string): string[] {
    const m = /^([\d.,' ]*\d)(.*)$/su.exec(written.trim())!;
    const t = m[1].replace(/[' ]/g, "");
    let factor = 1n;
    let rest = m[2].replace(/[\s\uE001\uE002]/g, "");
    const scales = Object.entries(this.pack.scales).sort((a, b) => b[0].length - a[0].length);
    while (rest) {
      const hit = scales.map(([p, v]) => ({ v, x: rx(`^(?:${p})`, "u").exec(rest) })).filter((r) => r.x).sort((a, b) => b.x![0].length - a.x![0].length)[0];
      if (!hit) break;
      factor *= BigInt(hit.v);
      rest = rest.slice(hit.x![0].length);
    }
    const seps = t.match(/[.,]/g) ?? [];
    const whole = t.replace(/[.,]/g, "");
    const plain = exact(whole, "", factor);
    if (!seps.length) return [plain];
    const at = Math.max(t.lastIndexOf("."), t.lastIndexOf(","));
    const decimal = exact(t.slice(0, at).replace(/[.,]/g, ""), t.slice(at + 1), factor);
    if (new Set(seps).size === 2) return [decimal];
    if (seps.length > 1) return [plain];
    if (!/^[1-9]\d{0,2}[.,]\d{3}$/.test(t)) return [decimal];
    // One mark followed by exactly three digits may be a thousands mark carried over from another language.
    if (seps[0] !== this.pack.decimal) return [plain];
    if (this.pack.commaGroups) return [plain, decimal];
    return factor === 1n ? [decimal, plain] : [decimal];
  }

  /** Money is not written with three decimals where dollars and pesos are used, so "$1,500" is clear. */
  money(written: string, currency: string): string[] {
    const values = this.parseNumber(written);
    return this.pack.commaGroups && /^(?:\$|USD|CAD|AUD|MXN|DOLLAR|PESO)$/.test(currency) ? values.slice(0, 1) : values;
  }

  /** Where a minus sign or word that belongs to the number at `from` starts, or -1. */
  minus(from: number, percent = false): number {
    const before = this.s.slice(0, from).slice(-32);
    const dash = /-([^\S\n]*)$/.exec(before);
    const at = dash ? from - dash[0].length : -1;
    const sign = dash ? this.original(at, at + 1) : "";
    if (dash && !/[~〜～]/.test(sign)) {
      const lead = before.slice(0, dash.index);
      const degrees = DEGREES.test(this.s.slice(from));
      const real = sign === "\u2212";
      // "5-10" and "5 -10" are ranges.
      const range = (percent ? /[\d\uE001\uE002%]\s*$/ : /[\d\uE000-\uE002%$€£]\s*$/).test(lead);
      const lineStart = /(?:^|\n)[^\S\n]*$/.test(lead);
      const glued = this.pack.unspaced && /[\p{Script=Han}。，；]$/u.test(lead) && (percent || degrees);
      if (real) {
        // The minus character is never a list marker, and may have a space after it. "B−12" is a name.
        if (lineStart || (!range && !/[\p{L}\p{M}]$/u.test(lead)) || glued) return at;
      } else if (dash[1]) {
        // "Price - 20 €" has a dash between words, "Change: - 5%" has a sign.
        if (/[:(]\s*$/.test(lead)) return at;
      } else if (lineStart) {
        // "-2 photos" may be a list item. See dash().
        if (percent || degrees) return at;
      } else if ((/[\s(:،,;"'«“]$/.test(lead) && !range) || glued) return at;
    }
    const word = this.pack.minusBefore && rx(`${this.b0}(?:${this.pack.minusBefore})\\s*$`, "u").exec(before);
    if (word && this.pack.minusUnit && !rx(`^[\\d.,]+${W}\\s*(?:${this.pack.minusUnit})`, "u").test(this.s.slice(from))) return -1;
    return word ? from - before.length + word.index : -1;
  }

  /** What the dash at the start of the line can be, when minus() did not take it as a sign. */
  dash(from: number, unit: boolean): Fact["dash"] {
    const h = /(?:^|\n)[^\S\n]*([-—•*·])([^\S\n]*)$/.exec(this.s.slice(0, from).slice(-32));
    if (!h) return undefined;
    // "- 20 chairs" is a list item. "-20 chairs", "- 5%" and "-€50" can be either.
    return h[1] === "-" && (!h[2] || unit) ? "maybe" : "bullet";
  }

  /** Lets a fact after a doubtful dash also match its negative in another version. */
  signed(type: FactType, values: string[], dash: Fact["dash"]): Reading[] {
    return dash === "maybe" ? values.map((v) => ({ type, value: v.replace(/^([^:]*:)?/, "$1-") })) : [];
  }

  percents(): void {
    const { pack } = this;
    const forms = [`(?<![\\d.,])(?<n>${this.num})${W}\\s*(?:${pack.percentAfter})${this.b1}`];
    if (pack.percentBefore) forms.unshift(`(?:${pack.percentBefore})\\s*(?<n>${this.num})${W}`);
    if (pack.dir === "rtl") forms.push(`%\\s*(?<n>${this.num})`);
    for (const p of forms) {
      for (const h of [...this.s.matchAll(rx(p))]) {
        const values = this.parseNumber(h.groups!.n);
        const end = h.index + h[0].length;
        const sign = this.minus(h.index, true);
        // "20% off" is also written "-20%".
        const near = `${this.s.slice(0, h.index).slice(-24).replace(/.*\n/s, "")}|${this.s.slice(end, end + 24).replace(/\n.*/s, "")}`;
        const discount = sign < 0 && !/\+\|/.test(near) && rx(this.pack.discount, "u").test(near);
        const dash = sign < 0 ? this.dash(h.index, true) : undefined;
        const f = this.claim(sign < 0 ? h.index : sign, end, "percent", sign < 0 ? values : values.map((v) => `-${v}`), {
          dash: discount ? undefined : dash,
          alts: discount || dash === "maybe" ? values.map((v) => ({ type: "percent", value: `-${v}` })) : [],
        });
        this.rangeStart(f, (n) => this.parseNumber(n), (n) => ["percent", n]);
      }
    }
  }

  /** Reads "5" in "5-10 %" or "5 to 10 euros" as the same kind of fact as the second number. */
  rangeStart(f: Found, read: (written: string) => string[], make: (value: string) => [FactType, string]): void {
    const before = this.s.slice(0, f.from);
    const h = rx(`(?<![\\d.,:/\\p{L}])(?<n>${this.num})${W}\\s*(?:-|${this.b0}(?:${this.pack.join})${this.b1})\\s*$`, "u").exec(before);
    if (!h) return;
    const sign = this.minus(h.index);
    const values = read(h.groups!.n).map((v) => (sign < 0 ? v : `-${v}`));
    const made = values.map(make);
    this.claim(sign < 0 ? h.index : sign, h.index + h.groups!.n.length, made[0][0], made.map((x) => x[1]), { alts: values.map((value) => ({ type: "number", value })) });
  }

  amounts(): void {
    const { pack } = this;
    const code = (t: string) => pack.currencies.find(([p]) => full(p, t))?.[1] ?? t.toUpperCase();
    const signs = any(pack.currencies.filter(([p]) => /[$£€₹₫¥]|^[a-z]{3}(?:\|[a-z]{3})*$|rs|रु|^人民币$/.test(p)));
    const all = any(pack.currencies);
    const forms = [
      `(?<!\\p{Script=Latin}|\\d\\s?)(?<cur>${signs})\\s*(?<neg>-)?(?<n>${this.num}(?![\uE001\uE002])${this.scale})(?:\\s*(?<cur2>usd|cad|aud|mxn|us|vnd|eur|gbp)(?!\\p{L}))?`,
      `(?<![\\d.,])(?<n>${this.num}${W}${this.scale})\\s*(?<cur>${all})${this.b1}(?:\\s*(?<cur2>us|usd|cad|mxn)(?!\\p{L}))?`,
    ];
    forms.forEach((p, i) => {
      for (const h of [...this.s.matchAll(rx(p))]) {
        if (this.s[h.index] === USED) continue;
        const g = h.groups!;
        const cur = g.cur2 ? code(g.cur2 === "us" ? "usd" : g.cur2) : code(g.cur);
        const sign = this.minus(h.index);
        const values = this.money(g.n, cur).map((v) => (sign < 0 && !g.neg ? v : `-${v}`));
        // "pounds" and "libras" are also a weight.
        const alts: Reading[] = /^(?:pounds?|libras?)$/.test(g.cur) ? values.map((value) => ({ type: "number", value })) : [];
        const written = values.map((v) => `${cur}:${v}`);
        const dash = sign < 0 && !g.neg ? this.dash(h.index, true) : undefined;
        alts.push(...this.signed("amount", written, dash));
        const f = this.claim(sign < 0 ? h.index : sign, h.index + h[0].length, "amount", written, { alts, dash });
        if (i === 1) this.rangeStart(f, (n) => this.money(n, cur), (n) => ["amount", `${cur}:${n}`]);
        else {
          const rest = rx(`^\\s*-\\s*(?<n>${this.num})`, "u").exec(this.s.slice(h.index + h[0].length));
          if (rest) {
            const to = h.index + h[0].length + rest[0].length;
            const v = this.money(rest.groups!.n, cur);
            this.claim(to - rest.groups!.n.length, to, "amount", v.map((x) => `${cur}:${x}`), { alts: v.map((value) => ({ type: "number", value })) });
          }
        }
      }
    });
  }

  times(): void {
    const { pack, b0, b1 } = this;
    const t = pack.time;
    const stop = pack.unspaced ? "" : "(?!\\p{L})";
    interface Raw { f: Found; h: number; min: number; period: Period | null; exact: boolean }
    const raws: Raw[] = [];

    for (const [p, value, weak] of t.fixed.filter((x) => !x[2])) {
      for (const h of [...this.s.matchAll(rx(`${b0}(?:${p})${b1}`))]) {
        // "12 giờ đêm", "8 noon" and similar are read below.
        if (/\d[\uE001\uE002]?\s*(?:del?\s+)?$/.test(this.s.slice(0, h.index)) && !/^\d/.test(h[0]) && !pack.unspaced && !/[-:]\s*$/.test(this.s.slice(0, h.index))) continue;
        const f = this.claim(h.index, h.index + h[0].length, "time", [value], { soft: weak });
        raws.push({ f, h: +value.slice(0, 2), min: 0, period: null, exact: true });
      }
    }

    const none = "(?!)";
    const pattern =
      `(?:${b0}(?<pb>${any(t.before) || none})\\s*)?(?:${b0}(?<cue>${t.cue ?? none})\\s*(?:de\\s+|عند\\s+)?)?(?:${b0}(?<pb2>${any(t.before) || none})\\s*)?` +
      `(?:${b0}(?<fb>${any(t.fractionsBefore ?? []) || none})\\s*)?` +
      `(?<![\\d\\p{Script=Latin}])(?<!\\d[.,:/])(?<h>2[0-4]|[01]?\\d)(?!\\d)${W}` +
      `(?:\\s?:\\s?(?<m1>[0-5]\\d)(?!\\d)(?::[0-5]\\d(?!\\d))?|\\.(?<m2>[0-5]\\d)(?!\\d))?` +
      `(?:\\s*(?<u>${t.hour ?? none})(?:\\s*(?<m3>[0-5]\\d)(?![\\d.,:/]\\d|\\d)${W}(?:\\s*(?:${t.minute ?? none})${stop})?|\\s*(?<m4>\\d)${W}\\s*(?:${t.minute ?? none})${stop}|${stop}))?` +
      `(?:\\s*(?<fr>${any(t.fractions ?? []) || none})${stop})?` +
      `(?:,?\\s*(?<pa>${any(t.after) || none})${b1})?`;

    const period = (list: [string, Period][], text: string | undefined) =>
      text ? list.find(([p]) => full(p, text))?.[1] ?? null : null;

    for (const h of [...this.s.matchAll(rx(pattern))]) {
      const g = h.groups!;
      let hour = +g.h;
      let min = +(g.m1 ?? g.m2 ?? g.m3 ?? g.m4 ?? 0);
      const p = period(t.after, g.pa) ?? period(t.before, g.pb2) ?? period(t.before, g.pb);
      const strongCue = g.cue && !/^(?:las?|a|des|vers|jusqu'a)$/.test(g.cue);
      if (!(g.m1 || g.u || g.pa || g.fr || g.fb || strongCue)) continue;
      if (g.m2 && !(g.u || g.pa || g.cue)) continue;
      if (pack.code === "hi" && g.fb && !g.u) continue;
      const bare = !g.m1 && !g.m2 && !g.m3 && !g.m4 && !g.fr && !g.fb;
      if (hour === 24 && (bare || min)) continue;
      const lead = this.s.slice(0, h.index);
      const duration = bare && !p && !strongCue && g.u && t.durationHour && full(t.durationHour, g.u.replace(/\.$/, ""));
      // "một giờ", "une heure": an hour, not one o'clock.
      if (duration && h[0].includes(WEAK)) continue;
      if (duration && t.durationBefore && rx(`${b0}(?:${t.durationBefore})\\s*$`, "u").test(lead) && !rx(`(?:-|${b0}(?:${pack.join})${b1})\\s*$`, "u").test(this.s.slice(h.index + h[0].length, h.index + h[0].length + 6).trimStart().split(" ")[0] ?? "")) {
        // "in 8 hours" is a length of time, unless a range follows as in "de 8 h à 10 h".
        if (!/^(?:de|hasta)$/.test(/(\S+)\s*$/.exec(lead)?.[1] ?? "") || hour < 5) continue;
      }
      if (g.fr) {
        const [src, v] = t.fractions!.find(([x]) => full(x, g.fr))!;
        min = v === -1 ? -Number(rx(`^(?:${src})$`, "u").exec(g.fr)![1]) : v;
      }
      if (g.fb) min = t.fractionsBefore!.find(([x]) => full(x, g.fb))![1];
      if (min < 0) { min += 60; hour = (hour + 23) % 24; }
      // "at", "a las", "الساعة" announce the time but are not part of it.
      const skip = g.cue && !g.pb ? /^\s*(?:de\s+)?/.exec(h[0].slice(h[0].indexOf(g.cue) + g.cue.length))![0].length + h[0].indexOf(g.cue) + g.cue.length : 0;
      const f = this.claim(h.index + skip, h.index + h[0].length, "time", [""], {
        alts: duration ? [{ type: "number", value: String(hour) }] : [],
      });
      raws.push({ f, h: hour, min, period: p, exact: !p && (hour > 12 || hour === 0 || /^0\d/.test(g.h) || t.clock24) });

      // "9" in "9-11 am", "de 9 a 11 h".
      const first = rx(`(?:${b0}(?<pb>${any(t.before) || none})\\s*)?(?:${b0}(?:${t.cue ?? none})\\s*)?(?<![\\d\\p{L}])(?<!\\d[.,:/-])(?<h>2[0-3]|[01]?\\d)${W}(?:[:.](?<m>[0-5]\\d))?\\s*(?:-|${b0}(?:${pack.join})${b1})\\s*$`, "u").exec(this.s.slice(0, f.from));
      if (first) {
        const e = first.groups!;
        const pe = period(t.before, e.pb);
        const to = first.index + first[0].search(rx(`\\s*(?:-|${b0}(?:${pack.join})${b1})\\s*$`, "u"));
        const x = this.claim(first.index, to, "time", [""], { alts: [{ type: "number", value: String(+e.h) }] });
        raws.push({ f: x, h: +e.h, min: +(e.m ?? 0), period: pe, exact: !pe && (+e.h > 12 || +e.h === 0 || /^0\d/.test(e.h) || t.clock24) });
      }
    }

    for (const [p, value] of t.fixed.filter((x) => x[2])) {
      for (const h of [...this.s.matchAll(rx(`${b0}(?:${p})${b1}`))]) this.claim(h.index, h.index + h[0].length, "time", [value], { soft: true });
    }

    const at = (hour: number, per: Period): number => {
      if (hour > 12) return hour;
      const h12 = hour % 12;
      if (per === "am" || per === "dawn") return h12;
      if (per === "pm") return h12 + 12;
      if (per === "noon") return hour >= 10 ? hour : hour + 12;
      if (per === "evening") return hour === 12 ? 0 : hour + 12;
      return hour === 12 ? 0 : hour <= 5 ? hour : hour + 12;
    };
    raws.sort((a, b) => a.f.from - b.f.from);
    const uses24 = raws.some((r) => !r.period && r.h > 12);
    const hours = raws.map((r): number[] | null => (r.period ? [at(r.h, r.period)] : r.exact || uses24 ? [r.h] : null));
    const linked = (i: number) => {
      const gap = this.s.slice(raws[i].f.to, raws[i + 1].f.from);
      return rx(`^[.\\s]*(?:-|${b0}(?:${pack.join})${b1})\\s*$`, "u").test(gap);
    };
    for (let i = 0; i + 1 < raws.length; i++) {
      if (!linked(i)) continue;
      const [x, y] = [raws[i], raws[i + 1]];
      const v = (r: Raw, h: number) => h * 60 + r.min;
      if (y.period && !x.period && x.h <= 12 && !x.exact) {
        // "9 to 11 a.m.", "9 to 5 p.m.", "12:30 to 7 p.m.": the latest start before the end.
        const end = v(y, hours[i + 1]![0]) || 24 * 60;
        hours[i] = [[(x.h % 12) + 12, x.h % 12].find((h) => v(x, h) < end) ?? x.h];
      } else if (x.period && !y.period && y.h <= 12 && !y.exact) {
        const start = v(x, hours[i]![0]);
        hours[i + 1] = [[y.h % 12, (y.h % 12) + 12].find((h) => v(y, h) > start) ?? y.h];
      }
    }
    raws.forEach((r, i) => {
      const hs = hours[i] ?? (r.h === 12 ? [12] : [r.h, r.h + 12]);
      r.f.readings = hs.map((h) => ({ type: "time", value: `${pad(h % 24)}:${pad(r.min)}` }));
    });
  }

  phones(): void {
    const cue = rx(`(?:${this.pack.phoneCue})[^\\d\\n]{0,40}$`, "u");
    for (const h of [...this.s.matchAll(rx("(?<![\\d\\p{Script=Latin}])(?<!\\d[.,])\\+?\\(?\\d(?:(?!\\. )[ .()-]{0,2}\\d(?![\uE001\uE002])){6,14}(?!\\d)"))]) {
      const t = h[0];
      const digits = t.replace(/\D/g, "");
      const lead = this.s.slice(0, h.index);
      const called = cue.test(lead) || /\uE000\s*(?:-|,|\/|or|o|ou|hoặc|或|او|या)\s*$/.test(lead);
      const marked = /^[+(]/.test(t);
      if (/^(?:19|20)\d\d\s?-\s?(?:19|20)\d\d$/.test(t)) continue;
      if (/^\d+$/.test(t)) {
        if (!called && !(digits[0] === "0" && digits.length >= 9)) continue;
      } else if (/^\d{1,3}(?:([.,' ])\d{3})(?:\1\d{3})*$/.test(t) && !called) {
        if (!(digits.length === 9 && /^[6-9][\d]{2} /.test(t))) continue;
      }
      const intl = /^\+|^00[1-9]/.test(t);
      this.claim(h.index, h.index + t.length, "phone", [(intl ? "+" : "") + digits.replace(intl ? /^00/ : /^$/, "")], {
        alts: marked ? [] : [{ type: "number", value: exact(digits, "", 1n) }],
      });
    }
  }

  numbers(): void {
    const { pack, b0, b1 } = this;
    const range = `(?:-|${b0}(?:${pack.join})${b1})`;
    for (const h of [...this.s.matchAll(rx(`(?<n>${this.num})${W}(?<sc>${this.scale})`))]) {
      if (this.s[h.index] === USED) continue;
      const g = h.groups!;
      let end = h.index + h[0].length;
      const before = this.s.slice(0, h.index);
      const after = this.s.slice(end);
      const lineStart = /(?:^|\n)\s*$/.test(before) && /^\d{1,2}$/.test(h[0]) && /^[.)、]/.test(after);
      let sign = this.minus(h.index);
      // "5 degrees below zero".
      const below = pack.minusAfter && rx(`^(?:\\s*(?:°\\s?[cf]?|℃|\\p{L}+))?\\s*(?:${pack.minusAfter})${W}`, "u").exec(after);
      if (sign < 0 && below) { sign = h.index; end += below[0].length; }
      const values = this.parseNumber(h[0]).map((v) => (sign < 0 ? v : `-${v}`));
      const alts: Reading[] = /k$/.test(g.sc) ? [{ type: "number", value: g.n }] : [];
      // "9 to 5" or "by 8" with nothing to say that it is a time. It stays a number that can also match a time.
      const hour = +g.n;
      if (sign < 0 && !g.sc && /^\d{1,2}$/.test(g.n) && hour >= 1 && hour <= 23) {
        const inRange = hour <= 12 && (rx(`^\\s*${range}\\s*(?:\\d|\uE000)`, "u").test(after) || rx(`(?:\\d|\uE000)\\s*${range}\\s*$`, "u").test(before));
        const cued = rx(`${b0}(?:${pack.hourBefore})\\s*$`, "u").test(before) || (pack.hourAfter && rx(`^\\s*(?:${pack.hourAfter})${b1}`, "u").test(after));
        if (inRange || cued) alts.push(...(hour > 12 ? [hour] : [hour, (hour + 12) % 24]).map((x): Reading => ({ type: "time", value: `${pad(x)}:00` })));
      }
      const dash = sign < 0 ? this.dash(h.index, DEGREES.test(h[0] + after)) : undefined;
      alts.push(...this.signed("number", values, dash));
      this.claim(sign < 0 ? h.index : sign, end, "number", values, { soft: lineStart || (!g.sc && h[0].endsWith(WEAK)), alts, dash });
    }
  }
}

export function extractFacts(text: string, pack: LanguagePack): Fact[] {
  return new Reader(text, pack).run().map(({ from, to, ...fact }) => fact);
}
