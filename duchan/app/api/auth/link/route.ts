import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { openSession } from "@/lib/open-session";
import { readLinkToken } from "@/lib/link-token";

// POST /api/auth/link { token } — "כן, גם הדוכן השני שלי": מחברים את שני החשבונות (0088)
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const pair = readLinkToken(String(body?.token ?? ""));
  const { data: { user } } = await (await supabaseServer()).auth.getUser();
  if (!pair || user?.id !== pair.from) return NextResponse.json({ error: "עבר יותר מדי זמן. אפשר לרענן ולנסות שוב" }, { status: 403 });
  const { error } = await supabaseAdmin().rpc("link_accounts", { p_from: pair.from, p_to: pair.to });
  if (error) {
    console.error("[link]", error.message);
    return NextResponse.json({ error: "לא הצלחנו לחבר. אפשר לנסות שוב" }, { status: 500 });
  }
  const failed = await openSession(pair.to);
  return failed ? NextResponse.json({ error: "הדוכנים חוברו. נכנסים שוב עם השם והסיסמה" }, { status: 500 }) : NextResponse.json({ ok: true });
}
