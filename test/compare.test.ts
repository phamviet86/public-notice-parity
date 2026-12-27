import assert from "node:assert/strict";
import { test } from "node:test";
import { checkNotices, detectLanguage, type VersionInput } from "../src/core/index.ts";

const v = (o: Record<string, string>): VersionInput[] => Object.entries(o).map(([lang, text]) => ({ lang: lang.slice(0, 2), text }));

test("equal facts in different formats match", () => {
  const r = checkNotices(v({
    en: "Tuesday, March 9, 2027 at 5:30 p.m. Fee $2.50 for twelve people.",
    es: "Martes 9 de marzo de 2027 a las 17:30. Cuesta $2.50 para 12 personas.",
    fr: "Mardi 9 mars 2027 à 17 h 30. Tarif 2,50 $ pour douze personnes.",
    ar: "الثلاثاء ٩ مارس ٢٠٢٧ الساعة ٥:٣٠ مساءً. الرسوم ٢٫٥٠ دولار لاثني عشر شخصًا.",
  }));
  assert.equal(r.status, "match", JSON.stringify(r.rows.filter((x) => x.status !== "match")));
  assert.equal(r.fixes.length, 0);
  assert.match(r.disclaimer, /not meaning/);
});

test("three versions: names the odd one out and suggests the fix", () => {
  const r = checkNotices(v({ en: "Come at 3 p.m.", es: "Venga a las 15:00.", fr: "Venez à 16 h." }));
  const row = r.rows[0];
  assert.equal(r.rows.length, 1);
  assert.deepEqual([row.status, row.value, row.odd, row.cells.map((c) => c.state)], ["mismatch", "15:00", [2], ["ok", "ok", "different"]]);
  assert.deepEqual([r.fixes[0].action, r.fixes[0].found, r.fixes[0].expected], ["replace", "16 h", "15:00"]);
});

test("two versions: says only that they differ", () => {
  const r = checkNotices(v({ en: "Come at 3 p.m.", fr: "Venez à 16 h." }));
  assert.deepEqual([r.rows[0].status, r.rows[0].value, r.rows[0].odd], ["mismatch", null, []]);
  assert.match(r.rows[0].message, /cannot tell/);
  assert.ok(r.fixes.every((f) => f.action === "check"));
});

test("a chosen source decides, even against the majority", () => {
  const r = checkNotices(v({ en: "Come at 3 p.m.", es: "Venga a las 16:00.", fr: "Venez à 16 h." }), { source: 0 });
  assert.deepEqual([r.rows[0].value, r.rows[0].odd], ["15:00", [1, 2]]);
});

test("missing and extra facts", () => {
  const missing = checkNotices(v({ en: "Bring $5.", es: "Traiga $5.", fr: "Venez." }));
  assert.deepEqual([missing.rows[0].odd, missing.rows[0].cells[2].state, missing.fixes[0].action], [[2], "missing", "add"]);
  const extra = checkNotices(v({ en: "Call us.", es: "Llame.", fr: "Appelez le 01 99 00 12 34." }));
  assert.deepEqual([extra.rows[0].value, extra.rows[0].odd, extra.rows[0].cells[0].state], [null, [2], "absent"]);
});

test("repeated facts are counted", () => {
  const same = checkNotices(v({ en: "Room 4 holds 4 people.", es: "El aula 4 es para 4 personas." }));
  assert.deepEqual([same.status, same.rows.length, same.rows[0].count], ["match", 1, 2]);
  const lost = checkNotices(v({ en: "Room 4 holds 4 people.", es: "El aula 4 es para personas." }));
  assert.deepEqual([lost.status, lost.summary.match, lost.summary.mismatch], ["mismatch", 1, 1]);
});

test("an English all-number date is ambiguous and another version can settle it", () => {
  const settled = checkNotices(v({ en: "Closed on 03/04/2026.", fr: "Fermé le 3 avril 2026." }));
  assert.deepEqual([settled.status, settled.rows[0].status, settled.rows[0].value, settled.rows[0].resolvedBy], ["match", "resolved", "2026-04-03", [1]]);
  assert.match(settled.rows[0].message, /can mean 3 April 2026 or 4 March 2026/);
});

test("the same digits copied into another language settle nothing", () => {
  const r = checkNotices(v({ en: "Closed on 03/04/2026.", es: "Cerrado el 03/04/2026." }));
  assert.deepEqual([r.status, r.rows[0].status, r.rows[0].value], ["ambiguous", "ambiguous", null]);
});

