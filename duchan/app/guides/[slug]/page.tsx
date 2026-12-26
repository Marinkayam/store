import type { Metadata } from "next";
import { notFound } from "next/navigation";
import LegalLinks from "@/app/legal-links";
import { GUIDES, guideBySlug } from "@/lib/guides";
import { SITE_URL } from "@/lib/site";

export const dynamicParams = false;
export const generateStaticParams = () => GUIDES.map((g) => ({ slug: g.slug }));

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const g = guideBySlug((await params).slug);
  if (!g) return {};
  return {
    title: g.title,
    description: g.description,
    alternates: { canonical: `/guides/${g.slug}` },
    openGraph: { type: "article", title: g.h1, description: g.description, url: `/guides/${g.slug}`, images: [{ url: "/og.png", width: 1200, height: 630 }] },
  };
}

export default async function GuidePage({ params }: Props) {
  const g = guideBySlug((await params).slug);
  if (!g) notFound();
  const url = `${SITE_URL}/guides/${g.slug}`;
  const org = { "@type": "Organization", name: "דוכן", url: SITE_URL };
  const ld = [
    { "@context": "https://schema.org", "@type": "Article", headline: g.h1, description: g.description, inLanguage: "he", datePublished: g.updated, dateModified: g.updated, mainEntityOfPage: url, image: `${SITE_URL}/og.png`, author: org, publisher: org },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "דוכן", item: SITE_URL }, { "@type": "ListItem", position: 2, name: "מדריכים", item: `${SITE_URL}/guides` }, { "@type": "ListItem", position: 3, name: g.h1, item: url }] },
  ];
  return (
    <main className="min-h-screen bg-[var(--canvas)] flex flex-col" data-testid="guide">
      <article className="w-full max-w-md mx-auto px-gutter pt-6 flex flex-col">
        <nav aria-label="איפה אני" className="text-[13px] text-[var(--muted)]">
          <a href="/" className="underline">דוכן</a> · <a href="/guides" className="underline">מדריכים</a>
        </nav>
        <h1 className="text-[27px] font-bold leading-tight mt-3">{g.h1}</h1>
        <p className="text-[16px] leading-relaxed mt-3">{g.intro}</p>
        {g.sections.map((s) => (
          <section key={s.h} className="border-t border-[var(--line)] mt-5 pt-4">
            <h2 className="text-[18px] font-bold leading-snug">{s.h}</h2>
            {s.p?.map((t) => <p key={t} className="text-[15.5px] leading-relaxed mt-2">{t}</p>)}
            {s.list && (
              <ul className="list-disc ps-5 mt-2 flex flex-col gap-1.5 text-[15.5px] leading-relaxed">
                {s.list.map((t) => <li key={t}>{t}</li>)}
              </ul>
            )}
          </section>
        ))}
        <a href="/" className="btn btn-primary w-full mt-7" data-testid="guide-start">לפתוח דוכן ←</a>
        <p className="text-[13px] text-[var(--muted)] text-center mt-2">בונים בחינם, מהטלפון. ההורים מאשרים לפני שנפתחים.</p>
        <section className="border-t border-[var(--line)] mt-7 pt-4">
          <h2 className="text-[16px] font-bold">עוד מדריכים</h2>
          <ul className="mt-2 flex flex-col gap-2 text-[15px]">
            {GUIDES.filter((x) => x.slug !== g.slug).map((x) => (
              <li key={x.slug}><a href={`/guides/${x.slug}`} className="underline">{x.h1}</a></li>
            ))}
          </ul>
        </section>
      </article>
      <LegalLinks />
      {ld.map((x, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(x) }} />)}
    </main>
  );
}
