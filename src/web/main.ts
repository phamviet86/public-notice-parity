import {
  checkNotices, detectLanguage, formatValue, getLanguage, LANGUAGES, TYPE_NAMES, versionName,
  type Cell, type CellState, type Report, type Row,
} from "../core/index.ts";
import { SAMPLE } from "./sample.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

type Child = Node | string | null | false | undefined;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string | boolean | undefined> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...children.filter((c): c is Node | string => c !== null && c !== false && c !== undefined));
  return e;
}

const MAX = 10;
const list = $("versions");
const sourceSelect = $<HTMLSelectElement>("source");
const results = $("results");
let nextId = 1;

interface Entry { box: HTMLElement; text: HTMLTextAreaElement; lang: HTMLSelectElement; auto: HTMLOptionElement; title: HTMLElement; remove: HTMLButtonElement }
let entries: Entry[] = [];
/** The version to trust, kept as itself so that removing another version cannot move the choice. */
let trusted: Entry | null = null;

function addVersion(text = "", lang = "auto"): Entry {
  const id = nextId++;
  const auto = el("option", { value: "auto" }, "Detect");
  const select = el("select", { id: `lang-${id}` }, auto, ...LANGUAGES.map((l) => el("option", { value: l.code }, l.english === l.native ? l.english : `${l.english} (${l.native})`)));
  select.value = lang;
  const area = el("textarea", { id: `text-${id}`, rows: "7", dir: "auto", spellcheck: "false", placeholder: "Paste the notice here" });
  area.value = text;
  const title = el("label", { for: `text-${id}`, class: "vtitle" });
  const remove = el("button", { type: "button", class: "quiet small" }, "Remove");
  const box = el("div", { class: "version" },
    el("div", { class: "vhead" }, title, el("label", { class: "vlang" }, el("span", {}, "Language"), select), remove), area);
  const entry: Entry = { box, text: area, lang: select, auto, title, remove };
  area.addEventListener("input", () => { refresh(); stale(); });
  select.addEventListener("change", () => { refresh(); stale(); });
  remove.addEventListener("click", () => {
    const at = entries.indexOf(entry);
    entries.splice(at, 1);
    if (trusted === entry) trusted = null;
    box.remove();
    refresh();
    stale();
    entries[Math.min(at, entries.length - 1)].text.focus();
  });
  entries.push(entry);
  list.append(box);
  return entry;
}

function refresh(): void {
  const labels = entries.map((e, i) => {
    let label = "";
    if (e.lang.value !== "auto") label = getLanguage(e.lang.value)!.english;
    else if (e.text.value.trim()) {
      const d = detectLanguage(e.text.value);
      label = getLanguage(d.code)!.english;
      e.auto.textContent = `Detected: ${label}${d.certain ? "" : "?"}`;
    } else e.auto.textContent = "Detect";
    e.title.textContent = `Version ${i + 1}`;
    e.remove.hidden = entries.length <= 2;
    e.remove.setAttribute("aria-label", `Remove version ${i + 1}`);
    return label ? `Version ${i + 1}, ${label}` : `Version ${i + 1}`;
  });
  sourceSelect.replaceChildren(el("option", { value: "" }, "None, compare all equally"), ...labels.map((l, i) => el("option", { value: String(i) }, l)));
  sourceSelect.value = trusted ? String(entries.indexOf(trusted)) : "";
  $<HTMLButtonElement>("add").disabled = entries.length >= MAX;
}

function reset(items: { text: string; lang: string }[]): void {
  entries.forEach((e) => e.box.remove());
  entries = [];
  trusted = null;
  items.forEach((v) => addVersion(v.text, v.lang));
  while (entries.length < 2) addVersion();
  refresh();
  $("error").textContent = "";
}

function stale(): void {
  const note = document.getElementById("stale");
  if (note) note.hidden = false;
}

/** Symbol and words for each state, so that colour is never the only sign. */
const STATE: Record<CellState, [string, string]> = {
  ok: ["", ""], different: ["≠", "Different"], missing: ["∅", "Not found"], ambiguous: ["?", "Two readings"], absent: ["", "Not here either"],
};

const stateOf = (row: Row, state: CellState): [string, string] =>
  state === "ambiguous" && row.reason === "year-missing" ? ["?", "No year"] : state === "ambiguous" && row.reason === "sign-unclear" ? ["?", "Minus sign?"] : STATE[state];

