import type { Metadata } from "next";
import LegalLinks from "@/app/legal-links";
import VideoCard from "@/app/guides/video-card";
import { FILMED } from "@/lib/guide-videos";
import World from "./world";

export const metadata: Metadata = {
  title: "בונים דוכן: חנות קטנה באינטרנט לילדים · דוכן",
  description: "בונים דוכן מהטלפון: שם, מוצרים וצבע. שולחים לינק לחברים, ההזמנות מגיעות לוואטסאפ, והכסף כולו שלכם. בונים בחינם, וההורים מאשרים.",
  alternates: { canonical: "/start" },
  /* עד שמרינה מאשרת את הדף: לא בגוגל ולא במפת האתר */
  robots: { index: false, follow: true },
};

const SHOW = ["sell-squishies", "ask-parents", "first-customers"];

export default function StartPage() {
  return (
    <main className="bg-[var(--canvas)]" data-testid="start">
      <World />
      <section className="relative bg-[var(--canvas)] px-gutter pt-10 w-full max-w-5xl mx-auto">
        <h2 className="text-[23px] font-black text-center">רוצים לראות איך עושים?</h2>
        <ul className="grid grid-cols-1 sm:grid-cols-3 gap-x-5 gap-y-7 mt-6">
          {SHOW.map((s) => FILMED.find((g) => g.slug === s)).filter((g) => !!g).map((g) => <li key={g.slug}><VideoCard g={g} /></li>)}
        </ul>
        <p className="text-center mt-6 mb-4"><a href="/guides" className="underline text-[15.5px] inline-flex items-center min-h-11">לכל הסרטונים</a></p>
      </section>
      <LegalLinks />
    </main>
  );
}
