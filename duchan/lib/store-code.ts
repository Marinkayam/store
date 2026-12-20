/**
 * מילת הקוד של דוכן: חיה + אוכל + מספר, למשל "ינשוף תות 7".
 *
 * מרינה, 12.2026: ילדה הדביקה את הלינק בטיקטוק והוא לא לחיץ, והחברה ניסתה
 * לחפש אותו בגוגל ולא מצאה (דפי הדוכנים מוסתרים מגוגל בכוונה). מילת קוד
 * אפשר להגיד בסרטון, לזכור ולהקליד בעברית.
 *
 * 40 × 40 × 99 צירופים. הסדר לא משנה בחיפוש, וגם לא רווחים, מקפים או
 * אותיות סופיות: "תות ינשוף 7", "ינשוף-תות7" ו"ינשופ תות 7" מוצאים אותו דוכן.
 */
export const CODE_ANIMALS = [
  "ינשוף", "פינגווין", "דולפין", "קיפוד", "ארנב", "חתול", "כלבלב", "פיל", "זברה", "קוף",
  "תוכי", "צב", "דבורה", "פרפר", "נמר", "אריה", "דובי", "שועל", "סנאי", "לוויתן",
  "תמנון", "כבשה", "ברווז", "סוס", "פנדה", "קואלה", "לטאה", "צפרדע", "חסידה", "קנגורו",
  "גמל", "יען", "צבי", "לוטרה", "פלמינגו", "תנין", "סוסון", "עטלף", "חילזון", "דג",
];
export const CODE_FOODS = [
  "תות", "לימון", "אבטיח", "בננה", "ענב", "תפוח", "אגס", "דובדבן", "קיווי", "מנגו",
  "אננס", "שזיף", "אפרסק", "רימון", "תמר", "פופקורן", "סופגניה", "עוגייה", "קרמבו", "ופל",
  "גלידה", "שוקולד", "סוכריה", "מסטיק", "פנקייק", "קרואסון", "פיתה", "בייגלה", "מרשמלו", "דונאט",
  "קאפקייק", "טוסט", "פסטה", "פיצה", "תירס", "גזר", "מלפפון", "אוכמנית", "קוקוס", "חמאה",
];

const FINALS: Record<string, string> = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };
/** רק אותיות עבריות, בלי סופיות */
export function heb(s: string): string {
  return s.replace(/[^\u05d0-\u05ea]/g, "").replace(/[ךםןףץ]/g, (c) => FINALS[c]);
}

const A = CODE_ANIMALS.map(heb);
const F = CODE_FOODS.map(heb);

export function codeKey(animal: number, food: number, n: number): string {
  return `${A[animal]}${F[food]}${n}`;
}

export function randomCode(rand: () => number = Math.random): { code: string; key: string } {
  const a = Math.floor(rand() * CODE_ANIMALS.length);
  const f = Math.floor(rand() * CODE_FOODS.length);
  const n = 1 + Math.floor(rand() * 99);
  return { code: `${CODE_ANIMALS[a]} ${CODE_FOODS[f]} ${n}`, key: codeKey(a, f, n) };
}

/** מה שהקלידו → המפתח במסד, או null אם זה לא נראה כמו מילת קוד */
export function parseCode(input: string): string | null {
  const text = decodeSafe(input);
  const digits = text.match(/\d+/g);
  if (!digits || digits.length !== 1) return null;
  const n = Number(digits[0]);
  if (!(n >= 1 && n <= 99)) return null;
  const letters = heb(text);
  if (!letters) return null;
  for (let a = 0; a < A.length; a++) {
    for (let f = 0; f < F.length; f++) {
      if (letters === A[a] + F[f] || letters === F[f] + A[a]) return codeKey(a, f, n);
    }
  }
  return null;
}

function decodeSafe(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
