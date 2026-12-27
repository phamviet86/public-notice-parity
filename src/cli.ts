import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { checkNotices, detectLanguage, formatValue, getLanguage, LANGUAGES, TYPE_NAMES, versionName, type Report, type VersionInput } from "./core/index.ts";

declare const __VERSION__: string;

const HELP = `notice-parity: check that one notice has the same facts in every language version.

Usage
  notice-parity check <file> <file> [more files] [options]
  notice-parity languages

Options
  --json               Print the full report as JSON
  --lang <list>        Languages in file order, for example en,es,fr. "auto" detects one
  --source <n|file>    Treat this version as correct: its position (1 is the first) or file name
  --date <YYYY-MM-DD>  Check weekdays of dates that have no year, using the year closest to this date
  --strict             Also exit 1 when a fact stays ambiguous
  -h, --help           Show this help
  -v, --version        Show the version

Exit codes
  0  the facts match (ambiguous facts are listed, see --strict)
  1  at least one mismatch, or a weekday that does not fit its date
  2  the check could not run, or no facts were found

It checks facts, not meaning. A match does not mean the translation is right.
Languages: ${LANGUAGES.map((l) => `${l.code} ${l.english}`).join(", ")}
`;

class UsageError extends Error {}

function parse(argv: string[]) {
  const files: string[] = [];
  const o: { json: boolean; strict: boolean; lang?: string; source?: string; date?: string } = { json: argv.includes("--json"), strict: false };
  for (let i = 0; i < argv.length; i++) {
    const [flag, inline] = argv[i].startsWith("--") ? argv[i].split(/=(.*)/s) : [argv[i]];
    const value = () => {
      const v = inline ?? argv[++i];
      if (v === undefined || v === "") throw new UsageError(`${flag} needs a value.`);
      return v;
    };
    if (flag === "--json") continue;
    else if (flag === "--strict") o.strict = true;
    else if (flag === "--lang") o.lang = value();
    else if (flag === "--source") o.source = value();
    else if (flag === "--date") o.date = value();
    else if (flag.startsWith("-")) throw new UsageError(`Unknown option ${flag}. Run notice-parity --help.`);
    else files.push(argv[i]);
  }
  return { files, o };
}

/** "notice.es.txt" and "es.txt" name their language. Used only when the text itself leaves doubt. */
function languageFromName(file: string): string | undefined {
  const part = /(?:^|[._-])([a-z]{2})(?:[-_][A-Za-z]{2,4})?\.[^.]+$/.exec(basename(file))?.[1];
  return part && getLanguage(part) ? part : undefined;
}

function readVersion(file: string, lang: string | undefined): VersionInput {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(file));
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    throw new UsageError(code === "ENOENT" ? `File not found: ${file}` : code === "EISDIR" ? `${file} is a folder.` : `Cannot read ${file} as UTF-8 text.`);
  }
  const auto = !lang || lang === "auto";
  return { name: basename(file), text, lang: !auto ? lang : detectLanguage(text).certain ? undefined : languageFromName(file) };
}

function printReport(r: Report): string {
  const out: string[] = [];
  const name = (v: number) => versionName(r.versions, v);
  for (const v of r.versions) out.push(`${name(v.index)}: ${LANGUAGES.find((l) => l.code === v.lang)!.english}${v.langDetected ? (v.langCertain ? " (detected)" : " (a guess, set it with --lang)") : ""}, ${v.facts} facts`);
  const show = r.rows.filter((x) => x.status !== "match");
  for (const row of show) {
    out.push("", `${{ mismatch: "MISMATCH", ambiguous: "AMBIGUOUS", resolved: "SETTLED", match: "MATCH" }[row.status]}  ${TYPE_NAMES[row.type]}${row.value ? ` ${formatValue(row.type, row.value)}` : ""}`);
    out.push(`  ${row.message}`);
    for (const c of row.cells) {
      const f = c.facts[0];
      const mark = { ok: "  ", absent: "  ", ambiguous: "? ", different: "≠ ", missing: "– " }[c.state];
      out.push(`  ${mark}${name(c.version)}: ${f ? `${f.before}[${f.text}]${f.after}` : c.state === "missing" ? "not found" : "not there"}`);
    }
  }
  if (r.warnings.length) out.push("", "WEEKDAY DOES NOT FIT THE DATE", ...r.warnings.map((w) => `  ${w.message}`));
  if (r.fixes.length) out.push("", "TO FIX OR CHECK", ...r.fixes.map((f) => `  - ${f.message}`));
  const s = r.summary;
  out.push("", `${s.match} match, ${s.mismatch} mismatch, ${s.ambiguous} ambiguous, ${s.resolved} settled by another version, ${s.warnings} weekday warnings.`);
  if (r.status === "no-facts") out.push("No facts were found, so nothing was checked.");
  out.push(r.disclaimer);
  return out.join("\n");
}

function main(argv: string[]): number {
  const json = argv.includes("--json");
  try {
    if (!argv.length || argv.includes("-h") || argv.includes("--help")) { console.log(HELP); return argv.length ? 0 : 2; }
    if (argv.includes("-v") || argv.includes("--version")) { console.log(__VERSION__); return 0; }
    const [command, ...rest] = argv;
    if (command === "languages") { for (const l of LANGUAGES) console.log(`${l.code}\t${l.english}\t${l.native}`); return 0; }
    if (command !== "check") throw new UsageError(`Unknown command ${command}. Run notice-parity --help.`);
    const { files, o } = parse(rest);
    if (files.length < 2 || files.length > 10) throw new UsageError("Give between 2 and 10 files, one for each language version.");
    const langs = o.lang?.split(",").map((x) => x.trim());
    if (langs && langs.length !== files.length) throw new UsageError(`--lang lists ${langs.length} languages for ${files.length} files.`);
    let source: number | undefined;
    if (langs?.some((x) => !x)) throw new UsageError("--lang has an empty item. Write auto to detect a language.");
    if (o.source) {
      source = files.indexOf(o.source);
      if (source < 0) {
        const named = files.flatMap((f, i) => (basename(f) === o.source ? [i] : []));
        if (named.length > 1) throw new UsageError(`--source ${o.source} fits ${named.length} files. Give the path as you wrote it, or the position.`);
        source = named[0] ?? -1;
      }
      if (source < 0 && /^\d+$/.test(o.source) && +o.source >= 1 && +o.source <= files.length) source = +o.source - 1;
      if (source < 0) throw new UsageError(`--source ${o.source} is not one of the files.`);
    }
    const report = checkNotices(files.map((f, i) => readVersion(f, langs?.[i])), { source, referenceDate: o.date });
    console.log(json ? JSON.stringify(report, null, 2) : printReport(report));
    if (report.status === "no-facts") return 2;
    return report.status === "mismatch" || (o.strict && report.status === "ambiguous") ? 1 : 0;
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (json) console.log(JSON.stringify({ schema: "notice-parity/1", status: "error", error: message }, null, 2));
    console.error(`notice-parity: ${message}`);
    return 2;
  }
}

process.exitCode = main(process.argv.slice(2));
