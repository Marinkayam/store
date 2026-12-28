import type { MetadataRoute } from "next";
import { GUIDES } from "@/lib/guides";
import { thumbFile, videoFile, videoOf } from "@/lib/guide-videos";
import { SITE_URL } from "@/lib/site";

/** מדריך עם סרטון: גוגל מקבל גם את הסרטון, כדי שיופיע בחיפוש הסרטונים */
function film(g: (typeof GUIDES)[number]) {
  const v = videoOf(g.slug);
  if (!v) return { lastModified: new Date(g.updated) };
  return { lastModified: new Date(v.at), videos: [{ title: g.h1, thumbnail_loc: `${SITE_URL}${thumbFile(g.slug)}`, description: g.description, content_loc: `${SITE_URL}${videoFile(g.slug)}`, duration: v.seconds, publication_date: v.at, family_friendly: "yes" as const }] };
}

/** רק דפי השיווק. אף דוכן לא נכנס לכאן, לעולם (CLAUDE.md: הדוכנים לא נחשפים לגוגל). */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const page = (path: string, priority: number) => ({ url: `${SITE_URL}${path}`, lastModified: now, changeFrequency: "weekly" as const, priority });
  return [page("/", 1), page("/what", 0.9), page("/story", 0.8), page("/price", 0.7), page("/faq", 0.9), page("/safety", 0.8), page("/find", 0.6), page("/guides", 0.8), ...GUIDES.map((g) => ({ ...page(`/guides/${g.slug}`, 0.8), ...film(g) })), page("/privacy", 0.2), page("/terms", 0.2), page("/accessibility", 0.2)];
}
