import SiteHeader from "@/app/site-header";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import LegalLinks from "@/app/legal-links";
import { GUIDES, GUIDES_PUBLISHED, guideBySlug, type Guide, type GuideSection } from "@/lib/guides";
import Scene from "../scenes";
import IdeaArt from "../ideas-art";
import HomeStall from "@/app/home-stall";
import ClosedStall from "@/app/activate/closed-stall";
import { SITE_URL } from "@/lib/site";
import { captionsFile, thumbFile, videoFile, videoOf, cardFile } from "@/lib/guide-videos";
import VideoCard from "../video-card";
import Player from "./player";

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
    openGraph: { type: "article", title: g.h1, description: g.description, url: `/guides/${g.slug}`, images: [videoOf(g.slug) ? { url: thumbFile(g.slug), width: 1280, height: 720, alt: g.h1 } : { url: `/og/${g.slug}.png`, width: 1200, height: 630, alt: g.h1 }] },
  };
}

export default async function GuidePage({ params }: Props) {
  const g = guideBySlug((await params).slug);
  if (!g) notFound();
  const url = `${SITE_URL}/guides/${g.slug}`, v = videoOf(g.slug), image = `${SITE_URL}${v ? thumbFile(g.slug) : `/og/${g.slug}.png`}`;
  const org = { "@type": "Organization", name: "דוכן", url: SITE_URL };
  const ld = [
    { "@context": "https://schema.org", "@type": "Article", headline: g.h1, description: g.description, inLanguage: "he", datePublished: g.published ?? GUIDES_PUBLISHED, dateModified: g.updated, mainEntityOfPage: url, image, author: org, publisher: org },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "דוכן", item: SITE_URL }, { "@type": "ListItem", position: 2, name: "מדריכים", item: `${SITE_URL}/guides` }, { "@type": "ListItem", position: 3, name: g.h1, item: url }] },
    ...(v ? [{ "@context": "https://schema.org", "@type": "VideoObject", name: g.h1, description: g.description, inLanguage: "he", thumbnailUrl: [image], uploadDate: v.at, duration: `PT${v.seconds}S`, contentUrl: `${SITE_URL}${videoFile(g.slug)}`, transcript: v.says, isFamilyFriendly: true, publisher: org }] : []),
  ];
  return (
    <main className="min-h-screen bg-[var(--canvas)] flex flex-col" data-testid="guide">
      <SiteHeader />
      <article className="flex flex-col">
        <header style={{ background: v ? undefined : g.bg }}>
          <div className="w-full max-w-md mx-auto px-gutter pt-5 pb-7 text-center">
            <nav aria-label="איפה אני" className="text-[13px] text-right">
              <a href="/" className="underline">דוכן</a> · <a href="/guides" className="underline">מדריכים</a>
            </nav>
            {v ? <div className="mt-3"><Player src={videoFile(g.slug)} poster={cardFile(g.slug)} captions={captionsFile(g.slug)} title={g.h1} /></div> : <Scene name={g.hero} className="w-full max-w-[320px] mx-auto mt-2" />}
            <h1 className="text-[29px] font-black leading-tight mt-2 text-balance">{g.h1}</h1>
            <p className="text-[16.5px] leading-relaxed mt-3">{g.intro}</p>
          </div>
        </header>
        {g.sections.map((s, i) => <Section key={s.h} s={s} i={i} stall={g.slug === "for-parents" && i === g.sections.length - 1} />)}
      </article>
      <div style={{ background: g.bg }}>
        <div className="w-full max-w-md mx-auto px-gutter pt-7 pb-8 text-center">
          <HomeStall name="הדוכן שלכם" className="w-full max-w-[250px] mx-auto block" />
          <a href="/" className="btn btn-primary w-full mt-4" data-testid="guide-start">לפתוח דוכן ←</a>
          <p className="text-[13.5px] mt-2">בונים בחינם, מהטלפון. ההורים מאשרים לפני שנפתחים.</p>
        </div>
      </div>
      <section className="w-full max-w-md mx-auto px-gutter pt-7">
        <h2 className="text-[19px] font-black">עוד מדריכים</h2>
        <ul className="mt-3 grid grid-cols-2 gap-3">
          {related(g).map((x) => (
            <li key={x.slug}>
              {videoOf(x.slug) ? <VideoCard g={x} /> : (
                <a href={`/guides/${x.slug}`} className="fx-press block">
                  <span className="block p-2" style={{ background: x.bg }}><Scene name={x.hero} className="w-full" /></span>
                  <span className="block text-[14.5px] font-bold leading-snug mt-1.5">{x.h1}</span>
                </a>
              )}
            </li>
          ))}
        </ul>
        <a href="/guides" className="block text-center text-[15px] underline min-h-11 pt-4">כל המדריכים</a>
      </section>
      <LegalLinks />
      {ld.map((x, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(x) }} />)}
    </main>
  );
}

