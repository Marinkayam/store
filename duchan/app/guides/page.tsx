import type { Metadata } from "next";
import HomeStall from "@/app/home-stall";
import LegalLinks from "@/app/legal-links";
import { GROUPS, GUIDES, type GuideGroup } from "@/lib/guides";
import Scene from "./scenes";

export const metadata: Metadata = {
  title: "מדריכים לילדים שמוכרים · רעיונות, מחיר ובטיחות · דוכן",
  description: "מדריכים קצרים לילדים ולהורים: מה אפשר למכור, איך מוכרים סקווישים, איך קובעים מחיר, איך פותחים עסק קטן ואיך שומרים על בטיחות.",
  alternates: { canonical: "/guides" },
};

export default function GuidesPage() {
  return (
    <main className="min-h-screen bg-[var(--canvas)] flex flex-col" data-testid="guides">
      <div className="w-full max-w-md mx-auto px-gutter pt-8 flex flex-col gap-7">
        <a href="/" className="self-center w-[180px] block" aria-label="לדף הבית של דוכן">
          <HomeStall name="דוכן" className="w-full block" />
        </a>
        <h1 className="text-[26px] font-bold leading-tight text-center">מדריכים למוכרים צעירים</h1>
        {(Object.keys(GROUPS) as GuideGroup[]).map((k) => (
          <section key={k} aria-labelledby={`g-${k}`}>
            <h2 id={`g-${k}`} className="text-[20px] font-black mb-3">{GROUPS[k]}</h2>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-5">
              {GUIDES.filter((g) => g.group === k).map((g) => (
                <li key={g.slug}>
                  <a href={`/guides/${g.slug}`} className="fx-press block" data-testid="guide-link">
                    <span className="block p-2.5" style={{ background: g.bg }}><Scene name={g.hero} className="w-full" /></span>
                    <span className="block text-[15.5px] font-bold leading-snug mt-2">{g.h1}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <a href="/" className="btn btn-primary w-full">לפתוח דוכן ←</a>
      </div>
      <LegalLinks />
    </main>
  );
}