const markId = (v: number, start: number) => `fact-${v}-${start}`;

function cellNode(r: Report, row: Row, c: Cell): HTMLElement {
  const v = r.versions[c.version];
  const td = el("td", { class: `cell ${c.state}`, role: "cell" });
  td.append(el("span", { class: "who", "aria-hidden": "true" }, versionName(r.versions, c.version)));
  const body = el("div", { class: "body" });
  if (c.facts.length) {
    const f = c.facts[0];
    body.append(el("a", { href: `#${markId(c.version, f.start)}`, class: "fact" }, el("bdi", { lang: v.lang, dir: /^(?:phone|url|email)$/.test(row.type) ? "ltr" : v.dir }, f.text)));
    if (c.facts.length > 1) body.append(el("span", { class: "times" }, ` ${c.facts.length} times`));
    if (row.status !== "match") {
      body.append(el("p", { class: "snippet", lang: v.lang, dir: v.dir }, f.before, el("strong", {}, f.text), f.after));
    }
  }
  const [sign, label] = stateOf(row, c.state);
  if (label) body.append(el("p", { class: "state" }, sign ? el("span", { "aria-hidden": "true", class: "sign" }, sign) : null, label));
  td.append(body);
  return td;
}

function rowNode(r: Report, row: Row): HTMLElement {
  const value = row.value ? formatValue(row.type, row.value) : null;
  return el("tr", { class: row.status, role: "row" },
    el("th", { scope: "row", role: "rowheader" },
      el("span", { class: "type" }, TYPE_NAMES[row.type]),
      value && el("span", { class: "value" }, value),
      row.status !== "match" && el("p", { class: "why" }, row.message)),
    ...row.cells.map((c) => cellNode(r, row, c)));
}

function grid(r: Report): HTMLElement {
  const open = r.rows.filter((x) => x.status !== "match");
  const same = r.rows.filter((x) => x.status === "match");
  const group = (title: string, rows: Row[]) => rows.length ? el("tbody", { role: "rowgroup" },
    el("tr", { class: "group", role: "row" }, el("th", { colspan: String(r.versions.length + 1), scope: "rowgroup", role: "rowheader" }, `${title} (${rows.length})`)),
    ...rows.map((x) => rowNode(r, x))) : null;
  const table = el("table", { role: "table", "aria-label": "Facts by language version" },
    el("thead", { role: "rowgroup" }, el("tr", { role: "row" },
      el("th", { scope: "col", role: "columnheader" }, "Fact"),
      ...r.versions.map((v) => el("th", { scope: "col", role: "columnheader" }, versionName(r.versions, v.index), r.source === v.index && el("span", { class: "tag" }, "trusted"))))),
    group("Look at these", open), group("The same in every version", same));
  const wrap = el("div", { class: "scroll" }, table);
  if (r.versions.length > 4) { wrap.tabIndex = 0; wrap.setAttribute("role", "region"); wrap.setAttribute("aria-label", "Table of facts, scrolls sideways"); }
  return wrap;
}

function texts(r: Report, inputs: string[]): HTMLElement {
  return el("div", { class: "texts" }, ...r.versions.map((v) => {
    const marks = r.rows.flatMap((row) => row.cells[v.index].facts.map((f) => ({ f, row, state: row.cells[v.index].state })))
      .sort((a, b) => a.f.start - b.f.start);
    const p = el("p", { class: "text", lang: v.lang, dir: v.dir });
    let at = 0;
    for (const { f, row, state } of marks) {
      if (f.start < at) continue;
      p.append(inputs[v.index].slice(at, f.start));
      const [sign, label] = stateOf(row, state);
      p.append(el("mark", { id: markId(v.index, f.start), tabindex: "-1", class: state },
        sign ? el("span", { class: "sign", "aria-hidden": "true" }, sign) : null, f.text, label ? el("span", { class: "sr" }, ` (${label.toLowerCase()})`) : null));
      at = f.end;
    }
    p.append(inputs[v.index].slice(at));
    return el("section", { class: "sheet" }, el("h4", {}, versionName(r.versions, v.index)), p);
  }));
}

