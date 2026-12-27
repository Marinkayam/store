/**
 * "לא נטען" הוא לא "אין".
 *
 * עד 12.2026 כישלון ברשת נראה בדשבורד כמו נתונים ריקים: "עוד אין לכם דוכן",
 * "0 מוצרים", או מסך לבן. ילד/ה שרואה את זה חושב/ת שהדוכן נמחק. מרינה,
 * 27.12.2026: "תראה שכל המצבים של שגיאה וכל מיני מקרי קצה גם מכוסים".
 *
 * כל טעינה ראשונה של מסך שנכשלה קוראת ל-loadFailed(), והמעטפת של הדשבורד
 * (app/dashboard/layout.tsx) מציגה במקום המסך את app/load-failed.tsx.
 * רענון ברקע שנכשל לא קורא לכאן: מה שכבר על המסך נשאר.
 */
export const LOAD_FAILED = "duchan-load-failed";
export const LOAD_AGAIN = "duchan-load-again";

export function loadFailed(what: string, why?: string) {
  console.error(`[load] ${what}:`, why ?? "");
  window.dispatchEvent(new Event(LOAD_FAILED));
}

/** טעינה שנתקעת בלי תשובה (מעלית, אינטרנט חלש) היא גם כישלון */
export const LOAD_LIMIT = 20_000;
export function withLimit<T>(p: PromiseLike<T>, ms = LOAD_LIMIT): Promise<T> {
  let t: ReturnType<typeof setTimeout>;
  return Promise.race([
    Promise.resolve(p),
    new Promise<never>((_, rej) => {
      t = setTimeout(() => rej(new Error("timeout")), ms);
    }),
  ]).finally(() => clearTimeout(t));
}
