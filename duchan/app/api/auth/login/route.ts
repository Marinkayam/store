import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { hashPin, isAdminUser, phonesOf, pinMatches } from "@/lib/pin";
import { loginKey } from "@/lib/login-name";
import { openSession } from "@/lib/open-session";
import { ipHashOf, logLoginEvent } from "@/lib/login-events";

// POST /api/auth/login { name, password } — כניסה עם שם הדוכן והסיסמה (0087).
//
// אותה תשובה לשם שלא קיים ולסיסמה שגויה. שם הדוכן ציבורי, ולכן לא נועלים את
// החשבון אחרי כמה טעויות (אחרת כל אחד יכול לנעול דוכן של חבר), אלא מגבילים
// את מי שמנחש: לפי רשת, ובנוסף תקרה לשם בשעה.

const WRONG_PER_IP_HOUR = 20;
const WRONG_PER_NAME_HOUR = 60;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const key = loginKey(typeof body?.name === "string" ? body.name.slice(0, 60) : "");
  const password = typeof body?.password === "string" ? body.password.slice(0, 200) : "";
  if (!key || !password) return NextResponse.json({ error: "כותבים את שם הדוכן ואת הסיסמה" }, { status: 400 });

  const db = supabaseAdmin();
  const since = new Date(Date.now() - 3600_000).toISOString();
  const label = `שם: ${key}`;
  const wrongs = (col: "ip_hash" | "phone", v: string) => db.from("login_events").select("id", { count: "exact", head: true }).eq(col, v).eq("kind", "pin_wrong").gte("at", since);
  const ip = ipHashOf(req);
  const [byIp, byName] = await Promise.all([ip ? wrongs("ip_hash", ip) : null, wrongs("phone", label)]);
  if ((byIp?.count ?? 0) >= WRONG_PER_IP_HOUR || (byName.count ?? 0) >= WRONG_PER_NAME_HOUR) {
    await logLoginEvent(req, { phone: label, kind: "pin_locked" });
    return NextResponse.json({ error: "יותר מדי ניסיונות. אפשר לנסות שוב בעוד שעה" }, { status: 429 });
  }
  const wrong = async () => {
    await logLoginEvent(req, { phone: label, kind: "pin_wrong" });
    return NextResponse.json({ error: "השם או הסיסמה לא נכונים" }, { status: 400 });
  };

  const { data: who } = await db.from("login_names").select("user_id").eq("key", key).maybeSingle();
  const { data: secret } = who ? await db.from("account_pins").select("salt, hash").eq("user_id", who.user_id).maybeSingle() : { data: null };
  if (!who || !secret) { hashPin(password); return wrong(); } // אותו זמן תשובה כמו בבדיקה אמיתית
  if (!pinMatches(password, secret.salt as string, secret.hash as string)) return wrong();
  const userId = who.user_id as string;
  if (await isAdminUser(userId, await phonesOf(userId))) return wrong(); // מנהלת נכנסת רק בסמס או בקישור

  const failed = await openSession(userId);
  if (failed) {
    await logLoginEvent(req, { phone: label, kind: "session_failed", detail: `סיסמה: ${failed}` });
    return NextResponse.json({ error: "לא הצלחנו להיכנס. לנסות שוב" }, { status: 500 });
  }
  await logLoginEvent(req, { phone: label, kind: "pin_ok" });
  return NextResponse.json({ ok: true });
}
