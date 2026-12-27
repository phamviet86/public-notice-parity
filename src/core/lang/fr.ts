import { alt, B0, B1, days, dictionary, names, SYMBOLS, YEAR, type LanguagePack } from "./pack.ts";

const N = "zéro;un;deux;trois;quatre;cinq;six;sept;huit;neuf;dix;onze;douze;treize;quatorze;quinze;seize;dix-sept;dix-huit;dix-neuf".split(";");

function* words(): Generator<[string, number]> {
  const below: [string, number][] = N.map((w, i) => [w, i]);
  const tens = (name: string, base: number, upTo: number) => {
    for (let u = 1; u < upTo; u++) {
      below.push([`${name}-${N[u]}`, base + u]);
      if (u === 1 || u === 11) below.push([`${name} et ${N[u]}`, base + u]);
      if (u === 1) below.push([`${name} et une`, base + 1], [`${name}-une`, base + 1]);
    }
  };
  "vingt trente quarante cinquante".split(" ").forEach((t, i) => { below.push([t, (i + 2) * 10]); tens(t, (i + 2) * 10, 10); });
  below.push(["soixante", 60], ["quatre-vingts", 80], ["quatre-vingt", 80], ["septante", 70], ["huitante", 80], ["octante", 80], ["nonante", 90]);
  tens("soixante", 60, 20); tens("quatre-vingt", 80, 20); tens("septante", 70, 10); tens("huitante", 80, 10); tens("nonante", 90, 10);
  yield* below;
  for (let h = 1; h < 10; h++) {
    const c = h === 1 ? "cent" : `${N[h]} cent`;
    yield [c, h * 100];
    if (h > 1) yield [`${c}s`, h * 100];
    for (const [b, v] of below) if (v) yield [`${c} ${b}`, h * 100 + v];
  }
}

const ord: [string, number][] = [["premier", 1], ["première", 1], ["second", 2], ["seconde", 2], ["neuvième", 9], ["cinquième", 5]];
[2, 3, 4, 6, 7, 8, 10].forEach((n) => ord.push([N[n].replace(/e$/, "") + "ième", n]));

const months = names("janvier;février;mars;avril;mai;juin;juillet;août;septembre;octobre;novembre;décembre", true);
const monthsShort = names("janv;févr?;mars;avr;mai;juin;juil;août;sept;oct;nov;déc", true);
const MON = `(?<mon>${alt([...months, ...monthsShort])})\\.?`;
const SEP = "\\s*(?:,|et|ou|au|-|jusqu'au)\\s*(?:le\\s+)?";

export const fr: LanguagePack = {
  code: "fr", english: "French", native: "Français", dir: "ltr", foldAccents: true,
  detect: /[œç]|(?<!\p{L})(le|les|des|du|et|pour|vous|est|sont|une|dans|au|aux|avec|votre|par|sur|à|ou|être)(?!\p{L})/gu,
  words: dictionary(words(), [["un", 1], ["une", 1], ["neuf", 9], ["une demi-heure", 30], ["demi-heure", 30], ["un quart d'heure", 15], ["une douzaine", 12], ["une dizaine", 10], ...ord], true),
  // "14 sept." is a month, and "entre deux dons" is only "between donations".
  wordUse: (phrase, before) => (phrase === "sept" && /(?<!\d)(?:[12]?\d|3[01]) $/.test(before) ? "skip" : phrase === "cent" && /pour\s$/.test(before) ? "skip" : phrase === "deux" && /entre\s$/.test(before) ? "weak" : null),
  decimal: ",", spaceGroups: true,
  scales: { mille: 1e3, "millions?": 1e6, "milliards?": 1e9 },
  dateOrder: "dmy", months, monthsShort,
  dates: [`${B0}${days(SEP, "(?:er(?!\\p{L}))?")}\\s*-?${MON}(?:,?\\s*-?(?<y>${YEAR}))?${B1}`],
  monthOnly: [`${B0}(?<mon>${alt(months)})(?:,?\\s*(?<y>${YEAR}))?${B1}`],
  weekdays: names("lundis?;mardis?;mercredis?;jeudis?;vendredis?;samedis?;dimanches?"),
  weekdayShort: names("lun;mer;jeu;ven;sam;dim").toSpliced(1, 0,
    `mar(?=\\.?,?\\s+\\d{1,2}(?:er)?\\s+${alt([...months, ...monthsShort])}|\\.?\\s*(?:-|au?|et)\\s*(?:mer|jeu|ven|sam|dim)(?!\\p{L}))`),
  time: {
    before: [],
    after: [["du matin", "am"], ["de l'apres-midi", "pm"], ["du soir", "evening"], ["de la nuit", "night"], ["a\\.?m\\.?", "am"], ["p\\.?m\\.?", "pm"]],
    cue: "a|des|vers|jusqu'a",
    hour: "heures?|h(?!\\p{L})", minute: "minutes?|min(?!\\p{L})", durationHour: "heures?|h",
    durationBefore: "pendant|en|dans les|sous|toutes les|maximum|minimum|environ|duree de|moins de|plus de|au moins",
    fractions: [["et demie?", 30], ["et quart", 15], ["moins le quart", -15], ["moins (\\d{1,2})", -1]],
    fixed: [["(?<!apres[- ])midi(?: precises)?", "12:00"], ["minuit", "00:00"]],
    clock24: true,
  },
  join: "a|au|et|ou|jusqu'a",
  hourBefore: "avant|apres|jusqu'a|des|vers|a partir de|a|depuis",
  minusBefore: "(?<!(?:au|du|de|ou) )moins", minusUnit: "°|degres?",
  minusAfter: "(?:au-dessous|en dessous|au dessous) de 0[\\uE001\\uE002]?|sous 0[\\uE001\\uE002]?",
  discount: "reduction|remise|rabais|solde|de moins|economis|promo",
  percentAfter: "%|pour cent",
  currencies: [...SYMBOLS, ["dollars?", "DOLLAR"], ["euros?", "EUR"], ["livres sterling", "GBP"], ["roupies?", "INR"], ["dongs?", "VND"], ["yuans?", "CNY"], ["pesos?", "PESO"], ["dirhams?", "DIRHAM"], ["dinars?", "DINAR"]],
  phoneCue: "telephone|tel|appelez|appeler|appelant|portable|fax|numero|ligne|whatsapp|joindre|composez",
};
