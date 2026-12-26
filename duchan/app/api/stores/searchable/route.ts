import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { canManage } from "@/lib/team";

// POST /api/stores/searchable { storeId, on, parents } — להופיע בחיפוש דוכנים לפי שם (0084).
// להדליק אפשר רק עם סימון שההורים יודעים. לכבות אפשר תמיד.
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { storeId?: unknown; on?: unknown; parents?: unknown } | null;
  if (typeof b?.storeId !== "string" || typeof b.on !== "boolean") return NextResponse.json({ error: "בקשה לא תקינה" }, { status: 400 });
  const supa = await supabaseServer();
  const { data: { user } } = await supa.auth.getUser();
  if (!user) return NextResponse.json({ error: "לא מחוברים" }, { status: 401 });
  const db = supabaseAdmin();
  if (!(await canManage(db, b.storeId, user.id))) return NextResponse.json({ error: "אין גישה" }, { status: 403 });
  if (b.on && b.parents !== true) return NextResponse.json({ error: "צריך לסמן שההורים יודעים ומסכימים" }, { status: 400 });
  const { error } = await db.from("stores").update({ searchable: b.on }).eq("id", b.storeId);
  if (error) return NextResponse.json({ error: "לא נשמר. אפשר לנסות שוב" }, { status: 500 });
  return NextResponse.json({ ok: true, on: b.on });
}
