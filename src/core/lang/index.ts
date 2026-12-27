import { ar } from "./ar.ts";
import { en } from "./en.ts";
import { es } from "./es.ts";
import { fr } from "./fr.ts";
import { hi } from "./hi.ts";
import type { LanguagePack } from "./pack.ts";
import { vi } from "./vi.ts";
import { zh } from "./zh.ts";

export const LANGUAGES: LanguagePack[] = [en, es, fr, zh, ar, vi, hi];

export function getLanguage(code: string): LanguagePack | undefined {
  const base = code.toLowerCase().split(/[-_]/)[0];
  return LANGUAGES.find((l) => l.code === base);
}

/** Picks the language with the most telling words and letters. */
export function detectLanguage(text: string): { code: string; certain: boolean } {
  const s = text.normalize("NFC").toLowerCase().replace(/\S+@\S+|https?:\S+|www\.\S+/g, " ");
  const letters = (s.match(/\p{L}/gu) ?? []).length;
  const scores = LANGUAGES.map((l) => ({ code: l.code, n: [...s.matchAll(l.detect)].length }));
  // Scripts of their own are settled by the share of letters.
  for (const code of ["zh", "ar", "hi"]) {
    const n = scores.find((x) => x.code === code)!.n;
    if (letters && n / letters > 0.3) {
      const foreign = code === "ar" && /[پچژگٹڈےکی]/.test(s);
      const kana = code === "zh" && /[\u3040-\u30ff]/.test(s);
      return { code, certain: !foreign && !kana };
    }
  }
  const [a, b] = scores.filter((x) => !["zh", "ar", "hi"].includes(x.code)).sort((x, y) => y.n - x.n);
  if (!a.n) return { code: "en", certain: false };
  return { code: a.code, certain: a.n >= 3 && a.n >= b.n * 1.5 };
}

export type { LanguagePack };
