import { SYMBOLS } from "../src/core/lang/pack.ts";
import { fold } from "../src/core/text.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { extractFacts, getLanguage, type FactType } from "../src/core/index.ts";

/** Reads a text and returns "value" or "value|value" for each fact of one type. */
function read(lang: string, text: string, type: FactType): string {
  return extractFacts(text, getLanguage(lang)!).filter((f) => f.type === type && !f.soft).map((f) => f.readings.map((r) => r.value).join("|")).join(" ");
}

const CASES: Record<string, [FactType, string, string][]> = {
  en: [
    ["date", "Tuesday, March 5, 2026", "2026-03-05"],
    ["date", "the 5th of March 2026", "2026-03-05"],
    ["date", "5–9 March 2026", "2026-03-05 2026-03-09"],
    ["date", "March 5 and 12, 2026", "2026-03-05 2026-03-12"],
    ["date", "from 28 February to 3 March 2026", "--02-28 2026-03-03"],
    ["date", "on 03/04", "--04-03|--03-04"],
    ["date", "on 03/04/2026", "2026-04-03|2026-03-04"],
    ["date", "on 13/04/2026", "2026-04-13"],
    ["date", "on 04/04/2026", "2026-04-04"],
    ["date", "2026-03-05", "2026-03-05"],
    ["date", "You may march in May", "--05"],
    ["date", "April 20: bring a form", "--04-20"],
    ["weekday", "Mon–Fri, Saturdays", "1 5 6"],
    ["weekday", "We sat in the sun", ""],
    ["time", "9 a.m., 9:15 PM, 12 a.m., 12:30 pm", "09:00 21:15 00:00 12:30"],
    ["time", "noon to midnight", "12:00 00:00"],
    ["time", "half past eight in the morning", "08:30"],
    ["time", "a quarter to nine at night", "20:45"],
    ["time", "from 9 to 11:30 a.m.", "09:00 11:30"],
    ["time", "9 to 5 p.m.", "09:00 17:00"],
    ["time", "2:00–4:30 p.m.", "14:00 16:30"],
    ["time", "at 3:30", "03:30|15:30"],
    ["time", "8:00–17:00", "08:00 17:00"],
    ["phone", "call +1 (202) 555-0142 or 202-555-0143", "+12025550142 2025550143"],
    ["phone", "Phone: 02079460123", "02079460123"],
    ["amount", "$1,250.50, £20, €5, 30 dollars", "$:1250.5 GBP:20 EUR:5 DOLLAR:30"],
    ["amount", "$5–10", "$:5 $:10"],
    ["percent", "20%, 5 percent, 2.5 per cent", "20 5 2.5"],
    ["number", "1,500 people, twenty-five chairs, one hundred cups", "1500 25 100"],
    ["number", "1.500", "1.5|1500"],
    ["url", "See https://www.Example.org/Form/ or help.example.org.", "example.org/Form help.example.org"],
    ["email", "Write to Info@Example.org.", "info@example.org"],
  ],
  es: [
    ["date", "el martes 5 de marzo de 2026", "2026-03-05"],
    ["date", "del 5 al 9 de marzo de 2026", "2026-03-05 2026-03-09"],
    ["date", "el 1.º de mayo", "--05-01"],
    ["date", "03/04/2026", "2026-04-03"],
    ["date", "del lunes 5 al viernes 9 de enero de 2026", "2026-01-05 2026-01-09"],
    ["weekday", "miércoles y sábados", "3 6"],
    ["time", "a las 8:30 de la mañana, 5 p. m., 17 h", "08:30 17:00 17:00"],
    ["time", "a las ocho y media de la tarde", "20:30"],
    ["time", "las nueve menos cuarto de la noche", "20:45"],
    ["time", "de 9 a 11:30 de la mañana", "09:00 11:30"],
    ["time", "al mediodía, a medianoche, 12 del mediodía", "12:00 00:00 12:00"],
    ["phone", "Llame al 612 345 678", "612345678"],
    ["amount", "12,50 €, 1.500 pesos, 10 000 dólares, $32,000", "EUR:12.5 PESO:1500 DOLLAR:10000 $:32000"],
    ["percent", "15 por ciento y 20 %", "15 20"],
    ["number", "treinta y cinco sillas, veintidós mesas, cien vasos", "35 22 100"],
    ["number", "1.500 personas", "1500"],
    ["url", "www.example.org/es", "example.org/es"],
    ["email", "info@example.org", "info@example.org"],
  ],
  fr: [
    ["date", "le mardi 5 mars 2026", "2026-03-05"],
    ["date", "le 1er mai", "--05-01"],
    ["date", "du 5 au 9 août 2026", "2026-08-05 2026-08-09"],
    ["date", "05/03/2026", "2026-03-05"],
    ["weekday", "du lundi au vendredi", "1 5"],
    ["time", "8 h 30, 14h, 9 h", "08:30 14:00 09:00"],
    ["time", "huit heures et demie du matin", "08:30"],
    ["time", "neuf heures moins le quart du soir", "20:45"],
    ["time", "à midi, l'après-midi, à minuit", "12:00 00:00"],
    ["time", "de 9 à 11 h", "09:00 11:00"],
    ["phone", "Appelez le 01 99 00 12 34", "0199001234"],
    ["amount", "12,50 €, 1 500 euros, 15 $", "EUR:12.5 EUR:1500 $:15"],
    ["amount", "1\u202f500 €", "EUR:1500"],
    ["percent", "20 % et cinq pour cent", "20 5"],
    ["number", "quatre-vingt-dix-sept, soixante et onze, vingt et un, septante-deux", "97 71 21 72"],
    ["url", "www.example.org/fr", "example.org/fr"],
    ["email", "info@example.org", "info@example.org"],
  ],
  zh: [
    ["date", "2026年3月5日（星期四）", "2026-03-05"],
    ["date", "二〇二六年三月五日", "2026-03-05"],
    ["date", "3月5日至9日", "--03-05 --03-09"],
    ["weekday", "周一至周五、星期日", "1 5 7"],
    ["time", "上午9点至11点30分", "09:00 11:30"],
    ["time", "下午两点半", "14:30"],
    ["time", "中午12点，晚上8:00，凌晨1点", "12:00 20:00 01:00"],
    ["phone", "电话：010-5550-0142", "01055500142"],
    ["amount", "费用50元，$15，1.5万元，17.50美元起", "CNY:50 $:15 CNY:15000 USD:17.5"],
    ["percent", "百分之二十，15％", "20 15"],
    ["number", "二十五人，三十多家", "25 30"],
    ["number", "一起参加统一活动", ""],
    ["url", "请访问www.example.org/zh。", "example.org/zh"],
    ["email", "发邮件至 info@example.org。", "info@example.org"],
  ],
  ar: [
    ["date", "٥ مارس ٢٠٢٦", "2026-03-05"],
    ["date", "من 5 إلى 9 آذار 2026", "2026-03-05 2026-03-09"],
    ["date", "5 كانون الثاني 2026", "2026-01-05"],
    ["weekday", "من الاثنين إلى الجمعة", "1 5"],
    ["time", "الساعة ٩:٠٠ صباحًا", "09:00"],
    ["time", "الساعة الثامنة والنصف مساءً", "20:30"],
    ["time", "من الساعة 9 إلى 11:30 صباحًا", "09:00 11:30"],
    ["time", "منتصف الليل", "00:00"],
    ["phone", "هاتف: ٠٢٠ ٧٩٤٦ ٠١٢٣", "02079460123"],
    ["amount", "٥٠ دولارًا و20 يورو", "DOLLAR:50 EUR:20"],
    ["percent", "٢٠٪ و 15 بالمئة", "20 15"],
    ["number", "خمسة وعشرين شخصًا", "25"],
    ["number", "٤٥ دقيقة", "45"],
    ["url", "www.example.org/ar", "example.org/ar"],
    ["email", "info@example.org", "info@example.org"],
  ],
  vi: [
    ["date", "thứ Năm, ngày 5 tháng 3 năm 2026", "2026-03-05"],
    ["date", "từ 5-9/3/2026", "2026-03-05 2026-03-09"],
    ["date", "mùng 5 tháng Tư", "--04-05"],
    ["weekday", "từ thứ Hai đến thứ Sáu, Chủ nhật, T7", "1 5 7"],
    ["weekday", "liều thứ hai", ""],
    ["time", "8 giờ 30 sáng, 14h00, 2 giờ chiều", "08:30 14:00 14:00"],
    ["time", "8 giờ rưỡi tối, 9 giờ kém 15 tối", "20:30 20:45"],
    ["time", "từ 8 giờ 30 đến 11 giờ sáng", "08:30 11:00"],
    ["time", "12 giờ trưa, nửa đêm", "12:00 00:00"],
    ["time", "trong vòng 24 giờ, một giờ", ""],
    ["phone", "gọi 024 7946 0123", "02479460123"],
    ["amount", "50.000 đồng, 1,5 triệu đồng, 200 nghìn đồng, 45 bảng Anh", "VND:50000 VND:1500000 VND:200000 GBP:45"],
    ["percent", "giảm 20%, năm phần trăm", "20 5"],
    ["number", "hai mươi lăm người, hai mươi mốt em, mười năm", "25 21 10"],
    ["url", "www.example.org/vi", "example.org/vi"],
    ["email", "info@example.org", "info@example.org"],
  ],
  hi: [
    ["date", "गुरुवार, 5 मार्च 2026", "2026-03-05"],
    ["date", "५ से ९ मार्च २०२६", "2026-03-05 2026-03-09"],
    ["weekday", "सोमवार से शुक्रवार", "1 5"],
    ["time", "सुबह 9 से 11:30 बजे", "09:00 11:30"],
    ["time", "शाम साढ़े पाँच बजे", "17:30"],
    ["time", "दोपहर 2 बजे, रात 8 बजे, आधी रात", "14:00 20:00 00:00"],
    ["phone", "फ़ोन: 1800 555 0142", "18005550142"],
    ["amount", "₹5,00,000 और 50 रुपये", "INR:500000 INR:50"],
    ["percent", "20 प्रतिशत, १५%", "20 15"],
    ["number", "पच्चीस लोग, इकहत्तर कुर्सियाँ", "25 71"],
    ["url", "www.example.org/hi", "example.org/hi"],
    ["email", "info@example.org", "info@example.org"],
  ],
};

