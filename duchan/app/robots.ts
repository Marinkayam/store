import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/**
 * מרינה, 12.2026: "אני צריכה חשיפה בגוגל... ברגע שכותבים בטיקטוק שיקלידו
 * duchan.app, הם צריכים למצוא את זה". דפי השיווק פתוחים לגוגל.
 *
 * הדוכנים עצמם (/s/...) לא חסומים כאן בכוונה: כל דף דוכן מסומן noindex,
 * וגוגל צריך להיכנס אליו כדי לראות את הסימון. חסימה כאן הייתה משאירה את
 * הכתובת בתוצאות, בלי התוכן. אזורים פרטיים חסומים.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/dashboard", "/api/", "/admin", "/activate", "/parent/", "/enter/", "/onboarding", "/login", "/pin", "/join", "/claim", "/diag", "/market", "/test-error"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