function verdict(r: Report): [string, string] {
  const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  const s = r.summary;
  if (r.status === "no-facts") return ["No facts found", "There are no dates, times, numbers or links to compare in these texts, so nothing was checked."];
  if (r.status === "mismatch") {
    const parts = [s.mismatch && n(s.mismatch, "fact differs", "facts differ"), s.warnings && n(s.warnings, "weekday does not fit its date", "weekdays do not fit their dates")].filter(Boolean);
    return [parts.join(", "), `${n(s.match + s.resolved, "fact matches", "facts match")}.${s.ambiguous ? ` ${n(s.ambiguous, "fact is", "facts are")} unclear.` : ""}`];
  }
  if (r.status === "ambiguous") return [n(s.ambiguous, "fact is unclear", "facts are unclear"), r.rows.some((x) => x.status === "ambiguous" && x.reason !== "two-readings") ? "Look at the rows marked with a question mark." : "No version says plainly which reading is right. Write the month as a word, or add a.m. or p.m."];
  return ["The facts match", `${n(s.match + s.resolved, "fact is", "facts are")} the same in every version. A person who reads each language should still check the wording.`];
}

async function copy(text: string, button: HTMLButtonElement, fallback: HTMLElement): Promise<void> {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch {
    const range = document.createRange();
    range.selectNodeContents(fallback);
    getSelection()?.removeAllRanges();
    getSelection()?.addRange(range);
    ok = document.execCommand("copy");
  }
  const before = button.textContent;
  button.textContent = ok ? "Copied" : "Press Ctrl+C to copy";
  setTimeout(() => { button.textContent = before; }, 2500);
}

function show(r: Report, inputs: string[]): void {
  const [title, detail] = verdict(r);
  const notes = [...r.warnings.map((w) => w.message), ...r.fixes.map((f) => f.message)];
  const unsure = r.versions.filter((v) => !v.langCertain);
  const heading = el("h2", { id: "verdict", tabindex: "-1" }, title);
  const parts: Child[] = [
    el("p", { id: "stale", class: "stale", role: "status", hidden: true }, "You changed the notice. Check the facts again to update this."),
    el("div", { class: `verdict ${r.status}` }, heading, el("p", {}, detail),
      unsure.length > 0 && el("p", { class: "unsure" }, `Not sure about the language of ${unsure.map((v) => `version ${v.index + 1}`).join(", ")}. Choose it above and check again.`)),
  ];
  if (r.rows.length) parts.push(el("h3", {}, "Facts side by side"), grid(r));
  if (notes.length) {
    const ol = el("ul", { class: "fixes" }, ...notes.map((n) => el("li", {}, n)));
    const button = el("button", { type: "button", class: "quiet" }, "Copy this list");
    button.addEventListener("click", () => copy(notes.map((n) => `- ${n}`).join("\n"), button, ol));
    parts.push(el("h3", {}, "To fix or check"), ol, button);
  }
  parts.push(el("h3", {}, "Facts found in each text"), texts(r, inputs));
  results.replaceChildren(...parts.filter((x): x is Node => x instanceof Node));
  results.hidden = false;
  heading.focus();
  heading.scrollIntoView({ block: "start" });
}

$("form").addEventListener("submit", (e) => {
  e.preventDefault();
  const error = $("error");
  error.textContent = "";
  const empty = entries.findIndex((x) => !x.text.value.trim());
  if (empty >= 0) {
    error.textContent = `Version ${empty + 1} is empty. Paste its text${entries.length > 2 ? " or remove it" : ""}.`;
    entries[empty].text.focus();
    return;
  }
  const inputs = entries.map((x) => x.text.value);
  try {
    show(checkNotices(entries.map((x) => ({ text: x.text.value, lang: x.lang.value === "auto" ? undefined : x.lang.value })), {
      source: trusted ? entries.indexOf(trusted) : undefined,
      referenceDate: $<HTMLInputElement>("date").value || undefined,
    }), inputs);
  } catch (err) {
    error.textContent = err instanceof Error ? err.message : String(err);
  }
});

$("add").addEventListener("click", () => { const e = addVersion(); refresh(); e.text.focus(); });
$("sample").addEventListener("click", () => {
  reset(SAMPLE.map((v) => ({ text: v.text, lang: "auto" })));
  $<HTMLFormElement>("form").requestSubmit();
});
$("clear").addEventListener("click", () => { reset([]); results.hidden = true; results.replaceChildren(); entries[0].text.focus(); });
sourceSelect.addEventListener("change", () => { trusted = sourceSelect.value === "" ? null : entries[+sourceSelect.value]; stale(); });
$("date").addEventListener("change", stale);
$("languages").textContent = LANGUAGES.map((l) => l.english).join(", ");
reset([]);
