import type { FactType, Fix, Row, VersionInfo, Warning } from "./types.ts";

export const TYPE_NAMES: Record<FactType, string> = {
  date: "Date", weekday: "Weekday", time: "Time", phone: "Phone number", amount: "Amount",
  percent: "Percentage", number: "Number", url: "Link", email: "Email",
};

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const CURRENCY: Record<string, string> = { DOLLAR: "dollars", PESO: "pesos", DIRHAM: "dirhams", DINAR: "dinars", RIYAL: "riyals" };

/** A value from the report in plain English. */
export function formatValue(type: FactType, value: string): string {
  if (type === "weekday") return WEEKDAYS[+value - 1] ?? value;
  if (type === "percent") return `${value}%`;
  if (type === "date") {
    const m = /^(\d{4}|-)-(\d\d)(?:-(\d\d))?$/.exec(value);
    if (!m) return value;
    return [m[3] && +m[3], MONTHS[+m[2] - 1], m[1] !== "-" && m[1]].filter(Boolean).join(" ");
  }
  if (type === "amount") {
    const [cur, v] = value.split(":");
    const num = v.replace(/\B(?=(\d{3})+(?!\d))(?<!\.\d*)/g, ",");
    return cur === "$" ? `$${num}` : `${num} ${CURRENCY[cur] ?? cur}`;
  }
  return value;
}

export function listNames(xs: string[]): string {
  return xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;
}

/** Version names, made unique when two versions share one. */
export function versionName(versions: VersionInfo[], v: number): string {
  const name = versions[v].name;
  return versions.some((x) => x.index !== v && x.name === name) ? `${name} (${v + 1})` : name;
}

export function explainRow(r: Row, versions: VersionInfo[], source: number | null): string {
  const name = (v: number) => versionName(versions, v);
  const all = (vs: number[]) => listNames(vs.map(name));
  const be = (vs: number[], one: string, many: string) => (vs.length === 1 ? one : many);
  if (r.status === "match") return "The same in every version.";
  const vague = r.cells.filter((c) => c.state === "ambiguous");
  if (r.reason === "sign-unclear") {
    const c = vague[0] ?? r.cells.find((x) => x.state === "ok")!;
    if (r.odd.length) return `The dash before “${c.facts[0].text}” in ${name(c.version)} can be a minus sign or a list marker. Either way ${all(r.odd)} ${be(r.odd, "differs", "differ")}.`;
    const other = r.cells.find((x) => x.state === "ok")!;
    return `The dash before “${c.facts[0].text}” in ${name(c.version)} can be a minus sign or a list marker. ${name(other.version)} has “${other.facts[0].text}”.`;
  }
  if (r.reason === "year-missing") {
    const full = r.cells.find((c) => c.state === "ok")!;
    const vs = vague.map((c) => c.version);
    return `${all(vs)} ${be(vs, "gives", "give")} no year. ${name(full.version)} has “${full.facts[0].text}”.`;
  }
  if (r.status !== "mismatch") {
    const c = vague[0];
    const options = c.facts[0].values.map((v) => formatValue(r.type, v));
    const what = `“${c.facts[0].text}” in ${name(c.version)} can mean ${options.join(" or ")}.`;
    if (r.status === "resolved") return `${what} ${all(r.resolvedBy)} ${be(r.resolvedBy, "settles", "settle")} it: ${formatValue(r.type, r.value!)}.`;
    return `${what} No other version settles it.`;
  }
  if (!r.odd.length) {
    const lack = r.cells.filter((c) => c.state === "missing").map((c) => c.version);
    if (!lack.length) return "The versions differ. This tool cannot tell which one is right.";
    const have = r.cells.filter((c) => c.state !== "missing").map((c) => c.version);
    return `Found in ${all(have)} but not in ${all(lack)}. This tool cannot tell which is right.`;
  }
  const differ = r.odd.filter((v) => r.cells[v].facts.length);
  const lack = r.odd.filter((v) => !r.cells[v].facts.length);
  const rest = source !== null ? `the source, ${name(source)}` : "the others";
  const parts: string[] = [];
  if (r.reason === "two-readings") {
    const c = r.cells.find((x) => x.state === "ok" && x.facts[0]?.values.length > 1)!;
    const options = c.facts[0].values.map((v) => formatValue(r.type, v)).join(" or ");
    return `“${c.facts[0].text}” in ${name(c.version)} can mean ${options}.${differ.length ? ` ${all(differ)} ${be(differ, "fits", "fit")} neither.` : ""}${lack.length ? ` Not found in ${all(lack)}.` : ""}`;
  }
  if (r.value === null) return `Only ${all(differ)} ${be(differ, "has", "have")} this. It is not in ${rest}.`;
  if (differ.length) parts.push(`${all(differ)} ${be(differ, "differs", "differ")} from ${rest}.`);
  if (lack.length) parts.push(`Not found in ${all(lack)}.`);
  return parts.join(" ");
}

export function explainFix(f: Fix, r: Row, versions: VersionInfo[]): string {
  const name = versionName(versions, f.version);
  const what = TYPE_NAMES[f.type].toLowerCase();
  if (f.action === "replace") return `${name}: change “${f.found}” to ${formatValue(f.type, f.expected!)}. ${versionName(versions, f.example!.version)} has “${f.example!.text}”.`;
  if (f.action === "add") return `${name}: add the ${what} ${formatValue(f.type, f.expected!)}. ${versionName(versions, f.example!.version)} has “${f.example!.text}”.`;
  if (f.example && r.reason === "year-missing") return `${name}: check “${f.found}”. It has no year. ${versionName(versions, f.example.version)} has “${f.example.text}”.`;
  if (f.example && r.reason === "sign-unclear" && r.odd.length) {
    const lead = f.found === null ? `check whether a ${what} is missing` : `check the ${what} “${f.found}”`;
    return `${name}: ${lead}. ${versionName(versions, f.example.version)} has “${f.example.text}”, and the dash before it can be a minus sign.`;
  }
  if (f.example && r.reason === "sign-unclear") return `${name}: check “${f.found}”. The dash before it can be a minus sign. ${versionName(versions, f.example.version)} has “${f.example.text}”.`;
  if (f.example) {
    const options = r.cells[f.example.version].facts[0].values.map((v) => formatValue(f.type, v)).join(" or ");
    const lead = f.found === null ? `check whether a ${what} is missing` : `check the ${what} “${f.found}”`;
    return `${name}: ${lead}. ${versionName(versions, f.example.version)} has “${f.example.text}”, which can mean ${options}.`;
  }
  return f.found === null ? `${name}: check whether a ${what} is missing.` : `${name}: check the ${what} “${f.found}”.`;
}

export function explainWarning(w: Warning, versions: VersionInfo[]): string {
  return `${versionName(versions, w.version)}: ${formatValue("date", w.date)} is a ${WEEKDAYS[w.actual - 1]}, but the notice says “${w.weekdayText}” (${WEEKDAYS[w.written - 1]}).`;
}
