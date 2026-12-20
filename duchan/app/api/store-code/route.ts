import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { canManage } from "@/lib/team";
import { getOrCreateCode } from "@/lib/store-code-server";

// GET  /api/store-code?storeId= — מילת הקוד של הדוכן (נוצרת בפעם הראשונה)
// POST /api/store-code { storeId } — מילת קוד חדשה (הישנה מפסיקה לעבוד)
async function guard(storeId: string) {
  const supa = await supabaseServer();
  const { data: { user } } = await supa.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "צריך להתחבר" }, { status: 401 }) };
  const db = supabaseAdmin();
  if (!storeId || !(await canManage(db, storeId, user.id))) {
    return { error: NextResponse.json({ error: "אין לכם גישה לדוכן הזה" }, { status: 403 }) };
  }
  return { db };
}

export async function GET(req: NextRequest) {
  const storeId = req.nextUrl.searchParams.get("storeId") ?? "";
  const g = await guard(storeId);
  if (g.error) return g.error;
  const code = await getOrCreateCode(g.db, storeId);
  if (!code) return NextResponse.json({ error: "לא הצלחנו להכין מילת קוד" }, { status: 500 });
  return NextResponse.json({ code });
}

export async function POST(req: NextRequest) {
  const { storeId } = await req.json().catch(() => ({ storeId: "" }));
  const g = await guard(String(storeId ?? ""));
  if (g.error) return g.error;
  const code = await getOrCreateCode(g.db, String(storeId), true);
  if (!code) return NextResponse.json({ error: "לא הצלחנו להחליף" }, { status: 500 });
  return NextResponse.json({ code });
}
