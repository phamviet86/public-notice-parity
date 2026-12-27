import { DAY, dictionary, SYMBOLS, W, YEAR, type LanguagePack } from "./pack.ts";

const MN = `(?<mn>0?[1-9]|1[0-2])(?!\\d)${W}\\s*月`;

export const zh: LanguagePack = {
  code: "zh", english: "Chinese", native: "中文", dir: "ltr", foldAccents: false, unspaced: true,
  detect: /[\u4e00-\u9fff]/gu,
  words: dictionary([]),
  decimal: ".", spaceGroups: false,
  scales: { "百": 100, "千": 1e3, "万|萬": 1e4, "百万": 1e6, "亿": 1e8 },
  dateOrder: "ymd", months: Array.from({ length: 12 }, (_, i) => `0?${i + 1}(?!\\d)`),
  dates: [`(?:(?<y>${YEAR})${W}\\s*年\\s*)?${MN}\\s*(?<days>${DAY}\\s*(?:日|号|號)?(?:\\s*(?:至|到|、|和|及|或|-)\\s*${DAY}\\s*(?:日|号|號))*)(?<=日|号|號)`],
  monthOnly: [`(?:(?<y>${YEAR})${W}\\s*年\\s*)?${MN}(?!\\s*\\d)`],
  weekdays: ["一", "二", "三", "四", "五", "六", "日|天"].map((n) => `(?:星期|周|週|礼拜|禮拜)(?:${n})(?![年月])`),
  time: {
    before: [["上午|早上|清晨|早晨", "am"], ["下午", "pm"], ["中午", "noon"], ["晚上|傍晚|晚间|晚", "evening"], ["深夜|夜里", "night"], ["凌晨", "dawn"]],
    after: [["am", "am"], ["pm", "pm"]],
    hour: "点钟|點鐘|点|點|时(?!间)|時(?!間)", minute: "分钟?",
    fractions: [["半", 30], ["一刻", 15], [`1${W}刻`, 15], [`3${W}刻`, 45]],
    fixed: [["正午", "12:00"], ["午夜", "00:00"], ["中午", "12:00", true]],
    clock24: false,
  },
  join: "至|到|、|和|或|及",
  hourBefore: "于|在|到|至|早于|晚于|最迟",
  hourAfter: "前|后|之前|之后|以前|以后",
  minusBefore: "零下|0[\\uE001\\uE002]?下|负",
  discount: "优惠|折|减|降价|便宜|特价",
  percentAfter: "%",
  percentBefore: "百分之",
  currencies: [...SYMBOLS, ["美元|美金", "USD"], ["欧元|歐元", "EUR"], ["英镑|英鎊", "GBP"], ["卢比", "INR"], ["越南盾", "VND"], ["人民币", "CNY"], ["元|块钱|块", "CNY"], ["比索", "PESO"]],
  phoneCue: "电话|電話|拨打|致电|热线|手机|联系|传真|号码",
};

const DIGIT: Record<string, number> = { "〇": 0, "零": 0, "一": 1, "二": 2, "两": 2, "兩": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9 };
const UNIT: Record<string, number> = { "十": 10, "百": 100, "千": 1000 };
/** Words that a Chinese numeral must stand before to count as a number. */
const COUNTED = /^\s*[多余几來来]?\s*(?:点|點|时|時|分|月|日|号|號|年|元|块|人|个|個|位|名|岁|歲|天|周|週|小时|小時|次|层|層|楼|樓|室|份|张|張|条|件|页|頁|项|項|组|班|台|本|米|公里|公斤|万|萬|亿|种|家|户|封|支|针|剂|片|粒|瓶|星期|美元|欧元|人民币|至|到)/;

/** Value of a numeral written in Chinese characters, or null. */
export function chineseNumeral(t: string): number | null {
  const chars = [...t];
  if (!chars.some((c) => UNIT[c])) {
    if (chars.length === 1) return DIGIT[t] ?? null;
    return chars.length === 4 ? Number(chars.map((c) => DIGIT[c]).join("")) : null;
  }
  let total = 0;
  let digit = 0;
  for (const c of chars) {
    if (UNIT[c]) { total += (digit || 1) * UNIT[c]; digit = 0; } else digit = DIGIT[c];
  }
  return total + digit;
}

export function findChineseNumerals(s: string): { from: number; to: number; value: number; weak: boolean }[] {
  const out = [];
  for (const m of s.matchAll(/[〇零一二两兩三四五六七八九十百千]+/g)) {
    const before = s.slice(Math.max(0, m.index - 3), m.index);
    const after = s.slice(m.index + m[0].length);
    const pct = /百分之$/.test(before);
    if (/(?:星期|周|週|礼拜|禮拜)$/.test(before) || (/^百/.test(m[0]) && /^分之/.test(after))) continue;
    if (/^[百千]/.test(m[0]) || /\d$/.test(before)) continue;
    const ordinal = /第$/.test(before);
    if (!pct && !ordinal && !COUNTED.test(after)) continue;
    const value = chineseNumeral(m[0]);
    if (value === null) continue;
    const clock = /^\s*(?:点|點|时|時|分|月|日|号|號|年)/.test(after);
    out.push({ from: m.index, to: m.index + m[0].length, value, weak: !clock && !pct && (value === 1 || ordinal) });
  }
  return out;
}
