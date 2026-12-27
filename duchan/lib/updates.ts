/**
 * "חדש בדוכן" — מה השתנה, בשפה של ילדים.
 *
 * מרינה, 12.2026: "שידעו מה השתנה, שלא כל פעם שאנחנו עושים שינויים פתאום לקוחות
 * לא מבינים מאיפה זה בא... סוג של פופ-אפ שאפשר לדלג או לסגור, שמלמד אותם מה,
 * איך, כמה ולמה".
 *
 * **כל שינוי שהמוכרים רואים מקבל כאן פריט, באותו קומיט** (החדש למעלה):
 *   id    — קבוע לתמיד. לפיו זוכרים מה כבר ראו.
 *   at    — מתי עלה. דוכן שנפתח אחרי זה לא רואה את הפריט: מבחינתו ככה זה תמיד היה.
 *   title — מה חדש, עד חמש מילים.
 *   what  — משפט אחד קצר. מספרים אם יש (כמה עולה, כמה מותר).
 *   why   — למה עשינו את זה. מה הפריע קודם.
 *   where — הדרך לשם, צעד אחר צעד.
 *   art   — הציור (app/dashboard/update-card.tsx).
 *
 * בחלון קופצים לכל היותר MAX_CARDS. כל השאר ב"הדוכן שלי" ← "מה חדש בדוכן".
 */
export type UpdateArt = "delivery" | "pin" | "word" | "stickers" | "photos" | "search" | "week";
export type Update = { id: string; at: string; title: string; what: string; why: string; where: string[]; href: string; art: UpdateArt };

export const MAX_CARDS = 4;

export const UPDATES: Update[] = [
  {
    id: "week", at: "2026-12-27T12:30:00Z", art: "week",
    title: "מבצעי השבוע",
    what: "בוחרים מוצרים ומחיר מיוחד, והם מופיעים בראש הדוכן. מדליקים ומכבים בלחיצה.",
    why: "כדי שיהיה קל לעשות מבצע לכמה מוצרים ביחד.",
    where: ["מוצרים", "מבצעי השבוע"], href: "/dashboard/week",
  },
  {
    id: "password", at: "2026-12-26T20:24:00Z", art: "pin",
    title: "נכנסים עם שם וסיסמה",
    what: "בוחרים סיסמה, ונכנסים איתה מכל טלפון.",
    why: "כי ההודעה עם הקוד לא תמיד מגיעה.",
    where: ["הדוכן שלי", "סיסמה וכניסה"], href: "/pin?next=/dashboard",
  },
  {
    id: "search-all", at: "2026-12-26T17:45:00Z", art: "search",
    title: "מוצאים אתכם לפי השם",
    what: "חברים כותבים את שם הדוכן באתר duchan.app, והדוכן שלכם מופיע. רק כשמחפשים. ספרו גם להורים.",
    why: "כדי שיגיעו אליכם גם בלי הלינק.",
    where: ["הדוכן שלי", "לשתף את הדוכן", "שם אפשר גם לכבות"], href: "/dashboard/settings#share",
  },
  {
    id: "delivery", at: "2026-12-25T11:30:00Z", art: "delivery",
    title: "משלוח ואיסוף, איך שבא לכם",
    what: "בוחרים משלוח, איסוף עצמי או שניהם. מחיר המשלוח נכנס לבד לסכום.",
    why: "כדי שתדעו בדיוק כמה כסף צריך להגיע אליכם.",
    where: ["הדוכן שלי", "משלוח ואיסוף"], href: "/dashboard/settings#shipping",
  },
  {
    id: "word", at: "2026-12-22T12:00:00Z", art: "word",
    title: "מילת קוד לטיקטוק",
    what: "לכל דוכן יש מילה. אומרים אותה בסרטון, וחברים כותבים אותה באתר duchan.app ומגיעים אליכם.",
    why: "כי בטיקטוק אי אפשר ללחוץ על לינק.",
    where: ["הדוכן שלי", "לשתף את הדוכן", "לטיקטוק ולאינסטגרם"], href: "/dashboard/tiktok",
  },
  {
    id: "stickers", at: "2026-12-22T10:00:00Z", art: "stickers",
    title: "סטיקרים לוואטסאפ",
    what: "14 סטיקרים בחינם, לשלוח לקונים ולחברים.",
    why: "כי ככה כיף יותר לענות על הזמנות.",
    where: ["הדוכן שלי", "סטיקרים של דוכן"], href: "/dashboard/stickers",
  },
  {
    id: "photos", at: "2026-12-19T12:00:00Z", art: "photos",
    title: "עוד תמונות לכל מוצר",
    what: "מוסיפים עד 4 תמונות, והקונים מחליקים ביניהן.",
    why: "כי קונים רוצים לראות מכל הצדדים.",
    where: ["מוצרים", "לוחצים על מוצר", "עוד תמונות"], href: "/dashboard/products",
  },
];

/** מה עוד לא ראו, לדוכן שנפתח בתאריך הזה */
export function unseenUpdates(createdAt: string, seen: string[]): Update[] {
  const born = new Date(createdAt).getTime();
  return UPDATES.filter((u) => new Date(u.at).getTime() > born && !seen.includes(u.id));
}
