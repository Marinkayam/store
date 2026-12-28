import SiteHeader from "@/app/site-header";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { findStall } from "@/lib/store-code-server";
import { storePath } from "@/lib/short-link";
import { searchStalls } from "@/lib/stall-search";
import { mediaUrl } from "@/lib/media";
import FindForm from "./find-form";
import HomeStall from "@/app/home-stall";

// הדף עצמו גלוי בגוגל ("מחפשים דוכן? duchan.app"), אבל חיפוש עם מילה (?q=) לא
export async function generateMetadata({ searchParams }: { searchParams: Promise<{ q?: string }> }): Promise<Metadata> {
  const { q = "" } = await searchParams;
  return {
    title: "מחפשים דוכן? לפי שם או מילת קוד · duchan.app",
    description: "מחפשים דוכן של חברים? כותבים כאן את שם הדוכן, או את מילת הקוד שראיתם בטיקטוק (מילה וספרה, למשל פיל7).",
    alternates: { canonical: "/find" },
    ...(q.trim() ? { robots: { index: false, follow: false } } : {}),
  };
}

// duchan.app/find?q=פיל7 → הדוכן. גם מהשדה בדף הבית.
// שם דוכן → רשימה של הדוכנים הפתוחים, חוץ ממי שכיבו "שימצאו אותנו בחיפוש" (0085).
// אין רשימה בלי חיפוש, ואין הצעות: אי אפשר סתם לדפדף בדוכנים של ילדים.
export default async function FindPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  if (q.trim()) {
    const slug = await findStall(supabaseAdmin(), q);
    if (slug) redirect(storePath(slug));
  }
  const { hits, more } = q.trim() ? await searchStalls(supabaseAdmin(), q) : { hits: [], more: false };
  const missed = !!q.trim() && !hits.length;
  return (
    <main className="min-h-screen bg-[var(--canvas)] flex flex-col items-center px-gutter pt-0 pb-12 text-center gap-4">
      <div className="self-stretch -mx-gutter sticky top-0 z-30 mb-5"><SiteHeader /></div>
      {!hits.length && <HomeStall name={missed ? "?" : "דוכן"} className="w-full max-w-[260px] block" />}
      <h1 className="text-[24px] font-black leading-tight">{missed ? "לא מצאנו דוכן כזה" : hits.length ? (hits.length === 1 ? "מצאנו דוכן אחד" : more ? "מצאנו הרבה דוכנים" : `מצאנו ${hits.length} דוכנים`) : "מחפשים דוכן?"}</h1>
      {!hits.length && (
        <p className="text-[14.5px] text-[var(--muted)] leading-relaxed max-w-xs" data-testid="find-hint">
          {missed
            ? "אולי הדוכן לא מופיע בחיפוש. אפשר לבקש מהם לינק או מילת קוד: מילה וספרה, למשל פיל7."
            : "כותבים את שם הדוכן, או את מילת הקוד מהסרטון: מילה וספרה, למשל פיל7."}
        </p>
      )}
      <FindForm initial={q} />
      {!!hits.length && (
        <ul className="w-full max-w-sm text-right" data-testid="find-results">
          {hits.map((s) => (
            <li key={s.slug} className="border-t border-[var(--line)]">
              <a href={storePath(s.slug)} rel="nofollow" className="flex items-center gap-3 py-3" data-testid="find-result">
                {s.avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={mediaUrl(s.avatar) ?? ""} alt="" width={48} height={48} className="w-12 h-12 object-cover shrink-0" />
                ) : (
                  <span className="w-12 h-12 shrink-0 grid place-items-center bg-white text-[24px]" aria-hidden>{s.emoji ?? "🛍️"}</span>
                )}
                <span className="flex-1 min-w-0">
                  <span className="block text-[16px] font-bold truncate">{s.name}</span>
                  <span className="block text-[13px] text-[var(--muted)]">{s.products === 1 ? "מוצר אחד" : `${s.products} מוצרים`}</span>
                </span>
                <span className="text-[14px] underline shrink-0">לדוכן</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {more && <p className="text-[14px] text-[var(--muted)] leading-relaxed max-w-xs" data-testid="find-more">יש עוד. כדי למצוא דוכן מסוים, מוסיפים עוד מילה מהשם שלו.</p>}

      {/* מרינה, 12.2026: הבהרה למה יש לדוכן מילה בטיקטוק ואיך מקבלים אחת */}
      <section className="w-full max-w-sm text-right border-t border-[var(--line)] pt-5 mt-3 flex flex-col gap-4" data-testid="find-explain">
        <div>
          <h2 className="text-[16px] font-bold">למה יש לדוכן מילה?</h2>
          <p className="text-[13.5px] text-[var(--muted)] leading-relaxed mt-1">
            בטיקטוק אי אפשר ללחוץ על לינק, אז לכל דוכן יש מילה.
          </p>
        </div>
        <div>
          <h2 className="text-[16px] font-bold">איפה המילה שלי?</h2>
          <ol className="flex flex-col gap-1.5 mt-2 text-[13.5px]" data-testid="find-how">
            {["הדוכן שלי ← לשתף את הדוכן", "לטיקטוק ולאינסטגרם", "מעתיקים לסרטון"].map((t, i) => (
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
