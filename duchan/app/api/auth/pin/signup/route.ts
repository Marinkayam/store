import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { normalizePhone } from "@/lib/phone";
import { randomPassword } from "@/lib/otp";
import { hashPin, isAdminUser, weakPin } from "@/lib/pin";
import { openSession } from "@/lib/open-session";
import { ipHashOf, logLoginEvent } from "@/lib/login-events";

// POST /api/auth/pin/signup { phone, pin } — חשבון חדש עם מספר וקוד סודי, בלי סמס (0086).
//
// המספר נשמר כ"לא אומת": אפשר לבנות דוכן ולחזור אליו מכל טלפון, אבל הוא לא
// נפתח להזמנות עד שמאמתים. מספר שכבר יש לו חשבון או דוכן לא נפתח כאן שוב.

const PER_IP_HOUR = 12;

const syntheticEmail = (phone: string) => `${phone}@phone.duchan.app`;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const phone = normalizePhone(typeof body?.phone === "string" ? body.phone : "");
  const pin = typeof body?.pin === "string" ? body.pin : "";
  if (!phone || !/^9725\d{8}$/.test(phone)) return NextResponse.json({ error: "המספר לא נראה נכון. מספר נייד מתחיל ב-05" }, { status: 400 });
  if (!/^\d{4}$/.test(pin)) return NextResponse.json({ error: "צריך 4 ספרות" }, { status: 400 });
  if (weakPin(pin, [phone])) return NextResponse.json({ error: "הקוד הזה קל מדי לניחוש. בוחרים אחר", weak: true }, { status: 400 });

  const db = supabaseAdmin();
  const ip = ipHashOf(req);
  if (ip) {
    const { count } = await db.from("login_events").select("id", { count: "exact", head: true })
      .eq("ip_hash", ip).in("kind", ["pin_signup", "signup_taken"]).gte("at", new Date(Date.now() - 3600_000).toISOString());
    if ((count ?? 0) >= PER_IP_HOUR) return NextResponse.json({ error: "יותר מדי ניסיונות. אפשר לנסות שוב בעוד שעה" }, { status: 429 });
  }

  const taken = async () => {
    await logLoginEvent(req, { phone, kind: "signup_taken" });
    return NextResponse.json({ error: "למספר הזה כבר יש חשבון", exists: true }, { status: 409 });
  };
  const [{ data: known }, { data: stall }] = await Promise.all([
    db.from("phone_accounts").select("user_id").eq("phone", phone).maybeSingle(),
    db.from("stores").select("id").eq("contact_phone", phone).limit(1).maybeSingle(),
  ]);
  if (known || stall || (await isAdminUser("", [phone]))) return taken();

  const { data: created, error } = await db.auth.admin.createUser({
    email: syntheticEmail(phone), password: randomPassword(), email_confirm: true, user_metadata: { phone },
  });
  if (error || !created.user) return taken();
  const userId = created.user.id;
  const undo = async (step: string) => {
    await db.auth.admin.deleteUser(userId); // חשבון שנוצר הרגע וריק
    await logLoginEvent(req, { phone, kind: "session_failed", detail: `הרשמה עם קוד: ${step}` });
    return NextResponse.json({ error: "לא הצלחנו לשמור. אפשר לנסות שוב" }, { status: 500 });
  };
  const { error: accErr } = await db.from("phone_accounts").insert({ phone, user_id: userId, unverified: true });
  if (accErr) return undo(`מספר: ${accErr.message}`);
  const { error: pinErr } = await db.from("account_pins").insert({ user_id: userId, ...hashPin(pin) });
  if (pinErr) return undo(`קוד: ${pinErr.message}`);
  const failed = await openSession(userId);
  if (failed) return undo(failed);
  await logLoginEvent(req, { phone, kind: "pin_signup" });
  return NextResponse.json({ ok: true, isNew: true, hasStore: false, phone });
}
