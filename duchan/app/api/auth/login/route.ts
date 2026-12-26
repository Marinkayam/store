import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { hashPin, isAdminUser, phonesOf, pinMatches } from "@/lib/pin";
import { loginKey, passwordTries } from "@/lib/login-name";
import { openSession } from "@/lib/open-session";
import { ipHashOf, logLoginEvent } from "@/lib/login-events";

// POST /api/auth/login { name, password } — כניסה עם שם הדוכן והסיסמה (0087).
//
// שם הדוכן ציבורי, ולכן לא נועלים את החשבון אחרי כמה טעויות (אחרת כל אחד
// יכול לנעול דוכן של חבר), אלא מגבילים את מי שמנחש: כל רשת בנפרד לכל שם,
// ובנוסף תקרה לרשת ולשם. התקרה לרשת גבוהה בכוונה: בסלולר ובבית ספר מאות
// ילדים יושבים על אותה כתובת.

const PER_IP_AND_NAME = 10;
const PER_IP = 100;
const PER_NAME = 100;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 60) : "";
  const key = loginKey(name);
  const tries = passwordTries(typeof body?.password === "string" ? body.password.slice(0, 200) : "").filter(Boolean);
  if (!key || !tries.length) return NextResponse.json({ error: "כותבים את שם הדוכן ואת הסיסמה" }, { status: 400 });

  const db = supabaseAdmin();
  const since = new Date(Date.now() - 3600_000).toISOString();
  const label = `שם: ${key}`;
  const wrongs = () => db.from("login_events").select("id", { count: "exact", head: true }).eq("kind", "pin_wrong").gte("at", since);
  const ip = ipHashOf(req);
  const [both, byIp, byName] = await Promise.all([
    ip ? wrongs().eq("ip_hash", ip).eq("phone", label) : null, ip ? wrongs().eq("ip_hash", ip) : null, wrongs().eq("phone", label),
  ]);
  if ((both?.count ?? 0) >= PER_IP_AND_NAME || (byIp?.count ?? 0) >= PER_IP || (byName.count ?? 0) >= PER_NAME) {
    await logLoginEvent(req, { phone: label, kind: "pin_locked" });
    return NextResponse.json({ error: "יותר מדי ניסיונות. אפשר לנסות שוב בעוד שעה, או להיכנס עם מספר טלפון", locked: true }, { status: 429 });
  }

  /* מי זה: שם הכניסה, ואם אין כזה, השם שכתוב היום על הדוכן (שינו את שם הדוכן
     אחרי ההרשמה, ומקלידים את החדש). */
  const { data: who } = await db.from("login_names").select("user_id").eq("key", key).maybeSingle();
  let owners: string[] = who ? [who.user_id as string] : [];
  let oldStall = false;
  if (!who) {
    const { data: named } = await db.from("stores").select("owner_id").ilike("display_name", name.replace(/[\\%_]/g, "\\$&")).not("owner_id", "is", null).limit(20);
    const ids = [...new Set((named ?? []).map((s) => s.owner_id as string))];
    const { data: withPassword } = ids.length ? await db.from("login_names").select("user_id").in("user_id", ids).limit(5) : { data: [] };
    owners = (withPassword ?? []).map((r) => r.user_id as string);
    // דוכן מלפני הסיסמאות: עדיין נכנסים אליו עם מספר טלפון
    oldStall = ids.length > owners.length;
  }
  const { data: secrets } = owners.length ? await db.from("account_pins").select("user_id, salt, hash").in("user_id", owners) : { data: [] };
  if (!secrets?.length) hashPin(tries[0]); // זמן תשובה דומה גם כשאין כזה שם
  const hit = (secrets ?? []).find((s) => tries.some((t) => pinMatches(t, s.salt as string, s.hash as string)));
  const userId = hit?.user_id as string | undefined;
  // מנהלת נכנסת רק עם קוד בהודעה או בקישור
  if (!userId || (await isAdminUser(userId, await phonesOf(userId)))) {
    await logLoginEvent(req, { phone: label, kind: "pin_wrong" });
    return oldStall && !owners.length
      ? NextResponse.json({ error: "לדוכן הזה עוד אין סיסמה. נכנסים אליו עם מספר הטלפון", usePhone: true }, { status: 400 })
      : NextResponse.json({ error: "השם או הסיסמה לא נכונים" }, { status: 400 });
  }

  const failed = await openSession(userId);
  if (failed) {
    await logLoginEvent(req, { phone: label, kind: "session_failed", detail: `סיסמה: ${failed}` });
    return NextResponse.json({ error: "לא הצלחנו להיכנס. לנסות שוב" }, { status: 500 });
  }
  await logLoginEvent(req, { phone: label, kind: "pin_ok" });
  return NextResponse.json({ ok: true });
}
