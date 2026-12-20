import { notFound, redirect } from "next/navigation";
import { SHORT_CODE, SHORT_RESERVED, storePath } from "@/lib/short-link";
import { parseCode } from "@/lib/store-code";
import { findStall } from "@/lib/store-code-server";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * הלינק הקצר: duchan.app/qkubk → /s/qkubk. בלי שאילתה למסד — /s/ כבר יודע
 * להציג "הדוכן סגור" לדוכן שלא קיים. כל מה שלא נראה כמו slug — 404 רגיל.
 */
export default async function ShortLink({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const c = code.toLowerCase();
  if (SHORT_CODE.test(c) && !SHORT_RESERVED.has(c)) redirect(`/s/${c}`);
  // מילת קוד בכתובת: duchan.app/ינשוף-תות-7 (lib/store-code.ts)
  if (parseCode(code)) {
    const slug = await findStall(supabaseAdmin(), code);
    if (slug) redirect(storePath(slug));
    redirect(`/find?q=${encodeURIComponent(decodeURIComponent(code).replace(/[-_]+/g, " "))}`);
  }
  notFound();
}
