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

test("a missing year is sent to review, a different year is a mismatch", () => {
  const r = checkNotices(v({ en: "Ends March 8, 2028.", zh: "3月8日截止。" }));
  assert.deepEqual([r.status, r.rows[0].reason, r.rows[0].cells.map((c) => c.state)], ["ambiguous", "year-missing", ["ok", "ambiguous"]]);
  assert.match(r.fixes[0].message, /Chinese: check “3月8日”\. It has no year\. English has “March 8, 2028”/);
  // A year given elsewhere in the notice is enough.
  assert.equal(checkNotices(v({ en: "Spring 2028. Ends March 8.", fr: "Printemps 2028. Fin le 8 mars 2028." })).status, "match");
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

test("a link in another version's language is a mismatch", () => {
  assert.equal(checkNotices(v({ en: "https://rilo.example/en/register", fr: "https://rilo.example/zh/register" })).status, "mismatch");
  assert.equal(checkNotices(v({ en: "https://rilo.example/en/register", fr: "https://rilo.example/fr/register" })).status, "match");
  assert.equal(checkNotices(v({ en: "https://rilo.example?key=Ab", fr: "https://rilo.example?key=ab" })).status, "mismatch");
  assert.equal(checkNotices(v({ en: "https://rilo.example/Apply", fr: "https://rilo.example/apply" })).status, "mismatch");
});

test("a lost minus sign is a mismatch, a discount written both ways is not", () => {
  assert.equal(checkNotices(v({ en: "Change: -5%", fr: "Variation : +5%" })).status, "mismatch");
  assert.equal(checkNotices(v({ en: "It may fall to −8 °C", zh: "气温可能降至8℃" })).status, "mismatch");
  assert.equal(checkNotices(v({ en: "It may fall to −8 °C", zh: "气温可能降至零下8℃" })).status, "match");
  assert.equal(checkNotices(v({ en: "20% off everything", fr: "-20 % sur tout" })).status, "match");
});

test("large numbers that differ in the last digit are a mismatch", () => {
  assert.equal(checkNotices(v({ en: "Code 1234567890123456", fr: "Code 1234567890123457" })).status, "mismatch");
});

test("a copied thousands mark in Spanish is sent to review", () => {
  assert.equal(checkNotices(v({ en: "Prize: 1,000 euros", es: "Premio: 1,000 euros" })).status, "ambiguous");
  assert.equal(checkNotices(v({ en: "Prize: 1,000 euros", es: "Premio: 1.000 euros" })).status, "match");
});

test("a date that fits two versions takes no side, in any file order", () => {
  const texts: [string, string][] = [["en", "03/04"], ["fr", "3 avril"], ["es", "4 de marzo"]];
  for (const order of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
    const r = checkNotices(order.map((i) => ({ lang: texts[i][0], text: texts[i][1] })));
    assert.deepEqual([r.rows.length, r.rows[0].status, r.rows[0].odd, r.rows[0].value], [1, "mismatch", [], null], String(order));
    assert.ok(r.fixes.every((f) => f.action === "check" && f.expected === null));
  }
  // With enough clear versions on one side the vague one is not blamed.
  const more = checkNotices([...texts, ["fr", "3 avril"], ["vi", "ngày 3 tháng 4"]].map(([lang, text]) => ({ lang, text })));
  assert.deepEqual([more.rows[0].odd, more.rows[0].value], [[2], "--04-03"]);
});

test("a trusted version with two readings gives nothing to write", () => {
  const r = checkNotices(v({ en: "03/04", fr: "5 avril" }), { source: 0 });
  assert.deepEqual([r.rows[0].value, r.rows[0].odd, r.fixes.length, r.fixes[0].action, r.fixes[0].expected], [null, [1], 1, "check", null]);
  assert.match(r.fixes[0].message, /can mean 3 April or 4 March/);
  assert.match(r.rows[0].message, /French fits neither/);
});

test("a majority is more than half", () => {
  const odd = (...texts: string[]) => checkNotices(texts.map((text) => ({ lang: "en", text }))).rows[0].odd;
  assert.deepEqual(odd("12", "12", "13", "14", "15"), []);
  assert.deepEqual(odd("12", "12", "13", "13"), []);
  assert.deepEqual(odd("12", "12", "13", "14"), []);
  assert.deepEqual(odd("12", "12", "12", "13", "14"), [3, 4]);
});

test("digits copied in another script or without zeros settle nothing", () => {
  assert.equal(checkNotices(v({ en: "03/04/2027", ar: "٠٣/٠٤/٢٠٢٧" })).status, "ambiguous");
  assert.equal(checkNotices(v({ en: "03/04/2027", fr: "3/4/2027" })).status, "ambiguous");
  assert.equal(checkNotices(v({ en: "4/3", zh: "4月3日" })).rows[0].status, "resolved");
});

test("a weekday after the date, with or without punctuation", () => {
  const count = (lang: string, text: string) => checkNotices([{ lang, text }, { lang, text }]).warnings.length / 2;
  for (const [lang, text] of [["en", "April 5, 2027 Tuesday"], ["zh", "2027年4月5日星期二"], ["zh", "2027年4月5日 星期二"], ["fr", "5 avril 2027 mardi"], ["vi", "5/4/2027 thứ Ba"], ["ar", "٥ أبريل ٢٠٢٧ الثلاثاء"], ["hi", "5 अप्रैल 2027 मंगलवार"]]) assert.equal(count(lang, text), 1, text);
  for (const [lang, text] of [["en", "April 5, 2027 Monday"], ["zh", "2027年4月5日星期一"], ["en", "Closed April 5, 2027\nTuesday: open"], ["en", "From April 5, 2027, Tuesday to Friday"], ["en", "April 5, 2027, Tuesday April 6, 2027"], ["en", "From April 5, 2027 Tuesdays at 6 p.m."]]) assert.equal(count(lang, text), 0, text);
});

test("a bare hour after a cue matches a time, and only the same one", () => {
  const cues: [string, string][] = [["en", "Doors close at 8."], ["en", "Depart by 8"], ["en", "Open until 8"], ["es", "Llegue antes de las 8."], ["fr", "Arrivez avant 8."], ["zh", "请在8前到达"], ["ar", "احضروا قبل 8."], ["vi", "Đến trước 8."], ["hi", "8 से पहले आएँ।"]];
  for (const [lang, text] of cues) {
    const other = lang === "vi" ? "zh" : "vi";
    const time = (h: number) => (other === "zh" ? `${h}点` : `lúc ${h} giờ`);
    const check = (h: number) => checkNotices([{ lang, text }, { lang: other, text: time(h) }]);
    assert.equal(check(8).status, "match", text);
    assert.equal(check(9).status, "mismatch", text);
  }
  assert.equal(checkNotices(v({ en: "Bring a snack for 8.", vi: "lúc 8 giờ" })).status, "mismatch");
});

test("NUL characters are refused", () => {
  assert.throws(() => checkNotices([{ text: "1\u00002\u0000" }, { text: "12" }]), /UTF-16/);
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

test("a changed bare hour or room number is never lost", () => {
  const zh = (h: number, n: number) => `${h}点关门。请到${n}号房间。`;
  for (let h = 1; h <= 12; h++) for (let n = 1; n <= 14; n++) {
    const en = { lang: "en", text: `Doors close at ${h}. Please go to room ${n}.` };
    const status = (a: number, b: number) => checkNotices([en, { lang: "zh", text: zh(a, b) }]).status;
    assert.equal(status(h, n), "match", `${h} ${n}`);
    assert.equal(status((h % 12) + 1, n), "mismatch", `${h} ${n}`);
    assert.equal(status(h, n + 1), "mismatch", `${h} ${n}`);
  }
});

test("a spaced minus sign, and one before a currency at the start of a line", () => {
  assert.equal(checkNotices(v({ en: "Change: − 5%", fr: "Variation : +5%" })).status, "mismatch");
  assert.equal(checkNotices(v({ en: "Change: - 5%", fr: "Variation : +5%" })).status, "mismatch");
  assert.equal(checkNotices(v({ en: "−€50", fr: "+€50" })).status, "mismatch");
  assert.equal(checkNotices(v({ en: "− 20 chairs", fr: "20 chaises" })).status, "mismatch");
  assert.equal(checkNotices(v({ en: "Price – 20 € for all", fr: "Prix : 20 € pour tous" })).status, "match");
});

test("a hyphen that may be a list marker is sent to review", () => {
  for (const [en, fr] of [["-€50", "€50"], ["- €50", "€50"], ["- 5%", "5 %"], ["-2 photos", "2 photos"]]) {
    const r = checkNotices(v({ en, fr }));
    assert.deepEqual([r.status, r.rows[0].reason, r.rows[0].cells[0].state], ["ambiguous", "sign-unclear", "ambiguous"], en);
    assert.match(r.fixes[0].message, /can be a minus sign/);
  }
  // The same marker or a bullet in the other version, or an ordinary list item, needs no review.
  for (const [en, fr] of [["-2 photos\n-1 form", "- 2 photos\n- 1 formulaire"], ["-€50 a day", "• 50 € par jour"], ["- 20 chairs", "20 chaises"], ["-€50", "−50 €"]]) {
    assert.equal(checkNotices(v({ en, fr })).status, "match", en);
  }
  // A doubtful dash takes no side and gives no value.
  assert.deepEqual(checkNotices(v({ en: "-€50", fr: "−50 €", es: "50 €" })).rows[0].odd, []);
  const r = checkNotices(v({ en: "-€50", fr: "60 €" }), { source: 0 });
  assert.deepEqual([r.rows[0].value, r.fixes[0].action], [null, "check"]);
});

test("copies of an ambiguous date are no evidence for one reading", () => {
  const texts = { en: "03/04", fr: "03/04", es: "5 de abril" };
  for (const source of [undefined, 0, 1]) {
    const r = checkNotices(v(texts), { source });
    assert.deepEqual([r.rows[0].value, r.rows[0].odd, r.fixes.map((f) => [f.action, f.expected])], [null, [2], [["check", null]]], String(source));
    assert.match(r.fixes[0].message, /can mean 3 April or 4 March/);
  }
  // It could be either one, so nobody is named, however many copies there are.
  const either = checkNotices(["en", "fr", "vi", "ar", "es"].map((lang) => ({ lang, text: lang === "es" ? "4 de marzo" : "03/04" })));
  assert.deepEqual([either.rows[0].odd, either.rows[0].value], [[], null]);
  // A version that writes the month settles it, and is the one that is quoted.
  const settled = checkNotices(v({ en: "03/04", fr: "3 avril", es: "5 de abril" }));
  assert.equal(settled.fixes[0].message, "Spanish: change “5 de abril” to 3 April. French has “3 avril”.");
});

test("a final slash is ignored in the path only", () => {
  const status = (a: string, b: string) => checkNotices(v({ en: `https://faro.example${a}`, fr: `https://faro.example${b}` })).status;
  assert.equal(status("?code=AB/", "?code=AB"), "mismatch");
  assert.equal(status("/a#b/", "/a#b"), "mismatch");
  assert.equal(status("/a/", "/a"), "match");
  assert.equal(status("/a/?x=1", "/a?x=1"), "match");
});

test("a lost currency code is a mismatch", () => {
  assert.equal(checkNotices(v({ en: "Fee CNY 500", zh: "费用500元" })).status, "match");
  assert.equal(checkNotices(v({ en: "Fee RMB 500", zh: "费用人民币500元" })).status, "match");
  assert.equal(checkNotices(v({ en: "Fee CNY 500", zh: "费用500" })).status, "mismatch");
});
