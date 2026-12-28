import SiteHeader from "@/app/site-header";
import type { Metadata } from "next";
import { ACTIVATION_PRICE, DEAL_LABEL, FULL_PRICE, FUND_LINE, IS_LAUNCH } from "@/lib/pricing";
import PromoBurst from "../promo-burst";
import { GetsList, PaybackCard, LearnsTable, AnchorTable, SafetyList } from "./sections";
import BackBar from "./back-bar";
import StallHero from "@/app/stall-hero";

export const metadata: Metadata = {
  title: "כמה עולה דוכן ומה מקבלים? · תשלום אחד, בלי עמלה · duchan.app",
  alternates: { canonical: "/price" },
  description: "דוכן אמיתי, לינק לשיתוף, משחק עם מטבעות וחידות, וכל מה שצריך כדי למכור, בתשלום אחד.",
};

/**
 * הדף מדבר לשני קהלים, ולכן הוא מחולק לשניים במפורש — כולל ויזואלית.
 * רוב הדף כללי ולא פונה במפורש לאף צד. יש בו בלוק אחד להורים, על רקע כהה,
 * ורק שם עוברים לגוף שלישי.
 *
 * העיצוב פה לא ממציא שפה חדשה — הוא מושך את אותם רכיבים (GetsList,
 * PaybackCard, LearnsTable, AnchorTable, SafetyList) שמסך ההפעלה /activate
 * כבר משתמש בהם. שני הדפים שמדברים על המחיר חייבים להיראות כמו אותו אתר.
 */
export default function PricePage() {
  return (
    <main className="min-h-screen bg-[var(--canvas)]">
      <SiteHeader />
      <BackBar />
      {/* ── Hero: האיור של הדוכן במקום האייקון (מרינה לא אהבה את האייקון) ── */}
      <section className="border-b border-[var(--line)] bg-white">
        {/* בלי "להדליק את האורות" — מרינה, 11.2026: "עמוס מדי" */}
        <StallHero name="הדוכן שלכם" still />
        <div className="max-w-lg mx-auto px-gutter pt-6 pb-10 text-center">
          <h1 className="t-title text-[1.75rem]">
            דוכן אמיתי משלכם.
            <br />
            תשלום אחד, וזהו.
          </h1>
          <p className="t-sub mt-3">
            בונים בחינם. משלמים רק כשרוצים
            <br />
            לפתוח את הדוכן ולשלוח את הלינק לחברים.
          </p>

          <div className={`mt-6 inline-flex flex-col items-center card px-8 py-5 ${IS_LAUNCH ? "relative overflow-hidden" : ""}`}>
            {IS_LAUNCH && <PromoBurst />}
            {IS_LAUNCH && (
              <div className="relative z-[3] t-small font-bold text-white mb-2 px-3 py-1"
                style={{ background: "var(--wood)" }}>
                <span className="fx-wiggle">🎉</span> {DEAL_LABEL}!
              </div>
            )}
            <div className="relative z-[3] flex items-baseline gap-2">
              <span className={`text-[2.5rem] leading-none font-semibold tracking-[-0.02em] ${IS_LAUNCH ? "fx-pop" : ""}`}>
                ₪{ACTIVATION_PRICE}
              </span>
              {IS_LAUNCH && (
                <span className="t-body text-[var(--faint)] line-through">₪{FULL_PRICE}</span>
              )}
            </div>
            <div className="t-label mt-2">פעם אחת · לתמיד</div>
            {FUND_LINE && <p className="relative z-[3] t-small mt-3 max-w-[30ch] mx-auto leading-relaxed" data-testid="price-fund">{FUND_LINE}</p>}
          </div>

          <div className="flex flex-wrap justify-center gap-2 mt-5">
            {["בלי מנוי חודשי", "בלי עמלה על מכירות", "כל הרווח נשאר בדוכן"].map((t) => (
              <span key={t} className="bg-[var(--cream)] text-[var(--muted)] t-small px-3 py-1.5">
                {t}
              </span>
            ))}
          </div>
        </div>
      </section>

      <div className="max-w-lg mx-auto px-gutter pb-16">
        {/* ── מה מקבלים ── */}
        <h2 className="t-heading mt-12 mb-1.5">מה מקבלים</h2>
        <p className="t-sub mb-6">הכל כלול, והכל נפתח ברגע שהדוכן מתפרסם.</p>
        <GetsList />

        {/* ── ההחזר ── */}
        <div className="mt-10">
          <PaybackCard />
        </div>

        {/* ── בטיחות ── */}
        <h2 className="t-heading mt-12 mb-1.5">איך שומרים על הבטיחות</h2>
        <p className="t-sub mb-5">
          זה לא נוסף אחר כך, ככה זה בנוי מההתחלה.
        </p>
        <SafetyList />

        {/* ── להורים — הבלוק היחיד בגוף שלישי ── */}
        <section className="mt-10 border-[1.5px] border-[var(--line)] bg-white p-5">
          <div className="inline-block bg-[var(--cream)] text-[#6B3F7A] text-[12.5px] font-bold px-3 py-1.5">
            לקרוא עם ההורים
          </div>

          <h2 className="text-[18px] font-bold text-[var(--ink)] mt-3.5">מה באמת לומדים כאן</h2>
          <p className="text-[13px] text-[var(--muted)] leading-relaxed mt-2">
            לכולם יש בבית דברים שהם זבל בשבילם ואוצר בשביל מישהו אחר. דוכן הופך את
            זה לשיעור ראשון ביזמות, כזה שקורה בפועל, לא בתיאוריה.
          </p>

          <div className="mt-4">
            <LearnsTable />
          </div>

          <div className="text-[13.5px] font-bold text-[var(--ink)] mt-5 mb-2.5">
            ₪{ACTIVATION_PRICE} בהשוואה לדברים אחרים
          </div>
          <AnchorTable />
        </section>

        {/* ── CTA ── */}
        <div className="mt-10 text-center">
          <a href="/onboarding" className="btn btn-primary block py-4 text-[15px]">
            קדימה, להקים את הדוכן ←
          </a>
          <p className="text-[12.5px] text-[var(--muted)] mt-3 leading-relaxed">
            בונים קודם, ומשלמים רק כשרוצים לפתוח את הדוכן.
            <br />
            אפשר לראות הכל בלי להתחייב.
          </p>

          <p className="text-[12px] text-[var(--faint)] mt-7">
            <a href="/terms" className="underline">תנאי שימוש</a>
            {" · "}
            <a href="/privacy" className="underline">מדיניות פרטיות</a>
            {" · "}
            <a href="/accessibility" className="underline">נגישות</a>
          </p>
        </div>
      </div>
    </main>
  );
}
