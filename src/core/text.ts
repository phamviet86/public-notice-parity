/** Text with, for every UTF-16 unit, the span of the original notice it came from. */
export interface Mapped {
  s: string;
  starts: number[];
  ends: number[];
}

/** Marks after a number that was written as a word: strong, or weak evidence only. */
export const WORD = "\uE001";
export const WEAK = "\uE002";
/** Fills text already claimed by a fact. */
export const USED = "\uE000";

const ZEROS = [0x0660, 0x06f0, 0x0966, 0x09e6, 0x0e50, 0xff10];
const DROP = /[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\u0640\u064b-\u0652\u0670]/;
const SAME: Record<string, string> = {
  "\u066b": ".", "\u066c": ",", "\u066a": "%", "\uff05": "%", "\uff1a": ":", "\uff0e": ".", "\uff0f": "/",
  "\uff0b": "+", "\uff08": "(", "\uff09": ")", "\uff0d": "-", "\uff04": "$", "\uffe5": "¥", "\uffe1": "£",
  "\u2010": "-", "\u2011": "-", "\u2012": "-", "\u2013": "-", "\u2212": "-", "\u301c": "-", "\uff5e": "-", "~": "-",
  "\u2019": "'", "\u2018": "'", "\u02bc": "'",
  "أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ة": "ه",
};

/** Folds one character cluster. Accents are dropped only where the language pack asks for it. */
function foldCluster(g: string, accents: boolean): string {
  let out = "";
  for (const ch of g.normalize("NFC")) {
    if (DROP.test(ch)) continue;
    const cp = ch.codePointAt(0)!;
    const zero = ZEROS.find((z) => cp >= z && cp < z + 10);
    if (zero !== undefined) { out += String(cp - zero); continue; }
    if (SAME[ch]) { out += SAME[ch]; continue; }
    if (ch !== "\n" && /\s/.test(ch)) { out += " "; continue; }
    out += ch.toLowerCase();
  }
  if (accents && out !== "ñ") out = out.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return out;
}

export function fold(text: string, accents = false): string {
  return clean(text, accents).s;
}

export function clean(text: string, accents = false): Mapped {
  const m: Mapped = { s: "", starts: [], ends: [] };
  let at = 0;
  for (const g of text.match(/\P{M}\p{M}*|\p{M}+/gu) ?? []) {
    const f = foldCluster(g, accents);
    for (let i = 0; i < f.length; i++) { m.starts.push(at); m.ends.push(at + g.length); }
    m.s += f;
    at += g.length;
  }
  return m;
}

/** Replaces spans of the text, keeping the link to the original. Edits must be in order. */
export function rewrite(m: Mapped, edits: { from: number; to: number; text: string }[]): Mapped {
  const parts: string[] = [];
  const starts: number[] = [];
  const ends: number[] = [];
  let at = 0;
  const copy = (to: number) => {
    parts.push(m.s.slice(at, to));
    for (let i = at; i < to; i++) { starts.push(m.starts[i]); ends.push(m.ends[i]); }
  };
  for (const e of edits) {
    copy(e.from);
    parts.push(e.text);
    for (let i = 0; i < e.text.length; i++) { starts.push(m.starts[e.from]); ends.push(m.ends[e.to - 1]); }
    at = e.to;
  }
  copy(m.s.length);
  return { s: parts.join(""), starts, ends };
}
