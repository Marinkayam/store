/**
 * מילת הקוד של דוכן: מילה אחת קלה וספרה, צמודים, למשל "פיל7".
 *
 * מרינה, 12.2026: ילדה הדביקה את הלינק בטיקטוק והוא לא לחיץ, והחברה ניסתה
 * לחפש אותו בגוגל ולא מצאה (דפי הדוכנים מוסתרים מגוגל בכוונה). אחרי הגרסה
 * הראשונה ("סוסון אגס 74"): "מילה קלה צריך להיות". אז מילה אחת שכל ילד יודע
 * לכתוב, ומספר. ואחר כך: "בלי רווח". צמוד, כי ככה כותבים ברשת.
 *
 * 60 מילים × 900 מספרים (100–999). מספר בן שלוש ספרות ולא שתיים, כדי שאי
 * אפשר יהיה לעבור על כל הדוכנים בניחוש (CLAUDE.md: הדוכנים לא נחשפים לסריקה).
 * בחיפוש לא משנים רווחים, אותיות סופיות, וגם טעויות כתיב נפוצות (ט/ת, ק/כ, ח/כ, ע/א).
 */
// מרינה, 12.2026: "המילה צריכה להיות פשוטה". מילים קצרות שכל ילד מכיר
// ויודע לכתוב, בלי אותיות שמתבלבלים בהן. אין עדיין קודים באתר (נבדק),
// אז אפשר להחליף את הרשימה.
export const CODE_WORDS = [
  "פיל", "לב", "דג", "ים", "שמש", "ירח", "עץ", "פרח", "תות", "גזר",
  "ענב", "כלב", "סוס", "דוב", "צב", "קוף", "נמר", "כדור", "בלון", "כתר",
  "קשת", "נר", "ספר", "בית", "גל", "אור", "שיר", "דבש", "גשם", "לחם",
];

const FINALS: Record<string, string> = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };
// טעויות כתיב של ילדים: אותה אות בשמיעה
const SOUND: Record<string, string> = { "ט": "ת", "ק": "כ", "ח": "כ", "ע": "א" };
/** רק אותיות עבריות, בלי סופיות ובלי ההבדלים שלא שומעים */
export function heb(s: string): string {
  return s
    .replace(/[^\u05d0-\u05ea]/g, "")
    .replace(/[ךםןףץ]/g, (c) => FINALS[c])
    .replace(/[טקחע]/g, (c) => SOUND[c]);
}

const W = CODE_WORDS.map(heb);

// מרינה, 12.2026: "מילה וספרה, אבל קצר". קודם ספרה אחת (פיל7); כשכל הצירופים
// של מילה וספרה אחת תפוסים, השרת עובר לשתי ספרות (פיל27).
export function randomCode(rand: () => number = Math.random, digits: 1 | 2 = 1): { code: string; key: string } {
  const w = Math.floor(rand() * CODE_WORDS.length);
  const n = digits === 1 ? 1 + Math.floor(rand() * 9) : 10 + Math.floor(rand() * 90);
  return { code: `${CODE_WORDS[w]}${n}`, key: `${W[w]}${n}` };
}

/** קוד בפורמט הנוכחי (מילה ו-1 או 2 ספרות) — קוד ישן מוחלף */
export function isCurrentFormat(code: string): boolean {
  // גם המילה צריכה להיות מהרשימה הנוכחית, אחרת מחליפים למילה פשוטה
  return /^[\u05d0-\u05ea]+ ?[1-9]\d?$/.test(code.trim()) && parseCode(code) !== null;
}

/** מה שהקלידו → המפתח במסד, או null אם זה לא נראה כמו מילת קוד */
export function parseCode(input: string): string | null {
  const text = decodeSafe(input);
  const digits = text.match(/\d+/g);
  if (!digits || digits.length !== 1) return null;
  const n = Number(digits[0]);
  if (!(n >= 1 && n <= 99)) return null;
  const letters = heb(text);
  const w = W.indexOf(letters);
  return w >= 0 ? `${W[w]}${n}` : null;
}

function decodeSafe(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
