/** "הדברים של טל!" → "הדבריםשלטל". רווחים, אימוג'י, ניקוד וסימנים לא משנים בכניסה. */
export function loginKey(name: string): string {
  return name.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/**
 * הסיסמה כמו שהתכוונו אליה. מקלדות בטלפון מוסיפות רווח אחרי הצעת מילה, הופכות
 * גרש וגרשיים לסוג אחר, ומעתיקים אותה עם רווחים מהודעה. אלה לא טעויות של הילדים.
 */
export function cleanPassword(raw: string): string {
  return raw.normalize("NFKC").replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/[‘’׳`´]/g, "'").replace(/[“”״]/g, '"').replace(/\s+/g, " ").trim();
}

/** גם אות ראשונה גדולה שהמקלדת הוסיפה, וגם Caps Lock דלוק. שלושה ניסיונות לכל היותר. */
export function passwordTries(raw: string): string[] {
  const p = cleanPassword(raw);
  const swap = [...p].map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join("");
  const first = p.charAt(0), flipped = (first === first.toUpperCase() ? first.toLowerCase() : first.toUpperCase()) + p.slice(1);
  return [...new Set([p, flipped, swap])];
}

export const PASSWORD_MIN = 6;
const COMMON = ["123456", "1234567", "12345678", "123456789", "1234567890", "654321", "123123", "112233", "121212", "qwerty", "password", "abc123", "abcdef", "סיסמה", "אבגדהו"];

/** null = הסיסמה בסדר, אחרת מה לא בסדר */
export function passwordProblem(raw: string, name: string): string | null {
  const password = cleanPassword(raw), n = [...password].length;
  if (n === 0) return "בוחרים סיסמה";
  if (n < PASSWORD_MIN) return PASSWORD_MIN - n === 1 ? "חסרה עוד אות או ספרה אחת בסיסמה" : `חסרות עוד ${PASSWORD_MIN - n} אותיות או ספרות בסיסמה`;
  if (n > 100) return "הסיסמה ארוכה מדי";
  const p = password.toLowerCase();
  if (COMMON.includes(p) || /^(.)\1+$/u.test(p) || (loginKey(p) && loginKey(p) === loginKey(name))) return "הסיסמה הזו קלה מדי לניחוש. בוחרים אחרת";
  return null;
}
