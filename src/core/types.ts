export type FactType =
  | "date" | "weekday" | "time" | "phone" | "amount" | "percent" | "number" | "url" | "email";

export const FACT_TYPES: FactType[] = [
  "date", "weekday", "time", "phone", "amount", "percent", "number", "url", "email",
];

/** One way to read a piece of text, in a form that does not depend on the language. */
export interface Reading {
  type: FactType;
  /**
   * date: YYYY-MM-DD, --MM-DD (no year), YYYY-MM or --MM (no day). weekday: 1 (Monday) to 7.
   * time: HH:MM, 24-hour. phone: digits, with + when written internationally.
   * amount: CURRENCY:number. percent and number: plain decimal. url, email: normalised text.
   */
  value: string;
}

export interface Fact {
  type: FactType;
  /** Text as written in the notice. */
  text: string;
  /** UTF-16 offsets in the notice. */
  start: number;
  end: number;
  /** Competing readings of the same type. More than one means the text is ambiguous. */
  readings: Reading[];
  /** Readings used only to match another version, for example "8 h" as the number 8. */
  alts: Reading[];
  /** Weak evidence ("one", "first"): can confirm a fact in another version, is never reported itself. */
  soft: boolean;
  /**
   * A dash or bullet at the start of the line. "maybe": it can also be a minus sign, as in "-€50".
   * "bullet": it is only a list marker.
   */
  dash?: "maybe" | "bullet";
}

export interface VersionInput {
  /** Shown in results. Defaults to the language name. */
  name?: string;
  text: string;
  /** Language code. Detected when missing. */
  lang?: string;
}

export interface CheckOptions {
  /** Index of the version to treat as correct. */
  source?: number;
  /** YYYY-MM-DD. Lets dates without a year be checked against their weekday. */
  referenceDate?: string;
}

export type RowStatus = "match" | "resolved" | "ambiguous" | "mismatch";
export type CellState = "ok" | "different" | "missing" | "ambiguous" | "absent";

export interface CellFact {
  text: string;
  start: number;
  end: number;
  values: string[];
  /** Words around the fact, for finding it in the notice. */
  before: string;
  after: string;
}

export interface Cell {
  version: number;
  state: CellState;
  facts: CellFact[];
}

export interface Row {
  id: string;
  type: FactType;
  status: RowStatus;
  /** Agreed value, or null when the versions disagree and none can be preferred. */
  value: string | null;
  /** How many times the fact occurs in each version, for rows that match. */
  count: number;
  cells: Cell[];
  /** Versions that differ from the majority, or from the source when one is set. */
  odd: number[];
  /** For status "resolved": the versions whose wording settles the reading. */
  resolvedBy: number[];
  /** Why the row needs a look: text with two readings, a year that only some versions give, or a dash that may be a minus sign. */
  reason: "two-readings" | "year-missing" | "sign-unclear" | null;
  /** Plain explanation of the row in English. */
  message: string;
}

export interface Warning {
  kind: "weekday-date";
  version: number;
  dateText: string;
  weekdayText: string;
  date: string;
  /** Weekday written in the notice and the one the calendar gives, 1 (Monday) to 7. */
  written: number;
  actual: number;
  message: string;
}

export interface Fix {
  row: string;
  version: number;
  action: "replace" | "add" | "check";
  type: FactType;
  found: string | null;
  expected: string | null;
  /** Expected fact as written in another version. */
  example: { version: number; text: string } | null;
  message: string;
}

export interface VersionInfo {
  index: number;
  name: string;
  lang: string;
  langDetected: boolean;
  /** False when detection had little to go on. */
  langCertain: boolean;
  dir: "ltr" | "rtl";
  facts: number;
}

export type ReportStatus = "match" | "ambiguous" | "mismatch" | "no-facts";

export interface Report {
  schema: "notice-parity/1";
  status: ReportStatus;
  source: number | null;
  versions: VersionInfo[];
  summary: Record<RowStatus, number> & { warnings: number };
  rows: Row[];
  warnings: Warning[];
  fixes: Fix[];
  disclaimer: string;
}
