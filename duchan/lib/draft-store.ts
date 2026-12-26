/**
 * הטיוטה של הדוכן לפני שיש חשבון, במכשיר בלבד.
 *
 * עד 12.2026 היא ישבה ב-sessionStorage: מי שסגרו את הלשונית, או עברו
 * לאפליקציה אחרת והדפדפן פינה את הדף, חזרו לדוכן ריק. עכשיו היא נשמרת
 * שבועיים, ונמחקת ברגע שהדוכן נשמר בחשבון.
 */
const KEY = "duchan-draft-saved";
const TTL = 14 * 86_400_000;

export function readDraft<T>(): Partial<T> | null {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? "null") as { at: number; draft: Partial<T> } | null;
    if (d && Date.now() - d.at < TTL) return d.draft;
    localStorage.removeItem(KEY);
  } catch { /* אין אחסון */ }
  return null;
}
export function writeDraft(draft: { products?: { imageData: string | null }[] }): void {
  const put = (d: unknown) => localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), draft: d }));
  try { put(draft); } catch {
    // התמונה גדולה מדי לדפדפן הזה: שומרים לפחות את השם והמחיר
    try { put({ ...draft, products: draft.products?.map((p) => ({ ...p, imageData: null })) }); } catch { /* אין אחסון */ }
  }
}
export function clearDraft(): void { try { localStorage.removeItem(KEY); sessionStorage.removeItem("duchan-draft"); } catch { /* אין אחסון */ } }
