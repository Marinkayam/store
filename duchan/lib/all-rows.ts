import "server-only";

/**
 * כל השורות, ולא רק 1,000 הראשונות. Supabase מגביל תשובה בודדת ל-1,000
 * שורות בלי שגיאה: בחמ"ל נספרו 1,000 מוצרים מתוך 4,024 (12.2026), ודוכנים
 * מלאים הופיעו כ"דוכן ריק". השאילתה חייבת order יציב, אחרת שורה יכולה לזוז
 * בין עמודים.
 */
const PAGE = 1000;
type Page = PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>;

export async function allRows<T>(page: (from: number, to: number) => Page): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < PAGE) return out;
  }
}
