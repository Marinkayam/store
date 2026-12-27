import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isCurrentFormat, parseCode, randomCode } from "./store-code";
import { SHORT_CODE } from "./short-link";

/** מילת הקוד של הדוכן, ואם עוד אין — מייצרים אחת (רק השרת כותב לטבלה) */
export async function getOrCreateCode(db: SupabaseClient, storeId: string, renew = false): Promise<string | null> {
  if (!renew) {
    const { data } = await db.from("store_codes").select("code").eq("store_id", storeId).maybeSingle();
    // קוד מהגרסה הראשונה ("סוסון אגס 74") מוחלף לפורמט הקל
    if (data?.code && isCurrentFormat(data.code as string)) {
      const tight = (data.code as string).replace(/\s+/g, "");
      // "פיל 7" → "פיל7" (מרינה: "בלי רווח"). אותו מפתח, רק התצוגה משתנה.
      if (tight !== data.code) await db.from("store_codes").update({ code: tight }).eq("store_id", storeId);
      return tight;
    }
  }
  // 12 ניסיונות עם ספרה אחת, ואז עם שתיים
  for (let i = 0; i < 24; i++) {
    const c = randomCode(Math.random, i < 12 ? 1 : 2);
    const { error } = await db.from("store_codes").upsert({ store_id: storeId, code: c.code, key: c.key }, { onConflict: "store_id" });
    if (!error) return c.code;
    if (!/duplicate|unique/i.test(error.message)) return null; // הטבלה חסרה או תקלה אחרת
  }
  return null;
}

/**
 * מה שמישהו הקליד בשדה "מחפשים דוכן?" → ה-slug של הדוכן, או null.
 * מקבל מילת קוד ("פיל7", גם עם רווח), את 5 התווים של הלינק, או לינק שלם שהודבק.
 */
export async function findStall(db: SupabaseClient, q: string): Promise<string | null> {
  const raw = q.trim().slice(0, 120);
  if (!raw) return null;
  // לינק שהודבק: duchan.app/abcde, duchan.app/s/abcde או duchan.app/abcde/3
  const m = raw.toLowerCase().match(/(?:^|\/)(?:s\/)?([a-z0-9]{5})(?:\/\d+)?\/?(?:[?#].*)?$/);
  if (m && SHORT_CODE.test(m[1])) {
    const { data, error } = await db.from("stores").select("slug").eq("slug", m[1]).eq("status", "active").maybeSingle();
    if (error) throw new Error("find-unavailable");
    if (data) return data.slug as string;
  }
  const key = parseCode(raw);
  if (!key) return null;
  const { data: row, error } = await db.from("store_codes").select("store_id").eq("key", key).maybeSingle();
  if (error) throw new Error("find-unavailable"); // תקלה, לא "אין דוכן כזה"
  if (!row) return null;
  const { data: store } = await db.from("stores").select("slug").eq("id", row.store_id).eq("status", "active").maybeSingle();
  return (store?.slug as string) ?? null;
}
