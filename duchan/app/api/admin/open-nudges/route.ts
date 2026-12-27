import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { allRows } from "@/lib/all-rows";
import { NUDGE_AGAIN_DAYS, NUDGE_MAX, openNudgeText } from "@/lib/open-nudge";
import { parentPath } from "@/lib/parent-link";
import { ACTIVATION_PRICE } from "@/lib/pricing";
import { storePath } from "@/lib/short-link";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * דוכנים שנבנו ונעצרו לפני הפתיחה (0090).
 *
 * GET  — הרשימה, וההודעה המוכנה לכל אחד.
 * POST — { storeId, action: "sent" | "off" | "on" }
 *
 * מי ברשימה: דוכן פעיל וסגור, עם מוצר אחד לפחות ומספר מאומת, שלא סימנו בו
 * ששילמו. מי שסימנו מחכים לנו, לא להודעה. שורה אחת לכל מספר: מי שבנו כמה
 * דוכנים מקבלים הודעה על המלא שבהם, ומי שכבר יש להם דוכן פתוח לא מקבלים.
 */
type S = {
  id: string; slug: string; display_name: string; emoji: string; avatar_key: string | null; contact_phone: string | null;
  status: string; created_at: string; activated_at: string | null; payment_claimed_at: string | null;
};
type N = { store_id: string; sent_at: string | null; times: number; off_at: string | null };

export async function GET(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "אין גישה" }, { status: 403 });
  const db = supabaseAdmin();
  try {
    const [stores, products, nudges, unver] = await Promise.all([
      allRows<S>((a, b) => db.from("stores").select("id, slug, display_name, emoji, avatar_key, contact_phone, status, created_at, activated_at, payment_claimed_at").order("id").range(a, b)),
      allRows<{ store_id: string; created_at: string }>((a, b) => db.from("products").select("store_id, created_at").is("deleted_at", null).order("id").range(a, b)),
      allRows<N>((a, b) => db.from("open_nudges").select("store_id, sent_at, times, off_at").order("store_id").range(a, b)),
      allRows<{ phone: string }>((a, b) => db.from("phone_accounts").select("phone").eq("unverified", true).order("phone").range(a, b)),
    ]);

    const count = new Map<string, { n: number; last: string }>();
    for (const p of products) {
      const c = count.get(p.store_id) ?? { n: 0, last: "" };
      count.set(p.store_id, { n: c.n + 1, last: p.created_at > c.last ? p.created_at : c.last });
    }
    const nudge = new Map(nudges.map((n) => [n.store_id, n]));
    const unverified = new Set(unver.map((u) => u.phone));
    const busy = new Set(stores.filter((s) => s.contact_phone && (s.activated_at || s.payment_claimed_at)).map((s) => s.contact_phone!));

    const ready = stores.filter((s) => !s.activated_at && !s.payment_claimed_at && s.status === "active" && (count.get(s.id)?.n ?? 0) > 0);
    // לכל מספר, הדוכן עם הכי הרבה מוצרים. ההיסטוריה היא של המספר, לא של הדוכן
    const best = new Map<string, S>();
    const history = new Map<string, { sent_at: string | null; times: number; off: boolean }>();
    for (const s of stores) {
      const n = nudge.get(s.id);
      if (!n || !s.contact_phone) continue;
      const h = history.get(s.contact_phone) ?? { sent_at: null, times: 0, off: false };
      history.set(s.contact_phone, {
        sent_at: n.sent_at && (!h.sent_at || n.sent_at > h.sent_at) ? n.sent_at : h.sent_at,
        times: h.times + n.times,
        off: h.off || !!n.off_at,
      });
    }
    let noPhone = 0;
    for (const s of ready) {
      const phone = s.contact_phone ?? "";
      if (!/^972\d{8,9}$/.test(phone) || unverified.has(phone)) { noPhone++; continue; }
      if (busy.has(phone)) continue;
      const cur = best.get(phone);
      if (!cur || count.get(s.id)!.n > count.get(cur.id)!.n) best.set(phone, s);
    }

    const origin = req.nextUrl.origin;
    const rows = [...best].map(([phone, s]) => {
      const c = count.get(s.id)!;
      const h = history.get(phone) ?? { sent_at: null, times: 0, off: false };
      const text = openNudgeText({
        name: s.display_name, products: c.n, price: ACTIVATION_PRICE, again: h.times > 0,
        parentUrl: `${origin}${parentPath(s.slug, s.id)}`, stallUrl: `${origin}${storePath(s.slug)}`,
      });
      const waited = h.sent_at ? Date.now() - new Date(h.sent_at).getTime() > NUDGE_AGAIN_DAYS * 864e5 : true;
      return {
        id: s.id, name: s.display_name, emoji: s.emoji, avatar_key: s.avatar_key, products: c.n,
        lastAt: c.last > s.created_at ? c.last : s.created_at,
        sentAt: h.sent_at, times: h.times, off: h.off,
        state: h.off ? "off" : h.times === 0 ? "new" : waited && h.times < NUDGE_MAX ? "again" : "sent",
        href: `https://wa.me/${phone}?text=${encodeURIComponent(text)}`,
      };
    }).sort((a, b) => (a.lastAt < b.lastAt ? 1 : -1));

    const dayAgo = new Date(Date.now() - 864e5).toISOString();
    const byId = new Map(stores.map((s) => [s.id, s]));
    return NextResponse.json({
      rows, noPhone,
      sent24h: nudges.filter((n) => n.sent_at && n.sent_at > dayAgo).length,
      sentAll: nudges.filter((n) => n.sent_at).length,
      openedAfter: nudges.filter((n) => { const s = byId.get(n.store_id); return n.sent_at && s?.activated_at && s.activated_at > n.sent_at; }).length,
    });
  } catch (e) {
    console.error("[open-nudges]", (e as Error).message);
    return NextResponse.json({ error: "הרשימה לא נטענה" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "אין גישה" }, { status: 403 });
  const body = (await req.json().catch(() => null)) as { storeId?: string; action?: string } | null;
  if (!body?.storeId || !["sent", "off", "on"].includes(body.action ?? "")) return NextResponse.json({ error: "בקשה לא תקינה" }, { status: 400 });
  const db = supabaseAdmin();
  const { data: cur } = await db.from("open_nudges").select("times").eq("store_id", body.storeId).maybeSingle();
  const now = new Date().toISOString();
  const patch = body.action === "sent" ? { sent_at: now, times: (cur?.times ?? 0) + 1 } : { off_at: body.action === "off" ? now : null };
  const { error } = await db.from("open_nudges").upsert({ store_id: body.storeId, ...patch }, { onConflict: "store_id" });
  if (error) return NextResponse.json({ error: "לא נשמר" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
