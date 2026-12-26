import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { redactContacts } from "./public-text";

export type StallHit = { slug: string; name: string; emoji: string | null; avatar: string | null; products: number };
export const SEARCH_MIN = 2;
const MAX = 12;

/**
 * חיפוש דוכנים לפי שם (0084, 0085). כל הדוכנים הפתוחים והפעילים, חוץ ממי שכיבו
 * "שימצאו אותנו בחיפוש". בלי חיפוש אין רשימה, ולכל היותר 12 תוצאות. יוצאים רק שם, אייקון וכמה מוצרים: לא עיר, לא טלפון, ולא מי הבעלים.
 */
export async function searchStalls(db: SupabaseClient, q: string): Promise<StallHit[]> {
  const words = q.normalize("NFC").replace(/[^\p{L}\p{N}\s'"׳״-]/gu, " ").trim().slice(0, 40).split(/\s+/).filter(Boolean).slice(0, 4);
  if (words.join("").length < SEARCH_MIN) return [];
  let query = db.from("stores").select("id, slug, display_name, emoji, avatar_key").or("searchable.is.null,searchable.eq.true").eq("status", "active").not("activated_at", "is", null);
  for (const w of words) query = query.ilike("display_name", `%${w.replace(/[\\%_]/g, "\\$&")}%`);
  const { data, error } = await query.order("display_name").limit(MAX);
  if (error || !data?.length) return [];
  const { data: prods } = await db.from("products").select("store_id").in("store_id", data.map((s) => s.id)).is("deleted_at", null).or("is_visible.is.null,is_visible.eq.true").limit(3000);
  const count = new Map<string, number>();
  for (const p of prods ?? []) count.set(p.store_id as string, (count.get(p.store_id as string) ?? 0) + 1);
  const first = words[0];
  return data
    .map((s) => ({ slug: s.slug as string, name: redactContacts(s.display_name as string), emoji: (s.emoji as string) || null, avatar: (s.avatar_key as string) || null, products: count.get(s.id as string) ?? 0 }))
    .filter((s) => s.products > 0 && s.name.trim())
    .sort((a, b) => Number(b.name.startsWith(first)) - Number(a.name.startsWith(first)) || a.name.localeCompare(b.name, "he"));
}
