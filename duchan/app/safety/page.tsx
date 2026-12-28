import SiteHeader from "@/app/site-header";
import type { Metadata } from "next";
import LegalLinks from "@/app/legal-links";
import { SafetyArt } from "@/app/dashboard/safety-tips";
import { SAFETY_TIPS, SITE_SAFETY, WHO_SEES } from "@/lib/safety";

export const metadata: Metadata = {
  title: "בטיחות בדוכן · כללים לילדים והסבר להורים · duchan.app",
  description: "שישה כללי בטיחות לילדים שמוכרים, מה רואים בדוכן ומה לא, איך מגיעים אליו, ומה עושים אם משהו מרגיש לא בסדר. ברור ובעמוד אחד.",
  alternates: { canonical: "/safety" },
};

/** כל הבטיחות בעמוד אחד: לילדים, להורים, ומה עושים כשקורה משהו (lib/safety.ts) */
export default function SafetyPage() {
  const help = (process.env.NEXT_PUBLIC_SALES_WHATSAPP || "972545888471").replace(/\D/g, "");
  return (
    <main className="min-h-screen bg-[var(--canvas)] flex flex-col" data-testid="safety-page">
      <SiteHeader />
      <div className="w-full max-w-md mx-auto px-gutter pt-8 flex flex-col">
        <SafetyArt size={170} className="self-center" />
        <h1 className="text-[28px] font-bold leading-tight text-center mt-2">בטיחות בדוכן</h1>
        <nav className="flex justify-center flex-wrap gap-x-4 gap-y-1 text-[14.5px] mt-2" aria-label="בעמוד הזה">
          <a href="#kids" className="underline">לילדים</a>
          <a href="#parents" className="underline">להורים</a>
          <a href="#help" className="underline">קרה משהו?</a>
        </nav>

        <section id="kids" className="mt-7 scroll-mt-4" data-testid="safety-kids">
          <h2 className="text-[20px] font-bold">שישה כללים לילדים</h2>
          <ol className="mt-2">
            {SAFETY_TIPS.map((t, i) => (
              <li key={t.title} className="border-t border-[var(--line)] py-3.5 flex gap-3">
                <span className="w-7 h-7 shrink-0 grid place-items-center bg-[var(--ink)] text-white text-[14px] font-bold" aria-hidden>{i + 1}</span>
                <span className="min-w-0">
                  <b className="block text-[16px] leading-snug">{t.title}</b>
                  <span className="block text-[14.5px] text-[var(--muted)] leading-relaxed mt-0.5">{t.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section id="parents" className="mt-7 scroll-mt-4" data-testid="safety-parents">
          <h2 className="text-[20px] font-bold">להורים: מי רואה מה</h2>
          {WHO_SEES.map((g) => (
            <div key={g.title} className="border-t border-[var(--line)] mt-3 pt-3">
              <h3 className="text-[16px] font-bold">{g.title}</h3>
              <ul className="list-disc ps-5 mt-1.5 flex flex-col gap-1 text-[15px] leading-relaxed">
                {g.items.map((t) => <li key={t}>{t}</li>)}
              </ul>
            </div>
          ))}
          <h2 className="text-[20px] font-bold mt-7">מה אנחנו עושים</h2>
          <dl className="mt-2">
            {SITE_SAFETY.map((s) => (
              <div key={s.title} className="border-t border-[var(--line)] py-3">
                <dt className="text-[16px] font-bold leading-snug">{s.title}</dt>
                <dd className="text-[14.5px] text-[var(--muted)] leading-relaxed mt-0.5">{s.body}</dd>
              </div>
            ))}
          </dl>
          <p className="text-[14.5px] leading-relaxed border-t border-[var(--line)] pt-3">
            מה שאנחנו לא יכולים לעשות: לבדוק מי הקונה. לכן חשוב לסכם עם הילדים את ששת הכללים לפני ההזמנה הראשונה.
          </p>
        </section>

        <section id="help" className="mt-7 scroll-mt-4" data-testid="safety-help">
          <h2 className="text-[20px] font-bold">קרה משהו?</h2>
          <ol className="list-decimal ps-5 mt-2 flex flex-col gap-1.5 text-[15.5px] leading-relaxed">
            <li>מפסיקים לענות, ולא מוחקים את ההודעות.</li>
            <li>מספרים להורה או למבוגר שסומכים עליו.</li>
            <li>כותבים לנו. אפשר לסגור דוכן או להסתיר אותו.</li>
          </ol>
          <a href={`https://wa.me/${help}?text=${encodeURIComponent("היי, צריך עזרה בעניין בטיחות בדוכן.")}`} target="_blank" rel="noreferrer" className="btn btn-primary w-full mt-4" data-testid="safety-write">לכתוב לנו בוואטסאפ</a>
          <p className="text-[14.5px] leading-relaxed mt-3">
            פגיעה או איום ברשת? מתקשרים ל-<a href="tel:105" className="underline font-bold">105</a>, המוקד הארצי להגנה על ילדים ברשת. בסכנה מיידית מתקשרים למשטרה, <a href="tel:100" className="underline font-bold">100</a>.
          </p>
        </section>
      </div>
      <LegalLinks />
    </main>
  );
}
