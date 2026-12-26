import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isSource } from "@/lib/stats";
import { BUILD_PAGE, SITE_PAGES } from "@/lib/site-pages";

// POST /api/visit { page, src, land } — מונה כניסות לדפי השיווק (0083). בלי שום פרט שמזהה.
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { page?: unknown; src?: unknown; land?: unknown } | null;
  const page = typeof b?.page === "string" ? b.page : "";
  const build = page === BUILD_PAGE;
  if (!build && !Object.hasOwn(SITE_PAGES, page)) return NextResponse.json({ ok: false }, { status: 400 });
  if (/bot|crawl|spider|slurp|lighthouse/i.test(req.headers.get("user-agent") ?? "")) return NextResponse.json({ ok: true });
  const src = isSource(b?.src) ? b.src : "other";
  const db = supabaseAdmin();
  const bump = (kind: string) => db.rpc("bump_site_stat", { p_page: page, p_source: src, p_kind: kind });
  const res = await Promise.all(build ? [bump("build")] : b?.land === true ? [bump("visit"), bump("land")] : [bump("visit")]);
  for (const r of res) if (r.error) console.error("[visit]", r.error.message);
  return NextResponse.json({ ok: true });
}
