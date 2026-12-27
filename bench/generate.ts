/**
 * Builds notices from structured facts. The wording and formats here are written apart from the
 * reader in src/core: month and weekday names come from Intl, number words from the table below.
 */
export type Lang = "en" | "es" | "fr" | "zh" | "ar" | "vi" | "hi";
export const LANGS: Lang[] = ["en", "es", "fr", "zh", "ar", "vi", "hi"];

export interface Facts {
  date: string;
  weekday: number;
  deadline: string;
  open: number;
  close: number;
  phone: string;
  amount: { currency: "USD" | "EUR" | "GBP"; value: number };
  percent: number;
  number: number;
  url: string;
  email: string;
}
export type FactKey = "date" | "weekday" | "time" | "phone" | "amount" | "percent" | "number" | "url" | "email";
export const KEYS: FactKey[] = ["date", "weekday", "time", "phone", "amount", "percent", "number", "url", "email"];

/** Small repeatable random number generator (mulberry32). */
export function random(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1));
  const pick = <T>(xs: readonly T[]): T => xs[int(0, xs.length - 1)];
  return { next, int, pick };
}
export type Rng = ReturnType<typeof random>;

const NUMBERS = [2, 3, 4, 6, 7, 8, 9, 11, 12, 15, 16, 20, 21, 24, 25, 30, 35, 45, 60, 71, 80, 97];
const WORDS: Record<Lang, string[]> = {
  en: "two,three,four,six,seven,eight,nine,eleven,twelve,fifteen,sixteen,twenty,twenty-one,twenty-four,twenty-five,thirty,thirty-five,forty-five,sixty,seventy-one,eighty,ninety-seven".split(","),
  es: "dos,tres,cuatro,seis,siete,ocho,nueve,once,doce,quince,dieciséis,veinte,veintiuna,veinticuatro,veinticinco,treinta,treinta y cinco,cuarenta y cinco,sesenta,setenta y una,ochenta,noventa y siete".split(","),
  fr: "deux,trois,quatre,six,sept,huit,neuf,onze,douze,quinze,seize,vingt,vingt et une,vingt-quatre,vingt-cinq,trente,trente-cinq,quarante-cinq,soixante,soixante et onze,quatre-vingts,quatre-vingt-dix-sept".split(","),
  zh: "两,三,四,六,七,八,九,十一,十二,十五,十六,二十,二十一,二十四,二十五,三十,三十五,四十五,六十,七十一,八十,九十七".split(","),
  ar: "شخصين,ثلاثة,أربعة,ستة,سبعة,ثمانية,تسعة,أحد عشر,اثني عشر,خمسة عشر,ستة عشر,عشرين,واحد وعشرين,أربعة وعشرين,خمسة وعشرين,ثلاثين,خمسة وثلاثين,خمسة وأربعين,ستين,واحد وسبعين,ثمانين,سبعة وتسعين".split(","),
  vi: "hai,ba,bốn,sáu,bảy,tám,chín,mười một,mười hai,mười lăm,mười sáu,hai mươi,hai mươi mốt,hai mươi tư,hai mươi lăm,ba mươi,ba mươi lăm,bốn mươi lăm,sáu mươi,bảy mươi mốt,tám mươi,chín mươi bảy".split(","),
  hi: "दो,तीन,चार,छह,सात,आठ,नौ,ग्यारह,बारह,पंद्रह,सोलह,बीस,इक्कीस,चौबीस,पच्चीस,तीस,पैंतीस,पैंतालीस,साठ,इकहत्तर,अस्सी,सत्तानवे".split(","),
};

