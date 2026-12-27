import type { Metadata } from "next";
import HomeStall from "@/app/home-stall";
import LegalLinks from "@/app/legal-links";
import { GUIDES } from "@/lib/guides";
import Scene from "./scenes";

export const metadata: Metadata = {
  title: "מדריכים לילדים שמוכרים · רעיונות, מחיר ובטיחות · דוכן",
  description: "מדריכים קצרים לילדים ולהורים: מה אפשר למכור, איך מוכרים סקווישים, איך קובעים מחיר, איך פותחים עסק קטן ואיך שומרים על בטיחות.",
  alternates: { canonical: "/guides" },
};

export default function GuidesPage() {
  return (
    <main className="min-h-screen bg-[var(--canvas)] flex flex-col" data-testid="guides">
      <div className="w-full max-w-md mx-auto px-gutter pt-8 flex flex-col gap-5">
        <a href="/" className="self-center w-[180px] block" aria-label="לדף הבית של דוכן">
          <HomeStall name="דוכן" className="w-full block" />
        </a>
        <h1 className="text-[26px] font-bold leading-tight text-center">מדריכים למוכרים צעירים</h1>
        <ul className="flex flex-col gap-6">
          {GUIDES.map((g) => (
            <li key={g.slug}>
              <a href={`/guides/${g.slug}`} className="fx-press block" data-testid="guide-link">
                <span className="block px-6 py-3" style={{ background: g.bg }}><Scene name={g.hero} className="w-full max-w-[250px] mx-auto" /></span>
                <span className="block text-[19px] font-black leading-snug mt-2.5">{g.h1}</span>
                <span className="block text-[14.5px] text-[var(--muted)] mt-0.5">{g.short}</span>
              </a>
            </li>
          ))}
        </ul>
        <a href="/" className="btn btn-primary w-full">לפתוח דוכן ←</a>
      </div>
      <LegalLinks />
    </main>
  );
}