for (const [lang, cases] of Object.entries(CASES)) {
  test(`reads facts in ${getLanguage(lang)!.english}`, () => {
    for (const [type, text, expected] of cases) assert.equal(read(lang, text, type), expected, `${type}: ${text}`);
  });
}

test("signs", () => {
  const cases: [string, FactType, string, string][] = [
    ["en", "percent", "Change: -5%, up +5%, (−2.5%), 10 -15%", "-5 5 -2.5 10 15"],
    ["en", "number", "minus 5 degrees, 5 degrees below zero, −8 °C, from -5 to 3 °C", "-5 -5 -8 -5 3"],
    ["en", "number", "~20 people, 5-10 cups, 9 - 11 chairs, Room B-12", "20 5 10 9 11 12"],
    ["en", "amount", "refund -$5, $-5, −20 €, $5-10", "$:-5 $:-5 EUR:-20 $:5 $:10"],
    ["en", "number", "Bring:\n-2 photos\n-1 form\n-5 °C outside", "2 1 -5"],
    ["es", "number", "menos 5 grados, 5 grados bajo cero, más o menos 5 personas", "-5 -5 5"],
    ["fr", "number", "moins 5 degrés, au moins 5 personnes, 5 degrés sous zéro", "-5 5 -5"],
    ["zh", "number", "零下5度，气温-5℃，3号楼-5单元", "-5 -5 3 5"],
    ["ar", "number", "5 تحت الصفر، -٥ درجات", "-5 -5"],
    ["vi", "number", "âm 5 độ, -5 độ", "-5 -5"],
    ["hi", "number", "माइनस 5 डिग्री, -५ डिग्री", "-5 -5"],
  ];
  for (const [lang, type, text, expected] of cases) assert.equal(read(lang, text, type), expected, text);
});

