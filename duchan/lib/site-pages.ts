import { GUIDES } from "@/lib/guides";

/** הדפים שנספרים ב-site_stats (0083), והשם שלהם בחמ"ל. רשימה סגורה: כל נתיב אחר לא נספר. */
export const SITE_PAGES: Record<string, string> = {
  "/": "דף הבית", "/start": "דף נחיתה", "/what": "מה זה דוכן?", "/story": "להורים", "/price": "מה מקבלים", "/faq": "שאלות נפוצות", "/safety": "בטיחות", "/find": "מחפשים דוכן", "/guides": "מדריכים",
  ...Object.fromEntries(GUIDES.map((g) => [`/guides/${g.slug}`, g.h1])),
};
/** הגיעו לכאן = התחילו לבנות דוכן */
export const BUILD_PAGE = "/onboarding";
