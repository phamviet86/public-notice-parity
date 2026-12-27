import { alt, B0, B1, days, dictionary, names, SYMBOLS, W, YEAR, type LanguagePack } from "./pack.ts";

const ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");

function* words(): Generator<[string, number]> {
  const below: [string, number][] = [];
  ONES.forEach((w, i) => below.push([w, i]));
  TENS.forEach((t, i) => {
    below.push([t, (i + 2) * 10]);
    for (let u = 1; u < 10; u++) below.push([`${t} ${ONES[u]}`, (i + 2) * 10 + u]);
  });
  yield* below;
  for (let h = 1; h < 10; h++) {
    for (const w of h === 1 ? ["one", "a"] : [ONES[h]]) {
      yield [`${w} hundred`, h * 100];
      for (const [b, v] of below) if (v) {
        yield [`${w} hundred ${b}`, h * 100 + v];
        yield [`${w} hundred and ${b}`, h * 100 + v];
      }
    }
  }
}

const ORDINALS = "first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth".split(" ");

const months = names("january;february;march;april;may;june;july;august;september;october;november;december");
const monthsShort = names("jan;feb;mar;apr;may;jun;jul;aug;sept?;oct;nov;dec");
const MON = `(?<mon>${alt([...months, ...monthsShort])})\\.?`;
const SEP = "\\s*(?:,\\s*and|,|and|or|to|-|&|until|through)\\s*(?:the\\s+)?";
const ORD = "(?:\\s?(?:st|nd|rd|th))?";
const CLOCK = "(?!\\s*(?:a\\.?m|p\\.?m|:\\s?\\d|%|o'clock))(?!\\.\\d)";
const MDAY = `(?:0?[1-9]|[12]\\d|3[01])(?!\\d)${W}${ORD}${CLOCK}`;

export const en: LanguagePack = {
  code: "en", english: "English", native: "English", dir: "ltr", foldAccents: false,
  detect: /(?<!\p{L})(the|and|of|to|will|is|are|for|from|please|at|on|or|be|you|your|with|by|call|free)(?!\p{L})/gu,
  words: dictionary(words(), [
    ["one", 1], ["once", 1], ["twice", 2], ["both", 2], ["a dozen", 12], ["dozen", 12], ["half an hour", 30],
    ["half hour", 30], ["a quarter of an hour", 15],
    ...ORDINALS.map((w, i): [string, number] => [w, i + 1]),
  ]),
  decimal: ".", spaceGroups: false,
  scales: { hundred: 100, thousand: 1e3, million: 1e6, billion: 1e9, lakhs: 1e5, lakh: 1e5, crore: 1e7, k: 1e3 },
  dateOrder: "mdy?", months, monthsShort,
  monthCue: { names: ["march", "may"], before: /(?:^|\s)(?:in|by|until|during|since|from|to|of|early|late|mid|and|or|through|every|each|for|next|last|this)\s$/ },
  dates: [
    `${B0}${days(SEP, ORD)}\\s*-?(?:of\\s+)?\\s*${MON}(?:,?\\s*-?(?<y>${YEAR}))?${B1}`,
    `${B0}${MON}\\s+(?:the\\s+)?(?<days>${MDAY}(?:\\s*(?:and|or|to|-|&|until|through)\\s*(?:the\\s+)?${MDAY})*)(?:,?\\s*(?<y>${YEAR}))?${B1}`,
  ],
  monthOnly: [`${B0}(?<mon>${alt(months)})(?:,?\\s*(?:of\\s+)?(?<y>${YEAR}))?${B1}`],
  weekdays: names("mondays?;tuesdays?;wednesdays?;thursdays?;fridays?;saturdays?;sundays?"),
  weekdayShort: names("mon;tues?;wed;thu(?:rs?)?;fri;sat;sun"),
  time: {
    before: [],
    after: [
      ["a\\.?\\s?m\\.?|in the morning", "am"], ["p\\.?\\s?m\\.?|in the afternoon", "pm"],
      ["in the evening", "evening"], ["at night", "night"], ["noon|midday", "noon"], ["midnight", "night"],
    ],
    hour: "o'clock",
    fractionsBefore: [["half past", 30], ["(?:a )?quarter past", 15], ["(?:a )?quarter to", -15]],
    fixed: [["(?:12\\s+)?noon|midday", "12:00"], ["(?:12\\s+)?midnight", "00:00"]],
    clock24: false,
  },
  join: "to|until|till|and|through|or",
  hourBefore: "at|by|before|until|till|til|after|from|since|around|about|past|opens?|closes?|starts?|begins?|ends?|leaves?|departs?|arrives?",
  minusBefore: "minus|negative", minusAfter: "below 0[\\uE001\\uE002]?|below freezing",
  discount: "\\boff\\b|discount|reduc|cheaper|\\bless\\b|\\bsale\\b|save",
  percentAfter: "%|percent|per\\s?cent",
  currencies: [...SYMBOLS, ["dollars?", "DOLLAR"], ["euros?", "EUR"], ["pounds?(?: sterling)?", "GBP"], ["rupees?|rs\\.?", "INR"],
    ["dong", "VND"], ["yuan", "CNY"], ["pesos?", "PESO"], ["dirhams?", "DIRHAM"], ["dinars?", "DINAR"], ["riyals?", "RIYAL"]],
  phoneCue: "phone|tel|telephone|call|text|ring|hotline|helpline|fax|whatsapp|mobile|number",
};
