/**
 * התאמת שם של דוכן, גם עם שגיאות כתיב.
 *
 * מרינה, 12.2026: "תלמד את החיפוש את כל שגיאות הכתיב". בדוכנים האמיתיים
 * "סקוויש" כתוב לפחות בתשע דרכים (סקוושים, סקושים, שקוישים, סקויזי, Squishys),
 * אז משווים לפי איך זה נשמע, ולא רק אות מול אות. מהמדויק לפחות מדויק:
 *   1. בדיוק מה שכתבו   2. אותו צליל (ט/ת, ק/כ/ח, א/ע, אות כפולה, סופיות)
 *   3. אותה מילה (סקוויש, סליים, צעצועים: בעברית ובאנגלית)
 *   4. טעות של אות אחת, או שתיים במילה ארוכה   5. אותם עיצורים, בלי א/ה/ו/י
 * ואם לא נמצא כלום: אולי המקלדת הייתה בשפה הלא נכונה.
 *
 * הקובץ בלי שום תלות, כדי שאפשר יהיה לבדוק אותו לבד (scripts/test-name-match.mjs).
 */
const FINAL: Record<string, string> = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };
const SOUND: Record<string, string> = { ט: "ת", ק: "כ", ח: "כ", ע: "א" };
const FILLER = new Set(["של", "את", "דוכן", "הדוכן", "חנות", "החנות", "אתר", "האתר", "the", "of", "shop"]);

export const wordsOf = (s: string): string[] =>
  s.normalize("NFKD").replace(/[\u0591-\u05c7\u0300-\u036f]/g, "").toLowerCase().replace(/['"׳״`]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter(Boolean);

const sound = (w: string) => w.replace(/[ךםןףץ]/g, (c) => FINAL[c]).replace(/[טקחע]/g, (c) => SOUND[c]).replace(/(.)\1+/g, "$1");
const bones = (n: string) => n.replace(/ש/g, "ס").replace(/[אהוי]/g, "");
/** בלי ה/ל/ב/מ/ו/ש בהתחלה, ובלי ים/ות/י בסוף */
function stems(n: string): string[] {
  const out = new Set([n]);
  for (const s of [n, /^[הלבמוש]/.test(n) && n.length >= 5 ? n.slice(1) : n]) {
    out.add(s);
    const e = s.replace(/(ימ|ות)$/, "");
    if (e.length >= 3) out.add(e);
  }
  return [...out];
}

/** מילים שילדים כותבים בהמון צורות */
const FAMILY: [string, RegExp, RegExp][] = [
  ["squish", /^[הלבמו]?[סשצ]כ(?=[ויסש])[וי]*[שסז][וי]*מ?$/, /^s+[ckq]+[uwiyeo]*[sz]+h*[a-z]{0,3}$/],
  ["slime", /^[הלבמו]?סלי?ימ?י?מ?$/, /^s+l+[aiey]+m+[a-z]?s?$/],
  ["toy", /^[הלבמו]?(תוי[זס]|צאצוא(ימ)?)$/, /^t+oy+[sz]*$/],
  ["fidget", /^[הלבמו]?פידג?[']?[תזס]?(ימ)?$/, /^fid+g?[ei]t+s?$/],
];
const family = (n: string): string | null => FAMILY.find(([, he, en]) => he.test(n) || en.test(n))?.[0] ?? null;

function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i), pp: number[] = [];
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], pp[j - 2] + 1); // שתי אותיות שהתחלפו
    }
    pp = p; p = c;
  }
  return p[b.length];
}

function wordScore(q: string, w: string): number {
  if (w === q) return 100;
  if (w.startsWith(q)) return 95;
  if (q.length >= 2 && w.includes(q)) return 85;
  const a = sound(q), b = sound(w);
  if (a === b) return 82;
  const f = family(a);
  if (f && f === family(b)) return 78;
  if (a.length >= 3 && b.startsWith(a)) return 75;
  let best = 0;
  for (const x of stems(a)) for (const y of stems(b)) {
    if (x.length >= 3 && x === y) best = Math.max(best, 74);
    const n = Math.min(x.length, y.length);
    if (n >= 4 && distance(x, y, 1) <= 1) best = Math.max(best, 62);
    else if (n >= 7 && distance(x, y, 2) <= 2) best = Math.max(best, 54);
    // אמי / איימי: אותה מילה, עם או בלי ו' וי'
    if (n >= 3 && Math.abs(x.length - y.length) <= 1 && x.replace(/[וי]/g, "").length >= 2 && x.replace(/[וי]/g, "") === y.replace(/[וי]/g, "")) best = Math.max(best, 56);
    const s = bones(x);
    if (s.length >= 3 && s === bones(y) && Math.abs(x.length - y.length) <= 2) best = Math.max(best, 58);
  }
  return best;
}

function scoreOnce(q: string[], name: string): number {
  const w = wordsOf(name);
  if (!w.length || !q.length) return 0;
  const real = q.filter((x) => !FILLER.has(x)), need = real.length ? real : q;
  let sum = 0;
  for (const x of need) {
    const s = Math.max(...w.map((y) => wordScore(x, y)));
    if (!s) { sum = 0; break; }
    sum += s;
  }
  if (sum) return sum / need.length;
  // כתבו בלי רווחים, או עם רווח באמצע מילה
  const a = sound(q.join("")), b = sound(w.join(""));
  return a.length >= 5 && b.includes(a) ? 50 : 0;
}

const EN = "qwertyuiopasdfghjkl;zxcvbnm,./", HE = "/'קראטוןםפשדגכעיחלךףזסבהנמצתץ.";
const flip = (s: string) => {
  const hebrew = /[א-ת]/.test(s);
  return [...s.toLowerCase()].map((c) => { const i = (hebrew ? HE : EN).indexOf(c); return i < 0 ? c : (hebrew ? EN : HE)[i]; }).join("");
};

/** 0 = לא מתאים. ככל שגבוה יותר, קרוב יותר למה שכתבו */
export function nameMatches<T extends { name: string }>(query: string, items: T[]): { item: T; score: number }[] {
  const run = (text: string) => {
    const q = wordsOf(text.slice(0, 60)).slice(0, 5);
    if (q.join("").length < 2) return [];
    return items.map((item) => ({ item, score: scoreOnce(q, item.name) })).filter((x) => x.score > 0);
  };
  const hits = run(query);
  return hits.length ? hits : run(flip(query));
}
