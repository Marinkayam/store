import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import SiteBeacon from "@/app/site-beacon";
import { BUILD_PAGE, SITE_PAGES } from "@/lib/site-pages";
import { SITE_URL } from "@/lib/site";
import "./globals.css";
import A11yMenu, { A11Y_BOOT } from "./a11y-menu";
import CookieNote from "./cookie-note";
import PullRefresh from "./pull-refresh";

export const metadata: Metadata = {
  // בלי metadataBase, Next בונה תגיות OpenGraph עם נתיבים יחסיים
  // וואטסאפ לא יודע לפתור אותם — התצוגה המקדימה יוצאת בלי תמונה.
  metadataBase: new URL(SITE_URL),
  /* מרינה, 12.2026: "חשיפה בגוגל". ילדים שראו בטיקטוק "duchan.app" מחפשים
     "דוכן", "duchan", "דוכן אפליקציה" או "חנות לילדים". השם, הכתובת והמילים
     האלה בכותרת ובתיאור. דפים פרטיים ודוכנים מחליפים את זה ומסומנים noindex. */
  title: { default: "דוכן · duchan.app · פותחים חנות קטנה ומוכרים לחברים", template: "%s" },
  description:
    "דוכן (duchan.app): ילדים ובני נוער פותחים חנות קטנה באינטרנט מהטלפון, מעלים מוצרים כמו סקווישים, צמידים, ציורים ועוגיות, ומוכרים לחברים בוואטסאפ ובטיקטוק. בונים בחינם, ההורים מאשרים, וכל הרווח נשאר אצלכם.",
  applicationName: "דוכן",
  keywords: ["דוכן", "duchan", "duchan.app", "דוכן אפליקציה", "חנות לילדים", "חנות אונליין לילדים", "לפתוח חנות", "יזמות לילדים", "למכור סקווישים", "חינוך פיננסי לילדים"],
  openGraph: {
    siteName: "דוכן",
    title: "דוכן · פותחים חנות קטנה ומוכרים לחברים",
    description: "חנות קטנה באינטרנט, של הילדים. מעלים מוצרים מהטלפון, שולחים לינק לחברים, וההזמנות מגיעות לוואטסאפ.",
    locale: "he_IL",
    type: "website",
    images: [{ url: "/og.png?v=2", width: 1200, height: 630, alt: "דוכן · duchan.app · פותחים חנות קטנה ומוכרים לחברים" }],
  },
  twitter: { card: "summary_large_image", title: "דוכן · duchan.app", description: "פותחים חנות קטנה ומוכרים לחברים.", images: ["/og.png?v=2"] },
  formatDetection: { telephone: false },
  /* אימות ב-Google Search Console: מעתיקים את הקוד מהקונסול למשתנה הסביבה
     NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ב-Vercel (בלי שינוי קוד). */
  // ו-Bing: NEXT_PUBLIC_BING_SITE_VERIFICATION (הקוד של msvalidate.01)
  verification: {
    ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } : {}),
    ...(process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION ? { other: { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION } } : {}),
  },
  /* דרך metadata ולא <link> ידני: כך מקטע יכול להחליף אותו (סקוויש, חמ"ל)
     במקום ששני manifest-ים יישבו בדף והדפדפן ייקח את הראשון. */
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  /* בלי maximumScale: חסימת הגדלה בצביטה היא הפרת נגישות (WCAG 1.4.4).
     היא הייתה שם כדי שאייפון לא יעשה זום לבד כשנכנסים לשדה — את זה
     פותרים בשדות של 16px במסכי מגע (globals.css). */
  /* cover: באייפון בלי זה env(safe-area-inset-bottom) הוא 0, וכפתורים
     שיושבים בתחתית המסך נדחסים מתחת לפס הבית ("הכפתור לא נראה טוב").
     שורת הסטטוס למעלה לא מושפעת — status-bar-style הוא default. */
  viewportFit: "cover",
  /* "רק בהיר": הדוכן לא בנוי למצב כהה. כרום ודפדפן סמסונג באנדרואיד
     מכהים אתרים בכוח כשהטלפון במצב כהה, ובדפדפן סמסונג זה השאיר את
     הטקסט שמקלידים כהה על רקע שהוכהה — רואים סמן ומקלדת, מקלידים,
     ולא מופיע כלום ("אי אפשר להקליד"). color-scheme: only light אומר
     לדפדפן לא לגעת בצבעים. */
  colorScheme: "only light",
};

const SITE_PATHS = Object.keys(SITE_PAGES);

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* Heebo לכל האתר — כותרות ותצוגה במשקל 800/700, גוף בטקסט ב-400/500. */}
        <link
          href="https://fonts.googleapis.com/css2?family=Heebo:wght@300;400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
        {/* אייפון מתעלם מ-manifest ומ-SVG כשמוסיפים למסך הבית. בלי
            apple-touch-icon הוא שם צילום מסך מוקטן של הדף במקום אייקון,
            ובלי apple-mobile-web-app-capable הוא פותח בספארי עם הכתובת
            למעלה במקום כאפליקציה. */}
        <link rel="icon" href="/icon.svg?v=2" type="image/svg+xml" />
        <link rel="icon" href="/icon-192.png?v=2" type="image/png" sizes="192x192" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="דוכן" />
        {/* הגדרות הנגישות השמורות — לפני הציור הראשון, בלי קפיצה */}
        <script dangerouslySetInnerHTML={{ __html: A11Y_BOOT }} />
      </head>
      <body>
        {/* דילוג לתוכן — לניווט במקלדת. מוסתר עד שמגיעים אליו בטאב */}
        <a href="#main" className="skip-link">דילוג לתוכן</a>
        <CookieNote />
        <div id="main" tabIndex={-1} className="outline-none">
          {children}
        </div>
        <PullRefresh />
        <A11yMenu />
        {/* Vercel Web Analytics — אותו אירוח, בלי עוגייה ובלי סקריפט
            מדומיין זר. האירועים נשלחים דרך lib/squish-analytics.ts, שמסנן
            כל מה שאינו ברשימה לבנה. */}
        <Analytics />
        <SiteBeacon pages={SITE_PATHS} build={BUILD_PAGE} />
      </body>
    </html>
  );
}