test("a time without morning or evening is settled by the others", () => {
  const r = checkNotices(v({ en: "Come at 3:30.", fr: "Venez à 15 h 30." }));
  assert.deepEqual([r.rows[0].status, r.rows[0].value], ["resolved", "15:30"]);
  assert.equal(checkNotices(v({ en: "Come at 3:30.", fr: "Venez à 16 h 30." })).status, "mismatch");
});

test("weekday against date", () => {
  const wrong = checkNotices(v({ en: "Friday 9 March 2027", es: "Viernes 9 de marzo de 2027" }));
  assert.equal(wrong.status, "mismatch");
  assert.deepEqual([wrong.warnings.length, wrong.warnings[0].written, wrong.warnings[0].actual], [2, 5, 2]);
  const noYear = v({ en: "Friday 9 March", es: "Viernes 9 de marzo" });
  assert.equal(checkNotices(noYear).warnings.length, 0);
  assert.equal(checkNotices(noYear, { referenceDate: "2027-02-01" }).warnings.length, 2);
  assert.equal(checkNotices(noYear, { referenceDate: "2029-02-01" }).warnings.length, 0);
});

test("a missing year is not a mismatch, a different year is", () => {
  assert.equal(checkNotices(v({ en: "5 March 2026", fr: "5 mars" })).status, "match");
  assert.equal(checkNotices(v({ en: "5 March 2026", fr: "5 mars 2027" })).status, "mismatch");
});

test("phone numbers: national and international forms", () => {
  assert.equal(checkNotices(v({ en: "Call +44 20 7946 0555", fr: "Appelez le 020 7946 0555" })).status, "match");
  assert.equal(checkNotices(v({ en: "Call 020 7946 0555", fr: "Appelez le 020 7946 0556" })).status, "mismatch");
});

test("weak words never raise a flag but can confirm", () => {
  assert.equal(checkNotices(v({ en: "One of us is on the first floor. Pay €5.", fr: "Quelqu'un est en bas. Payez 5 €." })).status, "match");
  assert.equal(checkNotices(v({ en: "Bring 2 copies, both signed.", ar: "أحضروا نسختين موقعتين." })).status, "match");
});

test("links that differ only in their language part match", () => {
  assert.equal(checkNotices(v({ en: "example.org/en/apply", es: "example.org/es/apply" })).status, "match");
  assert.equal(checkNotices(v({ en: "example.org/en/apply", es: "example.org/es/help" })).status, "mismatch");
});

test("a lost currency or a shifted decimal is a mismatch", () => {
  assert.equal(checkNotices(v({ en: "Pay €1,250", fr: "Payez 1,250 €" })).status, "ambiguous");
  assert.equal(checkNotices(v({ en: "Pay €1,250", fr: "Payez 125 €" })).status, "mismatch");
  assert.equal(checkNotices(v({ en: "Pay €12.50", fr: "Payez 12,50" })).status, "mismatch");
});

test("bad input is refused", () => {
  assert.throws(() => checkNotices([{ text: "a" }]), /between 2 and 10/);
  assert.throws(() => checkNotices([{ text: "a" }, { text: " " }]), /no text/);
  assert.throws(() => checkNotices([{ text: "a", lang: "xx" }, { text: "b" }]), /not supported/);
  assert.throws(() => checkNotices([{ text: "a" }, { text: "b" }], { referenceDate: "2026-02-30" }), /real date/);
  assert.equal(checkNotices([{ text: "Hello there", lang: "en" }, { text: "Bonjour", lang: "fr" }]).status, "no-facts");
});

test("language detection", () => {
  const t: Record<string, string> = {
    en: "The clinic is open for you and your family", es: "La clínica está abierta para usted y su familia los lunes", fr: "La clinique est ouverte pour vous et votre famille",
    vi: "Phòng khám mở cửa cho quý vị và gia đình", zh: "诊所为您和家人开放", ar: "العيادة مفتوحة لكم ولعائلاتكم", hi: "क्लिनिक आपके और आपके परिवार के लिए खुला है",
  };
  for (const [code, text] of Object.entries(t)) assert.deepEqual(detectLanguage(text), { code, certain: true });
  assert.equal(detectLanguage("12:30").certain, false);
});
