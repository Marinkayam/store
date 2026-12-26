/** "הדברים של טל!" → "הדבריםשלטל". רווחים, אימוג'י וסימנים לא משנים בכניסה. */
export function loginKey(name: string): string {
  return name.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

export const PASSWORD_MIN = 6;
const COMMON = ["123456", "1234567", "12345678", "123456789", "1234567890", "654321", "123123", "112233", "121212", "qwerty", "password", "abc123", "abcdef", "סיסמה", "אבגדהו"];

/** null = הסיסמה בסדר, אחרת מה לא בסדר */
export function passwordProblem(password: string, name: string): string | null {
  if (password.length < PASSWORD_MIN) return `סיסמה צריכה לפחות ${PASSWORD_MIN} אותיות או ספרות`;
  if (password.length > 100) return "הסיסמה ארוכה מדי";
  const p = password.toLowerCase();
  if (COMMON.includes(p) || /^(.)\1+$/.test(p) || (loginKey(p) && loginKey(p) === loginKey(name))) return "הסיסמה הזו קלה מדי לניחוש. בוחרים אחרת";
  return null;
}
