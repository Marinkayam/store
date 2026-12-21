/**
 * הכתובת הפומבית של דוכן.
 *
 * צריך אותה למקומות שבהם URL יחסי לא מספיק:
 *   • metadataBase — כדי ש-Next יבנה כתובות מוחלטות לתגיות OpenGraph
 *   • תצוגה מקדימה בוואטסאפ — הכרטיס נבנה בשרת של וואטסאפ, לא בדפדפן,
 *     ולכן כל URL חייב להיות מלא
 *
 * נקבע ב-NEXT_PUBLIC_SITE_URL. אין כאן דומיין קשיח בכוונה: ברירת מחדל שגויה
 * מייצרת כרטיסי שיתוף שמצביעים לדומיין הלא נכון בלי שאף אחד שם לב.
 * ב-Cloudflare Pages נופלים ל-CF_PAGES_URL, שהוא תמיד הכתובת האמיתית של הדיפלוי.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.CF_PAGES_URL ||
  "http://localhost:3000"
).replace(/\/$/, "");

/**
 * דומיינים נוספים שמפנים ל-duchan.app (מרינה, 12.2026: ילדים מקלידים עם
 * טעויות, או "דוכן" בעברית). דומיין נכנס לכאן רק אחרי שנקנה וחובר ב-Vercel;
 * עד אז הרשימה לא עושה כלום. ההפניה ב-middleware.ts, עם אותו נתיב.
 */
export const ALT_HOSTS = new Set([
  "www.duchan.app",
  "xn--7dbesq.app", // דוכן.app
  "xn--7dbesq.co.il", // דוכן.co.il
  "xn--7dbesq.com", // דוכן.com
  "dukhan.app",
  "duhan.app",
  "doochan.app",
  "duchan.co.il",
  "duchanapp.com",
]);

/** כתובת מוחלטת מנתיב יחסי. `absolute("/s/k3m9p")` */
export const absolute = (path: string) =>
  `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;

/**
 * הכתובת שמופיעה בתנאי השימוש ובמדיניות הפרטיות.
 * חייבת להיות תיבה שבאמת נקראת — זו הכתובת שאליה הורה יפנה בבקשת מחיקת נתונים.
 */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "hello@duchan.app";

/**
 * ערוץ יצירת הקשר שמוצג בתנאי השימוש, במדיניות הפרטיות ובהצהרת הנגישות —
 * וואטסאפ ולא מייל, כי זו התיבה שבאמת נבדקת. אותו מספר וברירת מחדל כמו
 * HelpButton, כדי שלא יהיו שני מספרים שונים באתר.
 */
export const CONTACT_WHATSAPP = (process.env.NEXT_PUBLIC_SALES_WHATSAPP || "972545888471").replace(/\D/g, "");
export const contactWhatsappUrl = (msg: string) =>
  `https://wa.me/${CONTACT_WHATSAPP}?text=${encodeURIComponent(msg)}`;

/**
 * התת-דומיין של סקוויש קלאב.
 *
 * אותה אפליקציה ואותו דיפלוי — ה-middleware מזהה את המארח ומפנה פנימה
 * ל-/squish. אותם מסכים נגישים גם ב-duchan.app/squish, וזה מה שמאפשר
 * לפתח ולבדוק לפני שה-DNS בכלל מכוון.
 */
export const SQUISH_HOST = process.env.NEXT_PUBLIC_SQUISH_HOST || "squish.duchan.app";

/**
 * הכתובת הפומבית של Squish. כל עוד התת-דומיין לא מחובר, הקישורים
 * שנשלחות ממשיכים לעבוד דרך הדומיין הראשי.
 */
export const SQUISH_URL = process.env.NEXT_PUBLIC_SQUISH_URL || `${SITE_URL}/squish`;
export const squishAbsolute = (path: string) =>
  `${SQUISH_URL}${path.startsWith("/") ? path : `/${path}`}`;
