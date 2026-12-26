import { randomInt } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { hashPin, phonesOf } from "@/lib/pin";

// POST /api/admin/pin-reset { storeId } — שכחו את הסיסמה ואין לדוכן מספר
// טלפון, אז אין לאן לשלוח קוד או קישור. מחזיר סיסמה חדשה פעם אחת, כדי לשלוח להם.
export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "אין הרשאה" }, { status: 403 });
  const body = await req.json().catch(() => null);
  const db = supabaseAdmin();
  const { data: st } = await db.from("stores").select("id, owner_id").eq("id", String(body?.storeId ?? "")).maybeSingle();
  if (!st?.owner_id) return NextResponse.json({ error: "הדוכן לא נמצא" }, { status: 404 });
  if ((await phonesOf(st.owner_id as string)).length) return NextResponse.json({ error: "לדוכן יש מספר. שולחים קישור כניסה" }, { status: 400 });
  const { data: ln } = await db.from("login_names").select("name").eq("user_id", st.owner_id).maybeSingle();
  if (!ln) return NextResponse.json({ error: "אין לדוכן הזה שם כניסה" }, { status: 400 });
  const pin = String(randomInt(100_000, 1_000_000));
  const { error } = await db.from("account_pins").upsert({ user_id: st.owner_id, ...hashPin(pin), fails: 0, fails_total: 0, locked_until: null, updated_at: new Date().toISOString() });
  if (error) return NextResponse.json({ error: "לא הצלחנו לאפס" }, { status: 500 });
  return NextResponse.json({ name: ln.name, password: pin });
}
