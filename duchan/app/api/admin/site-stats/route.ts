import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SOURCE_LABEL, SOURCES, type Source } from "@/lib/stats";
import { SITE_PAGES } from "@/lib/site-pages";

// GET /api/admin/site-stats?days=1|7|30 — מאיפה מגיעים לאתר, ומי מהם התחיל לבנות. מנהלת בלבד.
export async function GET(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "אין גישה" }, { status: 403 });
  const days = Number(req.nextUrl.searchParams.get("days") ?? 7);
  if (![1, 7, 30].includes(days)) return NextResponse.json({ error: "בקשה לא תקינה" }, { status: 400 });
  const from = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date(Date.now() - (days - 1) * 86_400_000));
  const { data, error } = await supabaseAdmin().from("site_stats").select("page, source, kind, n").gte("day", from).limit(5000);
  if (error) return NextResponse.json({ error: "לא הצלחנו לטעון" }, { status: 500 });
  const rows = data ?? [];
  const sum = (f: (r: (typeof rows)[number]) => boolean) => rows.reduce((s, r) => s + (f(r) ? r.n : 0), 0);
  return NextResponse.json({
    visits: sum((r) => r.kind === "land"),
    builds: sum((r) => r.kind === "build"),
    sources: SOURCES.map((s: Source) => ({ source: s, label: s === "whatsapp_or_direct" ? "הקלידו או וואטסאפ" : SOURCE_LABEL[s], visits: sum((r) => r.kind === "land" && r.source === s), builds: sum((r) => r.kind === "build" && r.source === s) })).filter((s) => s.visits || s.builds).sort((a, b) => b.visits - a.visits),
    pages: Object.entries(SITE_PAGES).map(([page, label]) => ({ page, label, visits: sum((r) => r.kind === "visit" && r.page === page), google: sum((r) => r.kind === "land" && r.page === page && r.source === "google") })).filter((p) => p.visits).sort((a, b) => b.visits - a.visits),
  });
}
