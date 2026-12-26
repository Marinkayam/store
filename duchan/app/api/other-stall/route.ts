import { NextResponse } from "next/server";
import { phoneVerified } from "@/lib/phone-proof";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * GET /api/other-stall — למסך "עוד אין לכם דוכן".
 *
 * איימי, 12.2026: הדוכן נפתח עם הטלפון של ההורה, ומספר הוואטסאפ של הדוכן הוא
 * של הילדה. היא נכנסה עם המספר שלה, נפתח לה חשבון ריק, וחשבה שהאתר לא עובד.
 * אם המספר שנכנסו איתו הוא הוואטסאפ של דוכן קיים, אומרים שהדוכן רשום על
 * מספר אחר, ומראים רק את שתי הספרות האחרונות שלו. לא שם, לא מספר מלא.
 */
export async function GET() {
  const supa = await supabaseServer();
  const { data: { user } } = await supa.auth.getUser();
  if (!user) return NextResponse.json({ hint: null });
  const db = supabaseAdmin();
  const { data: mine } = await db.from("phone_accounts").select("phone").eq("user_id", user.id);
  const phones = (mine ?? []).map((r) => r.phone as string).filter(Boolean);
  if (!phones.length || !(await phoneVerified(user.id))) return NextResponse.json({ hint: null });
  /* מחכה לה הזמנה לדוכן? זה קודם לכל. אן, 12.2026: נכנסה בקישור, יצאה ממסך
     ההצטרפות לפני שלחצה "להצטרף", והיינו שולחים אותה להיכנס עם המספר של אבא */
  const { data: inv } = await db.from("store_invites").select("token, stores(display_name)").in("phone", phones)
    .is("accepted_at", null).is("cancelled_at", null).gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (inv?.token) {
    const st = inv.stores as unknown as { display_name: string } | { display_name: string }[] | null;
    return NextResponse.json({ hint: null, invite: inv.token, stall: (Array.isArray(st) ? st[0] : st)?.display_name ?? null });
  }
  const { data: stalls } = await db.from("stores").select("id, owner_id").in("contact_phone", phones).neq("owner_id", user.id).limit(5);
  for (const s of stalls ?? []) {
    const { data: member } = await db.from("store_members").select("user_id").eq("store_id", s.id).eq("user_id", user.id).maybeSingle();
    if (member) continue;
    const { data: owner } = await db.from("phone_accounts").select("phone").eq("user_id", s.owner_id).limit(1).maybeSingle();
    const p = (owner?.phone as string | undefined) ?? "";
    if (p.length >= 2) return NextResponse.json({ hint: p.slice(-2) });
  }
  return NextResponse.json({ hint: null });
}
