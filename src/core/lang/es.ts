import { alt, B0, B1, days, dictionary, names, SYMBOLS, YEAR, type LanguagePack } from "./pack.ts";

const N = "cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve".split(" ");
const T = "treinta cuarenta cincuenta sesenta setenta ochenta noventa".split(" ");
const H = "ciento doscientos trescientos cuatrocientos quinientos seiscientos setecientos ochocientos novecientos".split(" ");

function* words(): Generator<[string, number]> {
  const below: [string, number][] = N.map((w, i) => [w, i]);
  below.push(["veintiún", 21], ["veintiuna", 21]);
  T.forEach((t, i) => {
    const v = (i + 3) * 10;
    below.push([t, v]);
    for (let u = 1; u < 10; u++) below.push([`${t} y ${N[u]}`, v + u]);
    below.push([`${t} y un`, v + 1], [`${t} y una`, v + 1]);
  });
  yield* below;
  yield ["cien", 100];
  for (const [i, h] of H.entries()) {
    for (const w of i ? [h, h.replace(/os$/, "as")] : [h]) {
      yield [w, (i + 1) * 100];
      for (const [b, v] of below) if (v) yield [`${w} ${b}`, (i + 1) * 100 + v];
    }
  }
}

const ord: [string, number][] = [["cuarta", 4], ["primer", 1], ["tercer", 3]];
"primer segund tercer - quint sext séptim octav noven décim".split(" ").forEach((r, i) => {
  if (r !== "-") ord.push([r + "o", i + 1], [r + "a", i + 1]);
});

const months = names("enero;febrero;marzo;abril;mayo;junio;julio;agosto;sep?tiembre;octubre;noviembre;diciembre");
const monthsShort = names("ene;feb;mar;abr;may;jun;jul;ago;sept?;oct;nov;dic");
const MON = `(?<mon>${alt([...months, ...monthsShort])})\\.?`;
const SEP = "\\s*(?:,|y|e|o|al?|-|hasta)\\s*(?:el\\s+)?(?:dia\\s+)?";

export const es: LanguagePack = {
  code: "es", english: "Spanish", native: "Español", dir: "ltr", foldAccents: true,
  detect: /[ñ¿¡]|(?<!\p{L})(el|los|las|del|y|para|por|con|una|que|es|se|al|en|su|desde|hasta|más)(?!\p{L})/gu,
  words: dictionary(words(), [["un", 1], ["uno", 1], ["una", 1], ["ambos", 2], ["ambas", 2], ["una docena", 12], ["media hora", 30], ["un cuarto de hora", 15], ...ord], true),
  wordUse: (phrase, before) => (phrase === "ciento" && /por\s$/.test(before) ? "skip" : null),
  decimal: ",", commaGroups: true, spaceGroups: true,
  scales: { mil: 1e3, "millon(?:es)?": 1e6 },
  dateOrder: "dmy", months, monthsShort,
  dates: [`${B0}${days(SEP, "(?:\\.?[ºªo°](?!\\p{L}))?")}\\s*(?:-|de\\s+|del\\s+)?(?:mes\\s+de\\s+)?${MON}(?:,?\\s*-?(?:de\\s+|del\\s+)?(?<y>${YEAR}))?${B1}`],
  monthOnly: [`${B0}(?<mon>${alt(months)})(?:,?\\s*(?:de\\s+|del\\s+)?(?<y>${YEAR}))?${B1}`],
  weekdays: names("lunes;martes;miércoles;jueves;viernes;sábados?;domingos?", true),
  weekdayShort: names("lun;mié;jue;vie;sáb;dom", true).toSpliced(1, 0,
    // "mar" is also "sea" and "March", so it needs a day and month after it, or another weekday in a range.
    `mar(?=\\.?,?\\s+\\d{1,2}\\s+(?:de\\s+)?${alt([...months, ...monthsShort])}|\\.?\\s*(?:-|al?|y)\\s*(?:mie|jue|vie|sab|dom)(?!\\p{L}))`),
  time: {
    before: [],
    after: [["a\\.?\\s?m\\.?|de la ma[nñ]ana", "am"], ["p\\.?\\s?m\\.?|de la tarde", "pm"], ["de la noche", "evening"],
      ["de la madrugada", "dawn"], ["del? mediodia|del dia", "noon"]],
    cue: "a las|a la|las|la",
    hour: "horas?|h(?:rs?|s)?\\.?(?!\\p{L})", minute: "min(?:utos)?", durationHour: "h|horas?",
    durationBefore: "durante|en|dentro de|cada|maximo|minimo|unas|hasta|de|menos de|mas de",
    fractions: [["y media", 30], ["y cuarto", 15], ["menos cuarto", -15]],
    fixed: [["mediodia", "12:00"], ["medianoche", "00:00"]],
    clock24: false,
  },
  join: "a|al|y|e|o|hasta|a las|a la|y las|y la|hasta las|hasta la",
  hourBefore: "(?:antes de|despues de|desde|hasta|para|hacia|sobre|entre|a partir de|a|de|y) las?|hasta|desde",
  minusBefore: "(?<!(?:o|al|lo) )menos", minusUnit: "°|grados?", minusAfter: "bajo 0[\\uE001\\uE002]?",
  discount: "descuento|rebaja|reduccion|menos|ahorr",
  percentAfter: "%|por ciento",
  currencies: [...SYMBOLS, ["dolares(?: estadounidenses)?|dolar", "DOLLAR"], ["euros?", "EUR"], ["pesos?(?: mexicanos)?", "PESO"], ["libras?(?: esterlinas)?", "GBP"], ["rupias?", "INR"], ["dongs?", "VND"], ["yuanes|yuan", "CNY"], ["dirhams?", "DIRHAM"]],
  phoneCue: "telefono|tel|llame|llamar|llamando|llama|celular|movil|whatsapp|fax|linea|numero",
};