const LOCALE: Record<Lang, string> = { en: "en-US", es: "es-ES", fr: "fr-FR", zh: "zh-CN", ar: "ar-EG-u-nu-latn", vi: "vi-VN", hi: "hi-IN-u-nu-latn" };
const day = (iso: string) => new Date(`${iso}T12:00:00Z`);
const intl = (l: Lang, iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(LOCALE[l], { timeZone: "UTC", ...o }).format(day(iso));
const isoDay = (iso: string) => day(iso).getUTCDay() || 7;
const native = (s: string, zero: number) => s.replace(/\d/g, (d) => String.fromCharCode(zero + +d));

export function makeFacts(r: Rng): Facts {
  const date = new Date(Date.UTC(2027, r.int(0, 11), r.int(1, 28))).toISOString().slice(0, 10);
  const back = r.int(5, 24);
  const deadline = new Date(+day(date) - back * 864e5).toISOString().slice(0, 10);
  const open = r.int(16, 26) * 30;
  const close = open + r.int(3, 14) * 30;
  const org = r.pick(["northgate", "elmpark", "riverside", "southmoor", "lakeview"]);
  return {
    date, weekday: isoDay(date), deadline, open, close,
    phone: r.pick([`202-555-01${r.int(10, 99)}`, `020 7946 0${r.int(100, 999)}`, `01632 960 ${r.int(100, 999)}`]),
    amount: { currency: r.pick(["USD", "EUR", "GBP"] as const), value: r.pick([5, 7.5, 12.5, 18, 40, 75, 120, 350, 1200, 2500, 12000]) },
    percent: r.pick([5, 10, 15, 20, 25, 30, 50]),
    number: r.pick(NUMBERS),
    url: `www.${org}.example/${r.pick(["form", "help", "events"])}/${r.int(100, 999)}`,
    email: `${r.pick(["info", "office", "help"])}@${org}.example`,
  };
}

/** Returns the facts with one of them changed in a way a translator or model could get wrong. */
export function plant(f: Facts, key: FactKey, r: Rng): Facts {
  const g: Facts = structuredClone(f);
  const swap = (s: string) => {
    const at = s.length - 1 - r.int(0, 2);
    return s.slice(0, at) + String((+s[at] + r.int(1, 8)) % 10) + s.slice(at + 1);
  };
  if (key === "date") {
    // Another day, never the date itself or the deadline.
    do g.date = f.date.slice(0, 8) + String(r.int(1, 28)).padStart(2, "0"); while (g.date === f.date || g.date === f.deadline);
  } else if (key === "weekday") g.weekday = ((f.weekday - 1 + r.int(1, 6)) % 7) + 1;
  else if (key === "time") { if (r.next() < 0.5) g.open -= r.pick([30, 60]); else g.close += r.pick([30, 60, 120]); }
  else if (key === "phone") g.phone = swap(f.phone);
  else if (key === "amount") g.amount.value = r.next() < 0.5 ? f.amount.value * 10 : f.amount.value + r.pick([1, 5, 10]);
  else if (key === "percent") g.percent = r.pick([5, 10, 15, 20, 25, 30, 50].filter((x) => x !== f.percent));
  else if (key === "number") g.number = r.pick(NUMBERS.filter((x) => x !== f.number));
  else if (key === "url") g.url = f.url.slice(0, -3) + r.pick([100, 200, 300, 400, 555].filter((x) => String(x) !== f.url.slice(-3)));
  else g.email = "contact" + f.email.slice(f.email.indexOf("@"));
  return g;
}

function dateText(l: Lang, f: Facts, r: Rng): string {
  const y = f.date.slice(0, 4), m = +f.date.slice(5, 7), d = +f.date.slice(8);
  // The weekday is written from its own fact, so an error can be planted in it alone.
  const ref = `2027-03-${String(f.weekday).padStart(2, "0")}`;
  const wd = intl(l, ref, { weekday: "long" });
  const month = intl(l, f.date, { month: "long" });
  const num = `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
  switch (l) {
    case "en": return r.pick([`${wd}, ${m}/${d}/${y}`, `${wd}, ${month} ${d}, ${y}`, `${wd} ${d} ${month} ${y}`, `${wd}, ${intl(l, f.date, { month: "short" })} ${d}, ${y}`]);
    case "es": return r.pick([`${wd} ${d} de ${month} de ${y}`, `${wd}, ${num}`]);
    case "fr": return r.pick([`${wd} ${d === 1 ? "1er" : d} ${month} ${y}`, `${wd} ${num}`]);
    case "zh": return r.pick([`${y}年${m}月${d}日（${wd}）`, `${y}年${m}月${d}日，${wd}`]);
    case "ar": return r.pick([`${wd} ${d} ${month} ${y}`, native(`${wd} ${d} ${month} ${y}`, 0x660)]);
    case "vi": return r.pick([`${wd}, ngày ${d} tháng ${m} năm ${y}`, `${wd}, ${num}`]);
    case "hi": return r.pick([`${wd}, ${d} ${month} ${y}`, native(`${wd}, ${d} ${month} ${y}`, 0x966)]);
  }
}

function shortDate(l: Lang, iso: string): string {
  const d = +iso.slice(8), m = +iso.slice(5, 7);
  const month = intl(l, iso, { month: "long" });
  if (l === "zh") return `${m}月${d}日`;
  if (l === "vi") return `ngày ${d} tháng ${m}`;
  if (l === "es") return `${d} de ${month}`;
  if (l === "en") return `${month} ${d}`;
  return `${d === 1 && l === "fr" ? "1er" : d} ${month}`;
}

function timeText(l: Lang, t: number, r: Rng): string {
  const h = Math.floor(t / 60), min = t % 60;
  const h12 = h % 12 || 12;
  const mm = String(min).padStart(2, "0");
  const part = h < 12 ? 0 : h < 13 ? 1 : h < 18 ? 2 : 3;
  switch (l) {
    case "en": return r.pick([`${h12}:${mm} ${h < 12 ? "a.m." : "p.m."}`, `${min ? `${h12}:${mm}` : h12} ${h < 12 ? "am" : "pm"}`]);
    case "es": return r.pick([`${h}:${mm} h`, `${h12}:${mm} ${h < 12 ? "a. m." : "p. m."}`]);
    case "fr": return r.pick([`${h} h${min ? ` ${mm}` : ""}`, `${h}h${mm}`]);
    case "zh": return `${["上午", "中午", "下午", "晚上"][part]}${h12}点${min ? r.pick(["半", "30分"]) : ""}`;
    case "ar": return `${h12}:${mm} ${h < 12 ? "صباحًا" : h === 12 ? "ظهرًا" : "مساءً"}`;
    case "vi": return r.pick([`${h12} giờ${min ? r.pick([" rưỡi", " 30"]) : ""} ${["sáng", "trưa", "chiều", "tối"][part]}`, `${h}h${mm}`]);
    case "hi": return `${["सुबह", "दोपहर", h < 16 ? "दोपहर" : "शाम", h < 20 ? "शाम" : "रात"][part]} ${h12}${min ? ":30" : ""} बजे`;
  }
}

/** A range such as "9 to 11:30 a.m.", where only one end says morning or evening. */
function sharedRange(l: Lang, a: number, b: number): string | null {
  const [ha, hb] = [Math.floor(a / 60), Math.floor(b / 60)];
  if ((ha < 12) !== (hb < 12) || ha === 12) return null;
  const c = (t: number) => `${Math.floor(t / 60) % 12 || 12}${t % 60 ? `:${t % 60}` : ""}`;
  const am = ha < 12;
  switch (l) {
    case "en": return `${c(a)} to ${c(b)} ${am ? "a.m." : "p.m."}`;
    case "es": return am || hb < 20 ? `${c(a)} a ${c(b)} de la ${am ? "mañana" : "tarde"}` : null;
    case "vi": return am ? `${c(a).replace(":", " giờ ")}${a % 60 ? "" : " giờ"} đến ${c(b).replace(":", " giờ ")}${b % 60 ? "" : " giờ"} sáng` : null;
    case "zh": return `${am ? "上午" : "下午"}${c(a)}${a % 60 ? "" : "点"}至${c(b)}${b % 60 ? "" : "点"}`;
    case "ar": return `الساعة ${c(a)} إلى ${c(b)} ${am ? "صباحًا" : "مساءً"}`;
    case "hi": return am ? `सुबह ${c(a)} से ${c(b)} बजे` : null;
    default: return null;
  }
}

function amountText(l: Lang, a: Facts["amount"], r: Rng): string {
  const cents = a.value % 1 !== 0;
  const point = l === "es" || l === "fr" || l === "vi" ? "," : ".";
  const group = l === "es" || l === "vi" ? "." : l === "fr" ? "\u202f" : ",";
  const [i, c] = a.value.toFixed(cents ? 2 : 0).split(".");
  const n = i.replace(/\B(?=(\d{3})+$)/g, group) + (c ? point + c : "");
  const sign = { USD: "$", EUR: "€", GBP: "£" }[a.currency];
  const word: Record<Lang, [string, string, string]> = {
    en: ["dollars", "euros", "pounds"], es: ["dólares", "euros", "libras"], fr: ["dollars", "euros", "livres sterling"],
    zh: ["美元", "欧元", "英镑"], ar: ["دولار", "يورو", "جنيه إسترليني"], vi: ["đô la", "euro", "bảng Anh"], hi: ["डॉलर", "यूरो", "पाउंड"],
  };
  const w = word[l][["USD", "EUR", "GBP"].indexOf(a.currency)];
  const signed = l === "es" || l === "fr" || l === "vi" ? `${n} ${sign}` : `${sign}${n}`;
  return r.pick([signed, l === "zh" ? `${n}${w}` : `${n} ${w}`]);
}

function numberText(l: Lang, n: number, r: Rng): string {
  const w = WORDS[l][NUMBERS.indexOf(n)];
  const noun: Record<Lang, string> = { en: "people", es: "personas", fr: "personnes", zh: "人", ar: "شخصًا", vi: "người", hi: "लोग" };
  const digits = l === "ar" ? r.pick([String(n), native(String(n), 0x660)]) : l === "hi" ? r.pick([String(n), native(String(n), 0x966)]) : String(n);
  const v = r.pick([w, digits]);
  if (l === "ar" && v === "شخصين") return v;
  return l === "zh" ? v + noun.zh : `${v} ${noun[l]}`;
}

/** Writes the notice in one language. */
export function write(l: Lang, f: Facts, r: Rng): string {
  const d = dateText(l, f, r), a = timeText(l, f.open, r), b = timeText(l, f.close, r);
  const shared = r.next() < 0.35 ? sharedRange(l, f.open, f.close) : null;
  const span = (joined: string) => shared ?? joined;
  const dl = shortDate(l, f.deadline), m = amountText(l, f.amount, r), n = numberText(l, f.number, r), p = f.percent;
  switch (l) {
    case "en": return `The open day is on ${d}, from ${span(`${a} to ${b}`)}.\nThere is room for ${n}. The fee is ${m}; members get ${p}% off.\nSign up by ${dl} at ${f.url} or email ${f.email}. Phone: ${f.phone}.`;
    case "es": return `La jornada de puertas abiertas es el ${d}, de ${span(`${a} a ${b}`)}.\nHay plazas para ${n}. La cuota es de ${m}; los socios tienen un ${p} % de descuento.\nInscríbase antes del ${dl} en ${f.url} o escriba a ${f.email}. Teléfono: ${f.phone}.`;
    case "fr": return `La journée portes ouvertes a lieu le ${d}, de ${a} à ${b}.\nIl y a de la place pour ${n}. Le tarif est de ${m} ; les membres ont ${p} % de réduction.\nInscrivez-vous avant le ${dl} sur ${f.url} ou écrivez à ${f.email}. Téléphone : ${f.phone}.`;
    case "zh": return `开放日：${d}，${span(`${a}至${b}`)}。\n名额：${n}。费用为${m}，会员优惠${r.pick([`${p}%`, `${p}％`])}。\n请在${dl}前通过 ${f.url} 报名，或发邮件至 ${f.email}。电话：${f.phone}。`;
    case "ar": return `يقام اليوم المفتوح يوم ${d}، من ${span(`الساعة ${a} إلى ${b}`)}.\nيوجد مكان لـ${n.startsWith("ش") ? n : " " + n}. الرسوم ${m}، ويحصل الأعضاء على خصم ${r.pick([`${p}%`, native(String(p), 0x660) + "٪"])}.\nسجّلوا قبل ${dl} على ${f.url} أو راسلوا ${f.email}. هاتف: ${f.phone}.`;
    case "vi": return `Ngày hội mở cửa diễn ra vào ${d}, từ ${span(`${a} đến ${b}`)}.\nCó chỗ cho ${n}. Lệ phí là ${m}; hội viên được giảm ${p}%.\nĐăng ký trước ${dl} tại ${f.url} hoặc gửi thư đến ${f.email}. Điện thoại: ${f.phone}.`;
    case "hi": return `खुला दिवस ${d} को ${span(`${a} से ${b}`)} तक है।\n${n} के लिए जगह है। शुल्क ${m} है; सदस्यों को ${p}${r.pick(["%", " प्रतिशत"])} की छूट मिलती है।\n${dl} से पहले ${f.url} पर पंजीकरण करें या ${f.email} पर लिखें। फ़ोन: ${f.phone}।`;
  }
}
