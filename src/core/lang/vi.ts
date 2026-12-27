import { B0, B1, days, dictionary, SYMBOLS, W, YEAR, type LanguagePack } from "./pack.ts";

const D = "không một hai ba bốn năm sáu bảy tám chín".split(" ");

function* words(): Generator<[string, number]> {
  const below: [string, number][] = [];
  for (let i = 1; i < 10; i++) below.push([D[i], i]);
  below.push(["bẩy", 7], ["mười", 10]);
  for (let u = 1; u < 10; u++) below.push([`mười ${D[u]}`, 10 + u]);
  below.push(["mười lăm", 15], ["mười nhăm", 15], ["mười bẩy", 17]);
  for (let t = 2; t < 10; t++) {
    const T = t * 10;
    below.push([`${D[t]} mươi`, T]);
    for (let u = 1; u < 10; u++) below.push([`${D[t]} mươi ${D[u]}`, T + u]);
    for (const [w, u] of [["mốt", 1], ["tư", 4], ["lăm", 5], ["nhăm", 5], ["bẩy", 7]] as const) {
      below.push([`${D[t]} mươi ${w}`, T + u]);
      if (u !== 7) below.push([`${D[t]} ${w}`, T + u]);
    }
  }
  // "mười năm" is ten years; 15 is "mười lăm".
  const clear = below.filter(([w]) => !/\S+ năm$/.test(w));
  yield* clear;
  for (let h = 1; h < 10; h++) {
    yield [`${D[h]} trăm`, h * 100];
    for (const [w, v] of clear) yield [v < 10 ? `${D[h]} trăm linh ${w}` : `${D[h]} trăm ${w}`, h * 100 + v];
  }
}

const months = Array.from({ length: 12 }, (_, i) => `0?${i + 1}(?!\\d)`);
const MN = `tháng\\s*(?<mn>0?[1-9]|1[0-2])(?!\\d)${W}`;
const SEP = "\\s*(?:,|và|đến hết|đến|tới|hoặc|-)\\s*(?:hết\\s+)?(?:ngày\\s+)?";

export const vi: LanguagePack = {
  code: "vi", english: "Vietnamese", native: "Tiếng Việt", dir: "ltr", foldAccents: false,
  detect: /[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]|(?<!\p{L})(và|của|các|là|cho|khi|xin|ngày|từ|tại|vào)(?!\p{L})/gu,
  words: dictionary([...words(), ["tư", 4]], [["một", 1], ["nửa tiếng", 30], ["nửa giờ", 30], ["cả hai", 2]]),
  wordUse(phrase, before, after) {
    if (/(?:lần|liều|mũi|đợt|tầng|người|con|trang|vòng|bước|phần|tuần|lớp|năm) thứ\s$/.test(before)) return "weak";
    if (/(?:^|\s)(?:thứ|tháng|ngày|mùng|mồng)\s$/.test(before)) return "strong";
    if (phrase === "tư") return "skip";
    if (phrase === "năm") {
      // "năm" is both 5 and "year".
      if (/^\s*(?:\d|học|nay|sau|trước|mới|ngoái|qua|tới|này|đó|thứ)/.test(after)) return "skip";
      if (/(?:\d|mỗi|hàng|hằng|cả|trong|nhiều|các|những|một|hai|ba|bốn|sáu|bảy|tám|chín|mươi|mười|lăm)\s$/.test(before)) return "skip";
      return /^\s*(?:giờ|phút|người|tuổi|ngày|em|trẻ|bản|chiếc|tấm|phần)/.test(after) ? "strong" : "weak";
    }
    if (phrase === "ba" && /^\s*(?:mẹ|má)(?!\p{L})/u.test(after)) return "skip";
    return null;
  },
  decimal: ",", spaceGroups: true,
  scales: { "trăm": 100, "nghìn": 1e3, "ngàn": 1e3, "triệu": 1e6, "tỷ": 1e9, "tỉ": 1e9, k: 1e3 },
  dateOrder: "dmy", months,
  dates: [`${B0}(?:ngày\\s+)?${days(SEP)}\\s*(?:-\\s*)?${MN}(?:\\s*(?:,|năm|/|-)*\\s*(?<y>${YEAR}))?${B1}`],
  monthOnly: [`${B0}${MN}(?:\\s*(?:,|năm|/|-)*\\s*(?<y>${YEAR}))?`],
  weekdays: ["2", "3", "4", "5", "6", "7"].map((n) => `(?<!(?:lần|liều|mũi|đợt|tầng|người|con|trang|vòng|bước|phần|tuần|lớp|năm)\\s)thứ\\s*${n}(?!\\d)${W}`).concat(["chủ\\s*nhật|chúa\\s*nhật"]),
  weekdayShort: [...["2", "3", "4", "5", "6", "7"].map((n) => `t${n}`), "cn"],
  time: {
    before: [],
    after: [["(?:buổi\\s+)?sáng|sa(?!\\p{L})", "am"], ["(?:buổi\\s+)?trưa", "noon"], ["(?:buổi\\s+)?chiều|ch(?!\\p{L})", "pm"],
      ["(?:buổi\\s+)?tối", "evening"], ["(?:ban\\s+)?đêm|khuya", "night"], ["am", "am"], ["pm", "pm"]],
    cue: "lúc|vào lúc",
    hour: "giờ|h(?!\\p{L})|g(?!\\p{L})", minute: "phút|p(?!\\p{L})",
    durationHour: "giờ|h",
    durationBefore: "trong|trong vòng|mỗi|tối đa|tối thiểu|ít nhất|nhiều nhất|khoảng|kéo dài|sau|hơn|trước",
    fractions: [["rưỡi", 30], [`kém\\s*(\\d{1,2})${W}(?:\\s*phút)?`, -1]],
    fixed: [["giữa trưa", "12:00"], ["nửa đêm", "00:00"], ["không giờ", "00:00"], ["buổi trưa", "12:00", true]],
    clock24: false,
  },
  join: "đến|tới|và|hoặc|cho đến|đến hết",
  hourBefore: "trước|sau|đến|tới|từ|lúc|khoảng|vào|muộn nhất|chậm nhất",
  minusBefore: "âm|trừ", minusAfter: "dưới (?:0[\\uE001\\uE002]?|không)",
  discount: "giảm|khuyến mãi|ưu đãi|rẻ hơn",
  percentAfter: "%|phần trăm",
  currencies: [...SYMBOLS, ["đồng|đ(?!\\p{L})", "VND"], ["đô la(?: mỹ)?|đô", "DOLLAR"], ["ơ-?rô|euro", "EUR"], ["bảng(?: anh)?", "GBP"], ["rupee", "INR"], ["nhân dân tệ|tệ", "CNY"], ["peso", "PESO"]],
  phoneCue: "điện thoại|đt|sđt|gọi|hotline|đường dây nóng|số máy|tổng đài|zalo|liên hệ",
};
