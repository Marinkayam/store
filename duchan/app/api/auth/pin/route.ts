import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { hashPin, isAdminUser, phonesOf, weakPin } from "@/lib/pin";
import { logLoginEvent } from "@/lib/login-events";
import { passwordProblem } from "@/lib/login-name";
import { phoneVerified } from "@/lib/phone-proof";

// GET  /api/auth/pin          → { has, phone }   למי שמחוברת
// POST /api/auth/pin { pin }  → שומר קוד סודי חדש (מחליף את הקודם)
//
// מי ששכחה את הקוד נכנסת בסמס או בקישור ובוחרת חדש, ולכן לא מבקשים את הישן.

async function me() {
  const supa = await supabaseServer();
  const { data: { user } } = await supa.auth.getUser();
  return user;
}

/** שם הכניסה של מי שנרשמו עם שם וסיסמה (0087). למי שנרשמו עם טלפון אין. */
async function nameOf(userId: string): Promise<string | null> {
  const { data } = await supabaseAdmin().from("login_names").select("name").eq("user_id", userId).maybeSingle();
  return (data?.name as string) ?? null;
}

export async function GET() {
  const user = await me();
  if (!user) return NextResponse.json({ error: "לא מחוברים" }, { status: 401 });
  const phones = await phonesOf(user.id);
  const { data } = await supabaseAdmin().from("account_pins").select("user_id").eq("user_id", user.id).maybeSingle();
  return NextResponse.json({ has: !!data, phone: phones[0] ?? null, loginName: await nameOf(user.id), verified: await phoneVerified(user.id) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  const user = await me();
  if (!user) return NextResponse.json({ error: "צריך להיכנס קודם" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const pin = typeof body?.pin === "string" ? body.pin : "";
  /* מי שנרשמו עם שם וסיסמה מחליפים סיסמה. כל השאר בוחרים קוד של 4 ספרות. */
  const loginName = await nameOf(user.id);
  const bad = loginName ? passwordProblem(pin, loginName) : /^\d{4}$/.test(pin) ? null : "צריך 4 ספרות";
  if (bad) return NextResponse.json({ error: bad }, { status: 400 });

  const phones = await phonesOf(user.id);
  if (!loginName && !phones.length) return NextResponse.json({ error: "קוד סודי עובד רק עם מספר טלפון" }, { status: 400 });
  if (await isAdminUser(user.id, phones)) {
    return NextResponse.json({ error: "חשבון מנהלת נכנס רק בסמס או בקישור" }, { status: 403 });
  }
  if (!loginName && weakPin(pin, phones)) {
    return NextResponse.json({ error: "הקוד הזה קל מדי לניחוש. בוחרים אחר" }, { status: 400 });
  }

  const { error } = await supabaseAdmin().from("account_pins").upsert({
    user_id: user.id, ...hashPin(pin), fails: 0, fails_total: 0, locked_until: null, updated_at: new Date().toISOString(),
  });
  if (error) {
    console.error("[pin] save:", error.message);
    return NextResponse.json({ error: "לא הצלחנו לשמור. אפשר לנסות שוב" }, { status: 500 });
  }
  await logLoginEvent(req, { phone: phones[0] ?? loginName ?? "בלי מספר", kind: "pin_set" });
  return NextResponse.json({ ok: true });
}
