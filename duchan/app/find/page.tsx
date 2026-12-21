import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { findStall } from "@/lib/store-code-server";
import { storePath } from "@/lib/short-link";
import FindForm from "./find-form";
import HomeStall from "@/app/home-stall";

// הדף עצמו גלוי בגוגל ("מחפשים דוכן? duchan.app"), אבל חיפוש עם מילה (?q=) לא
export async function generateMetadata({ searchParams }: { searchParams: Promise<{ q?: string }> }): Promise<Metadata> {
  const { q = "" } = await searchParams;
  return {
    title: "מחפשים דוכן? כותבים את מילת הקוד · duchan.app",
    description: "ראיתם דוכן בטיקטוק? כותבים כאן את מילת הקוד שלו (מילה ומספר, למשל פיל274) ומגיעים ישר לדוכן.",
    alternates: { canonical: "/find" },
    ...(q.trim() ? { robots: { index: false, follow: false } } : {}),
  };
}

// duchan.app/find?q=פיל274 → הדוכן. גם מהשדה בדף הבית.
// לא מציגים רשימה ולא הצעות: רק מילת קוד מדויקת מגיעה לדוכן.
export default async function FindPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  if (q.trim()) {
    const slug = await findStall(supabaseAdmin(), q);
    if (slug) redirect(storePath(slug));
  }
  const missed = !!q.trim();
  return (
    <main className="min-h-screen bg-[var(--canvas)] flex flex-col items-center px-gutter pt-10 pb-12 text-center gap-4">
      <HomeStall name={missed ? "?" : "דוכן"} className="w-full max-w-[260px] block" />
      <h1 className="text-[24px] font-black leading-tight">{missed ? "לא מצאנו דוכן כזה" : "מחפשים דוכן?"}</h1>
      <p className="text-[14.5px] text-[var(--muted)] leading-relaxed max-w-xs" data-testid="find-hint">
        {missed
          ? "כדאי לבדוק את מילת הקוד בסרטון: מילה ומספר, למשל פיל274."
          : "כותבים את מילת הקוד מהסרטון: מילה ומספר, למשל פיל274."}
      </p>
      <FindForm initial={q} />
      <a href="/" className="t-small underline mt-2">לדף הבית</a>
    </main>
  );
}
