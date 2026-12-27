import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { nameMatches } from "./name-match";
import { redactContacts } from "./public-text";

export type StallHit = { slug: string; name: string; emoji: string | null; avatar: string | null; products: number };
const MAX = 12;

/**
 * חיפוש דוכנים לפי שם (0084, 0085), גם עם שגיאות כתיב (lib/name-match.ts). כל
 * הדוכנים הפתוחים והפעילים, חוץ ממי שכיבו "שימצאו אותנו בחיפוש". בלי חיפוש אין
 * רשימה, ולכל היותר 12 תוצאות. יוצאים רק שם, אייקון וכמה מוצרים: לא עיר, לא
 * טלפון, ולא מי הבעלים.
 *
 * כשיש יותר מ-12 שמתאימים באותה מידה ("סקוויש"), הסדר מתחלף בכל יום, כדי שלא
 * תמיד אותם דוכנים יהיו למעלה.
 */
export async function searchStalls(db: SupabaseClient, q: string): Promise<{ hits: StallHit[]; more: boolean }> {
  const none = { hits: [], more: false };
  if (!/[\p{L}\p{N}]/u.test(q)) return none;
  type Row = { id: string; slug: string; display_name: string; emoji: string | null; avatar_key: string | null };
  const rows: Row[] = [];
  for (let page = 0; page < 5; page++) {
    const { data, error } = await db.from("stores").select("id, slug, display_name, emoji, avatar_key").or("searchable.is.null,searchable.eq.true").eq("status", "active").not("activated_at", "is", null).order("id").range(page * 1000, page * 1000 + 999);
    if (error) throw new Error("search-unavailable"); // תקלה, לא "לא מצאנו"
    rows.push(...((data ?? []) as Row[]));
    if ((data ?? []).length < 1000) break;
  }
  const day = Math.floor(Date.now() / 86_400_000);
  const turn = (id: string) => [...`${id}${day}`].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const found = nameMatches(q, rows.map((r) => ({ ...r, name: redactContacts(r.display_name) ?? "" })))
    .sort((a, b) => Math.round(b.score / 10) - Math.round(a.score / 10) || turn(a.item.id) - turn(b.item.id))
    .slice(0, 60);
  if (!found.length) return none;
  const { data: prods } = await db.from("products").select("store_id").in("store_id", found.map((f) => f.item.id)).is("deleted_at", null).or("is_visible.is.null,is_visible.eq.true").limit(5000);
  const count = new Map<string, number>();
  for (const p of prods ?? []) count.set(p.store_id as string, (count.get(p.store_id as string) ?? 0) + 1);
  const hits = found
    .map(({ item: s }) => ({ slug: s.slug, name: s.name, emoji: s.emoji || null, avatar: s.avatar_key || null, products: count.get(s.id) ?? 0 }))
    .filter((s) => s.products > 0 && s.name.trim());
  return { hits: hits.slice(0, MAX), more: hits.length > MAX };
}
