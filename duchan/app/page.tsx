import HelpButton from "./help-button";
import LegalLinks from "./legal-links";
import VideoCard from "./guides/video-card";
import World from "./start/world";
import { FILMED } from "@/lib/guide-videos";

/**
 * דף הבית: יום אחד בדוכן (app/start/world.tsx). מרינה, 28.12.2026: "תשים אותו במקום דף
 * הבית". קודם היה כאן איור, משפט וכפתור.
 *
 * מה שהיה בדף הקודם ונשאר: שדה מילת הקוד בראש הדף (הרילים שולחים לכאן בדיוק בשבילו),
 * כניסה, "לדוכן שלי" למי שמחוברים, "הגעתם מ...", והנתונים לגוגל. החלון "רגע לפני שפותחים"
 * ירד: הדף עצמו מסביר עכשיו מה זה דוכן.
 */
const SHOW = ["sell-squishies", "ask-parents", "first-customers"];

export default function HomePage() {
  return (
    <main className="bg-[var(--canvas)]" data-testid="start">
      <World />
      <section className="relative bg-[var(--canvas)] px-gutter pt-10 w-full max-w-5xl mx-auto">
        <h2 className="text-[23px] font-black text-center">רוצים לראות איך עושים?</h2>
        <ul className="grid grid-cols-1 sm:grid-cols-3 gap-x-5 gap-y-7 mt-6">
          {SHOW.map((s) => FILMED.find((g) => g.slug === s)).filter((g) => !!g).map((g) => <li key={g.slug}><VideoCard g={g} /></li>)}
        </ul>
        <nav aria-label="עוד על דוכן" className="flex justify-center flex-wrap gap-x-6 mt-6 text-[15.5px]">
          <a href="/guides" className="underline inline-flex items-center min-h-11" data-testid="home-guides">לכל הסרטונים</a>
          <a href="/what" className="underline inline-flex items-center min-h-11" data-testid="home-what-is">מה זה דוכן?</a>
          <a href="/story" className="underline inline-flex items-center min-h-11">להורים</a>
        </nav>
        <HelpButton inline context="פתיחת דוכן" />
      </section>
      {/* לגוגל ולמי שמחפש "duchan" (מרינה, 12.2026): שם, כתובת ומה זה, בשורה אחת */}
      <p className="text-center text-[11.5px] text-[var(--faint)] pt-6 px-gutter" data-testid="home-seo-line">
        <span dir="ltr">duchan.app</span> · דוכן: חנות קטנה באינטרנט לילדים ולבני נוער
      </p>
      <LegalLinks className="!mt-0 !pt-2" />
      <script
        type="application/ld+json"
        // מה זה האתר, בשפה שגוגל מבין: שם, שמות נוספים שמחפשים, וחיפוש דוכן לפי מילת קוד
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "WebSite",
                name: "דוכן",
                alternateName: ["duchan", "duchan.app", "דוכן.app", "דוכן אפליקציה"],
                url: "https://duchan.app/",
                inLanguage: "he",
                description: "ילדים ובני נוער פותחים חנות קטנה באינטרנט מהטלפון ומוכרים לחברים.",
              },
              {
                "@type": "Organization",
                name: "דוכן",
                alternateName: "duchan",
                url: "https://duchan.app/",
                logo: "https://duchan.app/icon-512.png?v=2",
              },
            ],
          }),
        }}
      />
    </main>
  );
}
