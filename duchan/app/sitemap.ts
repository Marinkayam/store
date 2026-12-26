import type { MetadataRoute } from "next";
import { GUIDES } from "@/lib/guides";
import { SITE_URL } from "@/lib/site";

/** רק דפי השיווק. אף דוכן לא נכנס לכאן, לעולם (CLAUDE.md: הדוכנים לא נחשפים לגוגל). */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const page = (path: string, priority: number) => ({ url: `${SITE_URL}${path}`, lastModified: now, changeFrequency: "weekly" as const, priority });
  return [page("/", 1), page("/what", 0.9), page("/story", 0.8), page("/price", 0.7), page("/faq", 0.9), page("/safety", 0.8), page("/find", 0.6), page("/guides", 0.8), ...GUIDES.map((g) => ({ ...page(`/guides/${g.slug}`, 0.8), lastModified: new Date(g.updated) })), page("/privacy", 0.2), page("/terms", 0.2), page("/accessibility", 0.2)];
}