test("numbers keep every digit", () => {
  assert.equal(read("en", "Code 1234567890123456 and 12345678901234567890123", "number"), "1234567890123456 12345678901234567890123");
  assert.equal(read("en", "0.5 million, 1.25 million, 12.50, 007", "number"), "500000 1250000 12.5 7");
});

test("a comma before three digits is open in Spanish, except for dollars and pesos", () => {
  assert.equal(read("es", "1,000 euros, 1.000 euros, 1,000.50 euros", "amount"), "EUR:1000|EUR:1 EUR:1000 EUR:1000.5");
  assert.equal(read("es", "$1,000, 1,000 pesos", "amount"), "$:1000 PESO:1000");
});

test("Arabic: at noon, but not after noon", () => {
  assert.equal(read("ar", "يغلق المكتب عند الظهر.", "time"), "12:00");
  assert.equal(read("ar", "الساعة 3 بعد الظهر", "time"), "15:00");
  assert.equal(read("ar", "يغلق المكتب بعد الظهر.", "time"), "");
});

test("only the scheme and host of a link lose their case", () => {
  assert.equal(read("en", "HTTPS://Rilo.Example?key=Ab and Rilo.example/Path?Q=X", "url"), "rilo.example?key=Ab rilo.example/Path?Q=X");
});

