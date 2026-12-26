import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { randomPassword } from "@/lib/otp";
import { hashPin } from "@/lib/pin";
import { cleanPassword, loginKey, passwordProblem } from "@/lib/login-name";
import { openSession } from "@/lib/open-session";
import { ipHashOf, logLoginEvent } from "@/lib/login-events";

// POST /api/auth/signup { name, password } — חשבון חדש עם שם וסיסמה, כמו בכל אתר (0087).
// מספר טלפון מוסיפים ומאמתים רק כשפותחים את הדוכן להזמנות, עם ההורים.

/** סדנה או כיתה שלמה על אותו וויי-פיי נרשמות בבת אחת */
const PER_IP_HOUR = 100;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 40) : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const key = loginKey(name);
  if (key.length < 2) return NextResponse.json({ error: "לדוכן צריך שם, לפחות 2 אותיות", field: "name" }, { status: 400 });
  const bad = passwordProblem(password, name);
  if (bad) return NextResponse.json({ error: bad, field: "password" }, { status: 400 });

  const db = supabaseAdmin();
  const ip = ipHashOf(req);
  if (ip) {
    const { count } = await db.from("login_events").select("id", { count: "exact", head: true })
      .eq("ip_hash", ip).eq("kind", "pin_signup").gte("at", new Date(Date.now() - 3600_000).toISOString());
    if ((count ?? 0) >= PER_IP_HOUR) return NextResponse.json({ error: "יותר מדי דוכנים בבת אחת. אפשר לנסות שוב בעוד שעה" }, { status: 429 });
  }
  /* שם תפוס: מציעים שמות דומים ופנויים, בלחיצה אחת */
  const taken = async () => {
    const more = [2, 3, 4, 5, 7, 8, 9, ...Array.from({ length: 6 }, () => 10 + Math.floor(Math.random() * 90))].map((n) => `${name.slice(0, 36)} ${n}`);
    const { data: busy } = await db.from("login_names").select("key").in("key", more.map(loginKey));
    const no = new Set((busy ?? []).map((r) => r.key));
    return NextResponse.json({ error: "השם הזה כבר תפוס", field: "name", taken: true, suggestions: [...new Set(more)].filter((m) => !no.has(loginKey(m))).slice(0, 3) }, { status: 409 });
  };
  const { data: used } = await db.from("login_names").select("user_id").eq("key", key).maybeSingle();
  if (used) return taken();

  const { data: created, error } = await db.auth.admin.createUser({
    email: `${randomUUID()}@stall.duchan.app`, password: randomPassword(), email_confirm: true,
  });
  const undo = async () => { if (created?.user) await db.auth.admin.deleteUser(created.user.id); }; // חשבון שנוצר הרגע וריק
  const fail = async (step: string) => {
    console.error("[signup]", step);
    await undo();
    return NextResponse.json({ error: "לא הצלחנו לשמור. אפשר לנסות שוב" }, { status: 500 });
  };
  if (error || !created.user) return fail(error?.message ?? "no user");
  const user_id = created.user.id;
  const { error: nameErr } = await db.from("login_names").insert({ user_id, key, name });
  if (nameErr) {
    if (nameErr.code === "23505") { await undo(); return taken(); } // שניים בחרו אותו שם באותו רגע
    return fail(nameErr.message);
  }
  const { error: passErr } = await db.from("account_pins").insert({ user_id, ...hashPin(cleanPassword(password)) });
  if (passErr) return fail(passErr.message);
  const failed = await openSession(user_id);
  if (failed) return fail(failed);
  await logLoginEvent(req, { phone: name, kind: "pin_signup" });
  return NextResponse.json({ ok: true });
}
