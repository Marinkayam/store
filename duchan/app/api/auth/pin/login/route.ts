import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { normalizePhone } from "@/lib/phone";
import { hashPin, isAdminUser, pinMatches } from "@/lib/pin";
import { openSession } from "@/lib/open-session";
import { ipHashOf, logLoginEvent } from "@/lib/login-events";

// POST /api/auth/pin/login { phone, pin } — כניסה עם קוד סודי, בלי סמס.
//
// אותה תשובה למספר שלא קיים, למספר בלי קוד ולקוד שגוי: מי שמנחשת לא לומדת
// מכאן למי יש דוכן. הספירה והנעילה במסד (pin_attempt, 0081).

const WRONG = "המספר או הקוד הסודי לא נכונים";
const LOCKED = "יותר מדי ניסיונות. אפשר לנסות שוב בעוד שעה, או להיכנס עם הודעה";
const WRONG_PER_IP_HOUR = 20;
const WRONG_PER_PHONE = 5;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const phone = normalizePhone(typeof body?.phone === "string" ? body.phone : "");
  const pin = typeof body?.pin === "string" ? body.pin : "";
  if (!phone || !/^\d{4}$/.test(pin)) return NextResponse.json({ error: "צריך מספר טלפון ו-4 ספרות" }, { status: 400 });

  const db = supabaseAdmin();
  const hourAgo = new Date(Date.now() - 3600_000).toISOString();
  const ip = ipHashOf(req);
  if (ip) {
    const { count } = await db.from("login_events").select("id", { count: "exact", head: true })
      .eq("ip_hash", ip).eq("kind", "pin_wrong").gte("at", hourAgo);
    if ((count ?? 0) >= WRONG_PER_IP_HOUR) return NextResponse.json({ error: LOCKED }, { status: 429 });
  }

  const locked = async () => {
    await logLoginEvent(req, { phone, kind: "pin_locked" });
    return NextResponse.json({ error: LOCKED }, { status: 429 });
  };
  const wrong = async () => {
    await logLoginEvent(req, { phone, kind: "pin_wrong" });
    return NextResponse.json({ error: WRONG }, { status: 400 });
  };
  /* מספר בלי קוד: אותה התנהגות כמו קוד שגוי, כולל הנעילה אחרי 5 */
  const unknown = async () => {
    hashPin(pin); // אותו זמן תשובה כמו בבדיקה אמיתית
    const { count } = await db.from("login_events").select("id", { count: "exact", head: true })
      .eq("phone", phone).eq("kind", "pin_wrong").gte("at", hourAgo);
    return (count ?? 0) >= WRONG_PER_PHONE ? locked() : wrong();
  };

  const { data: acct } = await db.from("phone_accounts").select("user_id").eq("phone", phone).maybeSingle();
  if (!acct) return unknown();
  const userId = acct.user_id as string;

  const { data, error } = await db.rpc("pin_attempt", { p_user: userId });
  const a = (Array.isArray(data) ? data[0] : data) as { state: string; salt: string; hash: string } | null;
  if (error || !a) {
    console.error("[pin/login]", error?.message ?? "no row");
    return NextResponse.json({ error: "לא הצלחנו להיכנס. אפשר להיכנס עם הודעה" }, { status: 500 });
  }
  if (a.state === "none") return unknown();
  if (a.state !== "try") return locked();
  if (!pinMatches(pin, a.salt, a.hash)) return wrong();
  // מי שהפכה למנהלת אחרי שבחרה קוד: הקוד כבר לא מכניס אותה
  if (await isAdminUser(userId, [phone])) return wrong();

  await db.rpc("pin_ok", { p_user: userId });
  const failed = await openSession(userId);
  if (failed) {
    await logLoginEvent(req, { phone, kind: "session_failed", detail: `קוד סודי: ${failed}` });
    return NextResponse.json({ error: "לא הצלחנו להיכנס. לנסות שוב" }, { status: 500 });
  }

  const [{ data: owned }, { data: member }] = await Promise.all([
    db.from("stores").select("id").eq("owner_id", userId).limit(1).maybeSingle(),
    db.from("store_members").select("store_id").eq("user_id", userId).limit(1).maybeSingle(),
  ]);
  await logLoginEvent(req, { phone, kind: "pin_ok" });
  return NextResponse.json({ ok: true, isNew: false, hasStore: !!(owned || member), phone });
}