test("every currency sign and code, before and after the number", () => {
  const signs: Record<string, string> = {
    US$: "USD", USD: "USD", CA$: "CAD", CAD: "CAD", A$: "AUD", AUD: "AUD", MX$: "MXN", MXN: "MXN", $: "$", "£": "GBP", GBP: "GBP", "€": "EUR", EUR: "EUR",
    "₹": "INR", INR: "INR", "₫": "VND", VND: "VND", "VNĐ": "VND", CNY: "CNY", RMB: "CNY", "¥": "¥", "￥": "¥", AED: "AED", SAR: "SAR", EGP: "EGP", MAD: "MAD", CHF: "CHF", JPY: "JPY",
  };
  // Every pattern in the shared list has at least one entry above.
  for (const p of SYMBOLS.flatMap(([source]) => source.split("|"))) assert.ok(Object.keys(signs).some((s) => new RegExp(`^(?:${p})$`).test(fold(s))), p);
  for (const lang of ["en", "es", "fr", "zh", "ar", "vi", "hi"]) for (const [sign, code] of Object.entries(signs)) {
    for (const text of [`${sign} 500`, `${sign}500`, `500 ${sign}`, `500${sign}`]) assert.equal(read(lang, `: ${text}`, "amount"), `${code}:500`, `${lang} ${text}`);
  }
  assert.equal(read("zh", "费用人民币500元", "amount"), "CNY:500");
});

test("a phone number does not take in what follows it", () => {
  assert.equal(read("fr", "SMS au 07700 900 318. Un rendez-vous manqué coûte 15 £.", "phone"), "07700900318");
  assert.equal(read("en", "Text 07700 900 318. 5 places left.", "phone"), "07700900318");
});

test("short weekdays in small letters, and mar.", () => {
  assert.equal(read("es", "el mar. 14 de sept. y el jue. 16 de sept.", "weekday"), "2 4");
  assert.equal(read("fr", "mar. 14 sept., Mar-Ven 9h-18h", "weekday"), "2 2 5");
  assert.equal(read("es", "a 14 km del mar, 3 mar 2027, mar 14", "weekday"), "");
});

test("French: sept. after a day is September", () => {
  assert.equal(read("fr", "le 14 sept. 2027 et le 5 sept.", "date"), "2027-09-14 --09-05");
  assert.equal(read("fr", "sept personnes", "number"), "7");
});

test("every language has cases for every fact type", () => {
  for (const [lang, cases] of Object.entries(CASES)) assert.equal(new Set(cases.map((c) => c[0])).size, 9, lang);
});

test("number words 0 to 100 are complete", () => {
  // Zero in Vietnamese is also "not", so it is only read in "không giờ" (midnight).
  for (const l of ["en", "es", "fr", "ar", "vi", "hi"]) {
    const values = new Set([...getLanguage(l)!.words.values()].map((w) => w.value));
    for (let n = l === "vi" ? 1 : 0; n <= 100; n++) assert.ok(values.has(n), `${l} ${n}`);
  }
});

test("offsets point at the original text, also with combining marks", () => {
  const text = "Thứ Ba, ngày 5 tháng 3 lúc 8 giờ sáng".normalize("NFD");
  const facts = extractFacts(text, getLanguage("vi")!);
  assert.deepEqual(facts.map((f) => f.readings[0].value), ["2", "--03-05", "08:00"]);
  for (const f of facts) assert.equal(text.slice(f.start, f.end), f.text);
});