/** ארבעה מדריכים קרובים, אותו סוג כמו זה (סרטון או קריאה): קודם מאותו נושא, ואז הבאים ברשימה */
function related(g: Guide): Guide[] {
  const i = GUIDES.indexOf(g), film = !!videoOf(g.slug), rest = [...GUIDES.slice(i + 1), ...GUIDES.slice(0, i)].filter((x) => !!videoOf(x.slug) === film);
  return [...rest.filter((x) => x.group === g.group), ...rest.filter((x) => x.group !== g.group)].slice(0, 4);
}

const TINT = ["#F2C9CF", "#F0D795", "#C9CFA4", "#CDB9DA", "#D5DDE8", "#EFCDB4"];
const MARK = { ask: ["?", "#CDB9DA"], no: ["×", "#F2C9CF"], ok: ["✓", "#C9CFA4"] } as const;

/** חלק אחד במדריך: ציור, כותרת, ומשפטים קצרים. המספר מהכותרת הופך לעיגול. */
function Section({ s, i, stall }: { s: GuideSection; i: number; stall: boolean }) {
  const m = s.h.match(/^(\d+)\. (.*)$/);
  const [sign, color] = MARK[s.mark === "ask" || s.mark === "no" ? s.mark : "ok"];
  return (
    <section className={i % 2 ? "bg-white" : ""}>
      <div className="w-full max-w-md mx-auto px-gutter py-7">
        {s.art && <Scene name={s.art} className="w-full max-w-[270px] mx-auto mb-3" />}
        {stall && <div className="max-w-[270px] mx-auto mb-3"><ClosedStall name="הדוכן שלהם" /></div>}
        <h2 className={`text-[22px] font-black leading-tight flex items-center gap-2.5 ${s.art || stall ? "justify-center text-center" : ""}`}>
          {m && <span className="w-9 h-9 shrink-0 rounded-full grid place-items-center text-[18px] border-2 border-[#4A3B2F]" style={{ background: TINT[(Number(m[1]) - 1) % TINT.length] }}>{m[1]}</span>}
          <span className="text-balance">{m ? m[2] : s.h}</span>
        </h2>
        {s.p?.map((t) => <p key={t} className="text-[16.5px] leading-relaxed mt-2.5">{t}</p>)}
        {s.list && s.mark === "ideas" ? (
          <ul className="grid grid-cols-3 gap-x-2.5 gap-y-4 mt-4" data-testid="guide-ideas">
            {s.list.map((t, n) => (
              <li key={t} className="text-center">
                <span className="block aspect-square p-3.5" style={{ background: TINT[(n + i) % TINT.length] }}><IdeaArt name={t} /></span>
                <span className="block text-[14px] font-bold leading-snug mt-1.5 text-balance">{t}</span>
              </li>
            ))}
          </ul>
        ) : s.list && s.mark === "names" ? (
          <ul className="grid grid-cols-2 gap-x-3 gap-y-5 mt-6">
            {s.list.map((t, n) => (
              <li key={t} className="relative text-center text-[17px] font-black py-3 px-2 border-2 border-[#4A3B2F]" style={{ background: TINT[(n + i) % TINT.length] }}>
                <span aria-hidden className="absolute -top-[14px] right-5 w-[2px] h-3 bg-[#4A3B2F]" /><span aria-hidden className="absolute -top-[14px] left-5 w-[2px] h-3 bg-[#4A3B2F]" />
                {t}
              </li>
            ))}
          </ul>
        ) : s.list && s.mark === "chat" ? (
          <ul className="mt-4 flex flex-col gap-4">
            {s.list.map((t) => {
              const [q, a] = t.split("|");
              return (
                <li key={t} className="flex flex-col gap-1.5 text-[16px] leading-snug">
                  {q && <span className="self-start max-w-[82%] bg-[#EFE8DD] px-3.5 py-2.5 rounded-2xl rounded-tr-none">{q}</span>}
                  <span className="self-end max-w-[86%] bg-[#DCF3CF] px-3.5 py-2.5 rounded-2xl rounded-tl-none">{a}</span>
                </li>
              );
            })}
          </ul>
        ) : s.list ? (
          <ul className="mt-4 flex flex-col gap-3">
            {s.list.map((t) => (
              <li key={t} className="flex gap-3 text-[16.5px] leading-snug">
                <span className="w-7 h-7 shrink-0 rounded-full grid place-items-center text-[16px] font-black" style={{ background: color }} aria-hidden>{sign}</span>
                <span className="pt-0.5">{t}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
