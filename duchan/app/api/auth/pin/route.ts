import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { hashPin, isAdminUser, phonesOf } from "@/lib/pin";
import { logLoginEvent } from "@/lib/login-events";
import { cleanPassword, loginKey, passwordProblem } from "@/lib/login-name";
import { phoneVerified } from "@/lib/phone-proof";

// GET  /api/auth/pin                    → { has, phone, loginName, stall }  למי שמחוברים
// POST /api/auth/pin { name, password } → שם וסיסמה לדוכן ותיק, או סיסמה חדשה
//
// מי ששכחו נכנסים עם קוד בהודעה או בקישור ובוחרים חדשה, ולכן לא מבקשים את הישנה.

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
  const db = supabaseAdmin();
  const [phones, loginName, { data: st }] = await Promise.all([
    phonesOf(user.id), nameOf(user.id),
    db.from("stores").select("display_name").eq("owner_id", user.id).order("created_at", { ascending: true }).limit(1).maybeSingle(),
  ]);
  return NextResponse.json({ has: !!loginName, phone: phones[0] ?? null, loginName, stall: st?.display_name ?? null, verified: await phoneVerified(user.id) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  const user = await me();
  if (!user) return NextResponse.json({ error: "צריך להיכנס קודם" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const password = typeof body?.password === "string" ? body.password : "";
  const current = await nameOf(user.id);
  const name = current ?? (typeof body?.name === "string" ? body.name.trim().slice(0, 40) : "");
  const key = loginKey(name);
  if (key.length < 2) return NextResponse.json({ error: "צריך שם, לפחות 2 אותיות" }, { status: 400 });
  const bad = passwordProblem(password, name);
  if (bad) return NextResponse.json({ error: bad }, { status: 400 });

  const phones = await phonesOf(user.id);
  if (await isAdminUser(user.id, phones)) return NextResponse.json({ error: "חשבון מנהלת נכנס רק עם קוד בהודעה או בקישור" }, { status: 403 });

  const db = supabaseAdmin();
  const { error } = await db.from("account_pins").upsert({
    user_id: user.id, ...hashPin(cleanPassword(password)), fails: 0, fails_total: 0, locked_until: null, updated_at: new Date().toISOString(),
  });
  const { error: nameErr } = error || current ? { error: null } : await db.from("login_names").insert({ user_id: user.id, key, name });
  if (nameErr?.code === "23505") return NextResponse.json({ error: "השם הזה כבר תפוס. אפשר להוסיף לו מילה או מספר" }, { status: 409 });
  if (error || nameErr) {
    console.error("[password] save:", (error ?? nameErr)!.message);
    return NextResponse.json({ error: "לא הצלחנו לשמור. אפשר לנסות שוב" }, { status: 500 });
  }
  // החליפו סיסמה קיימת: מי שנכנסו עם הישנה בטלפונים אחרים יוצאים
  if (current) await (await supabaseServer()).auth.signOut({ scope: "others" }).catch(() => {});
  await logLoginEvent(req, { phone: phones[0] ?? `שם: ${key}`, kind: "pin_set" });
  return NextResponse.json({ ok: true });
}
