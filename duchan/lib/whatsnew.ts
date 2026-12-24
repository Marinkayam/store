import type { IconName } from "@/app/icons";

/**
 * "חדש בדוכן" — הבאנר בראש מסך ההזמנות אחרי עדכון גדול.
 *
 * מרינה: "תעשה באנר של כל הדברים החדשים בדוכן".
 *
 * שלושה כללים:
 *   1. נסגר ב-X, והסגירה נשמרת לגרסה (localStorage, לפי version).
 *   2. רק לדוכנים שנוצרו *לפני* releasedAt — מי שפתח/ה דוכן אתמול לא
 *      צריך/ה "חדש", מבחינתו/ה ככה זה תמיד היה (וממילא יש לו/ה את מסלול
 *      הצעדים). זה גם מה ששומר על הבדיקות: דוכני בדיקה נוצרים טריים.
 *   3. עדכון חדש = מחליפים version, releasedAt ו-items. לא צוברים היסטוריה.
 *
 * כל פריט הוא לינק למקום שבו משתמשים בו — באנר שרק מספר ולא לוקח לשם
 * הוא עוד טקסט לקרוא.
 */
export type WhatsNewItem = { key: string; icon: IconName; title: string; text: string; href: string; fresh?: boolean };

export const WHATSNEW: { version: string; releasedAt: string; title: string; items: WhatsNewItem[] } = {
  version: "2026-12",
  releasedAt: "2026-12-24T18:00:00Z",
  title: "חדש בדוכן!",
  /* ריק = אין באנר. מרינה, 12.2026, על השורה "בוחרים קוד סודי" בראש ההזמנות:
     "לא מובן, ופשוט מעמיס". את הקוד הסודי מציעים אחרי כניסה, והוא ב"הדוכן שלי". */
  items: [],
};
