import { fold } from "../text.ts";

export type Period = "am" | "pm" | "noon" | "evening" | "night" | "dawn";

export interface NumberWord { value: number; weak?: boolean }

/**
 * Everything the reader needs to know about one language. Patterns are regular expression
 * sources matched against folded text: lower case, digits 0-9, plain dashes and quotes, and
 * number words already turned into digits. Use `W` after a number to allow for that.
 */
export interface LanguagePack {
  code: string;
  english: string;
  native: string;
  dir: "ltr" | "rtl";
  /** Drop accents before matching (Spanish, French). */
  foldAccents: boolean;
  /** Script without spaces between words. */
  unspaced?: boolean;
  /** Words and characters that tell this language apart. */
  detect: RegExp;

  words: Map<string, NumberWord>;
  /** Prefixes that can be glued to a number word. */
  wordPrefixes?: string[];
  /** Words that carry the number two in their ending. Weak evidence. */
  dualNoun?: RegExp;
  /** Decides how a number word is used from what stands around it. */
  wordUse?: (phrase: string, before: string, after: string) => "strong" | "weak" | "skip" | null;

  decimal: "." | ",";
  /** Countries differ, so "1,500" is one thousand five hundred here even with a decimal comma. */
  commaGroups?: boolean;
  /** A space can separate thousands. */
  spaceGroups: boolean;
  scales: Record<string, number>;

  /** "mdy?" is English: day and month cannot be told apart. */
  dateOrder: "dmy" | "mdy?" | "ymd";
  /** Twelve patterns, January first. */
  months: string[];
  /** Month abbreviations, used only next to a day. */
  monthsShort?: string[];
  /** Month names that are also ordinary words and need a capital and a cue. */
  monthCue?: { names: string[]; before: RegExp };
  /** Full date patterns with groups days, mon or mn, y. */
  dates: string[];
  /** Month with no day. */
  monthOnly: string[];
  /** Seven patterns, Monday first. */
  weekdays: string[];
  weekdayShort?: string[];

  time: {
    before: [string, Period][];
    after: [string, Period][];
    /** Words that announce a clock time. */
    cue?: string;
    /** Unit written after the hour. */
    hour?: string;
    minute?: string;
    /** Hour unit that can also mean a duration. */
    durationHour?: string;
    durationBefore?: string;
    fractions?: [string, number][];
    /** Fractions written before the hour ("half past 8"). */
    fractionsBefore?: [string, number][];
    /** Whole words for a time. The third item marks weak evidence. */
    fixed: [string, string, boolean?][];
    /** An unmarked hour such as 8:00 can only mean the morning. */
    clock24: boolean;
  };
  /** Between the two ends of a time range. */
  join: string;

  /** Before a bare hour such as "by 8": the number may be a time. Never enough to call it one. */
  hourBefore: string;
  hourAfter?: string;
  /** Words for a minus sign, before the number or after it ("5 degrees below zero"). */
  minusBefore?: string;
  minusAfter?: string;
  /** What must follow the number when the minus word also means "less". */
  minusUnit?: string;
  /** Near a percentage: the price goes down, so "20%" and "-20%" say the same. */
  discount: string;

  percentAfter: string;
  percentBefore?: string;
  currencies: [string, string][];
  phoneCue: string;
}

export const W = "[\\uE001\\uE002]?";
export const DAY = `(?:0?[1-9]|[12]\\d|3[01])(?!\\d)${W}`;
export const YEAR = "(?:19|20)\\d\\d(?!\\d)";
export const B0 = "(?<![\\p{L}\\p{M}\\p{N}])";
export const B1 = "(?![\\p{L}\\p{M}\\p{N}])";

export function alt(list: string[]): string {
  return `(?:${[...list].sort((a, b) => b.length - a.length).join("|")})`;
}

/** Items separated by ";", folded the same way as the notice. */
export function names(list: string, accents = false): string[] {
  return list.trim().split(/\s*;\s*/).map((x) => fold(x, accents));
}

export function days(sep: string, suffix = ""): string {
  const d = DAY + suffix;
  // A weekday can stand between two days. It has already been claimed when dates are read.
  const weekday = "\\uE000+,?\\s*(?:ngày\\s+)?";
  return `(?<days>${d}(?:(?:${sep}(?:${weekday})?|\\s*${weekday})${d})*)`;
}

export function dictionary(
  entries: Iterable<[string, number]>, weak: [string, number][] = [], accents = false,
): Map<string, NumberWord> {
  const map = new Map<string, NumberWord>();
  const key = (s: string) => fold(s, accents).replace(/-/g, " ");
  for (const [w, value] of entries) map.set(key(w), { value });
  for (const [w, value] of weak) map.set(key(w), { value, weak: true });
  return map;
}

export const SYMBOLS: [string, string][] = [
  ["us\\$|usd", "USD"], ["ca\\$|cad", "CAD"], ["a\\$|aud", "AUD"], ["mx\\$|mxn", "MXN"], ["\\$", "$"],
  ["£|gbp", "GBP"], ["€|eur", "EUR"], ["₹|inr", "INR"], ["₫|vnd|vnđ", "VND"], ["cny|rmb", "CNY"], ["¥", "¥"],
  ["aed", "AED"], ["sar", "SAR"], ["egp", "EGP"], ["mad", "MAD"], ["chf", "CHF"], ["jpy", "JPY"],
];
