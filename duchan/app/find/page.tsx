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

      {/* מרינה, 12.2026: הבהרה למה יש לדוכן מילה בטיקטוק ואיך מקבלים אחת */}
      <section className="w-full max-w-sm text-right border-t border-[var(--line)] pt-5 mt-3 flex flex-col gap-4" data-testid="find-explain">
        <div>
          <h2 className="text-[16px] font-bold">למה יש לדוכן מילה?</h2>
          <p className="text-[13.5px] text-[var(--muted)] leading-relaxed mt-1">
            בטיקטוק אי אפשר ללחוץ על לינק בסרטון. לכן לכל דוכן יש מילת קוד קלה, מילה ומספר. אומרים אותה בסרטון או כותבים אותה, ומי שכותב אותה כאן מגיע ישר לדוכן.
          </p>
        </div>
        <div>
          <h2 className="text-[16px] font-bold">יש לכם דוכן? ככה מקבלים מילה</h2>
          <ol className="flex flex-col gap-1.5 mt-2 text-[13.5px]" data-testid="find-how">
            {["נכנסים לאפליקציה של הדוכן", "הדוכן שלי ← לטיקטוק ולאינסטגרם", "המילה כבר מחכה שם. לוחצים 'להעתיק לתיאור הסרטון'"].map((t, i) => (
              <li key={i} className="flex items-center gap-2.5">
                <span className="w-6 h-6 shrink-0 flex items-center justify-center bg-[var(--ink)] text-white text-[12px] font-bold">{i + 1}</span>
                {t}
              </li>
            ))}
          </ol>
          <p className="text-[12.5px] text-[var(--muted)] mt-2">אין עדיין דוכן? <a href="/" className="underline">פותחים דוכן בחינם</a></p>
        </div>
      </section>

      <a href="/" className="t-small underline mt-2">לדף הבית</a>
    </main>
  );
}
