import type { Metadata } from "next";
import HomeStall from "@/app/home-stall";
import LegalLinks from "@/app/legal-links";
import { GROUPS, type GuideGroup } from "@/lib/guides";
import { FILMED, TO_READ, thumbFile } from "@/lib/guide-videos";
import { SITE_URL } from "@/lib/site";
import Scene from "./scenes";
import Shelf from "./shelf";
import VideoCard from "./video-card";

export const metadata: Metadata = {
  title: "מדריכים בסרטונים לילדים שמוכרים · דוכן",
  description: "סרטונים קצרים לילדים: איך מוכרים סקווישים, צמידים, עוגיות ולימונדה, איך מצלמים מוצר, איך מביאים קונים ואיך מבקשים מההורים. חצי דקה כל אחד.",
  alternates: { canonical: "/guides" },
  openGraph: { title: "מדריכים בסרטונים", description: "חצי דקה, ויודעים איך", url: "/guides", images: [{ url: thumbFile(FILMED[0].slug), width: 1280, height: 720, alt: FILMED[0].h1 }] },
};

/**
 * מקום אחד לכל המדריכים. מרינה, 28.12.2026: "כמו ביוטיוב, שרואים מה זה, בצורה מסודרת".
 * מתוך שלוש אפשרויות היא בחרה: כל סרטון הוא דוכן, השחקן מאחורי הדלפק והשם על השלט.
 */
export default function GuidesPage() {
  const list = { "@context": "https://schema.org", "@type": "ItemList", name: "מדריכים בסרטונים", itemListElement: FILMED.map((g, i) => ({ "@type": "ListItem", position: i + 1, name: g.h1, url: `${SITE_URL}/guides/${g.slug}` })) };
  const groups = (Object.keys(GROUPS) as GuideGroup[]).filter((k) => FILMED.some((g) => g.group === k)).map((k) => ({ key: k, label: GROUPS[k] }));
  return (
    <main className="min-h-screen bg-[var(--canvas)] flex flex-col" data-testid="guides">
      <div className="w-full max-w-md sm:max-w-5xl mx-auto px-gutter pt-6">
        <a href="/" className="text-[14px] underline inline-flex items-center min-h-11">דוכן</a>
        <h1 className="text-[29px] font-black leading-tight text-center">מדריכים בסרטונים</h1>
        <p className="text-[16.5px] text-center text-[var(--muted)] mt-1.5 mb-5">חצי דקה, ויודעים איך</p>
        <Shelf groups={groups} items={FILMED.map((g, i) => ({ slug: g.slug, group: g.group, card: <VideoCard g={g} first={i < 2} /> }))} />
        <section aria-labelledby="g-read" className="mt-11">
          <h2 id="g-read" className="text-[21px] font-black mb-4 text-center">ויש גם מדריכים לקריאה</h2>
          <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-3 gap-y-5">
            {TO_READ.map((g) => (
              <li key={g.slug}>
                <a href={`/guides/${g.slug}`} className="fx-press block" data-testid="guide-link">
                  <span className="block p-2.5" style={{ background: g.bg }}><Scene name={g.hero} className="w-full" /></span>
                  <span className="block text-[15px] font-bold leading-snug mt-2">{g.h1}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
        <div className="max-w-sm mx-auto text-center mt-11 mb-4">
          <HomeStall name="הדוכן שלכם" className="w-full max-w-[230px] mx-auto block" />
          <a href="/" className="btn btn-primary w-full mt-4" data-testid="guides-start">לפתוח דוכן ←</a>
        </div>
      </div>
      <LegalLinks />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(list) }} />
    </main>
  );
}
