import { GUIDES, type Guide } from "./guides";
import data from "./guide-videos.json";

/**
 * הסרטונים של המדריכים. מרינה, 28.12.2026: "אני צריכה מקום אחד מרכזי שיש בו את כל
 * המדריכים, ונוסיף את זה כל יום... כל פעם שחקן אחר".
 *
 * הנתונים נכתבים לבד: social/videos/toon/publish.mjs (סרטון וכתוביות) ו-thumbs.mjs (התמונה).
 * at = מתי עלה, says = מה אומרים בסרטון (לגוגל ולמי שלא שומעים).
 */
export type GuideVideo = { seconds: number; at: string; actor: string; says: string };
const VIDEOS = data as Record<string, GuideVideo>;

export const videoOf = (slug: string): GuideVideo | null => VIDEOS[slug] ?? null;
export const videoFile = (slug: string) => `/videos/guides/${slug}.mp4`;
export const captionsFile = (slug: string) => `/videos/guides/${slug}.vtt`;
/** התמונה בדף: עם כפתור ואורך. thumbFile: בלי, לגוגל ולוואטסאפ */
export const cardFile = (slug: string) => `/videos/guides/${slug}.jpg`;
export const thumbFile = (slug: string) => `/videos/guides/${slug}-og.jpg`;

/** מדריכים עם סרטון, החדש ראשון */
export const FILMED: Guide[] = GUIDES.filter((g) => VIDEOS[g.slug]).sort((a, b) => VIDEOS[b.slug].at.localeCompare(VIDEOS[a.slug].at));
export const TO_READ: Guide[] = GUIDES.filter((g) => !VIDEOS[g.slug]);

/** 95 → "דקה ו-35 שניות" */
export function spokenLength(n: number): string {
  const m = Math.floor(n / 60), s = n % 60;
  return [m ? (m === 1 ? "דקה" : `${m} דקות`) : "", s ? `${s} שניות` : ""].filter(Boolean).join(" ו-");
}
