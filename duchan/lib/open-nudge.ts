/**
 * ההודעה לדוכנים שנבנו ועוד לא נפתחו (0090). נשלחת מהחמ"ל בוואטסאפ, מהמספר
 * של מרינה, למספר של הדוכן. לרוב קוראים אותה הילדים, ולכן היא מבקשת דבר
 * אחד: להעביר את הלינק להורים. המחיר כתוב, והדרך לבקש שלא לקבל עוד.
 */
export function openNudgeText(s: { name: string; products: number; price: number; parentUrl: string; stallUrl: string; again: boolean }): string {
  const count = s.products === 1 ? "מוצר אחד" : `${s.products} מוצרים`;
  const open = s.again
    ? `היי! כאן מרינה מדוכן 👋\nתזכורת קטנה: הדוכן שלכם, "${s.name}", מוכן ועדיין סגור.`
    : `היי! כאן מרינה מדוכן 👋\nראיתי את הדוכן שלכם, "${s.name}". כבר יש בו ${count}, איזה יופי!\nהוא מוכן, ונשאר רק לפתוח אותו.`;
  return (
    `${open}\n\n` +
    `מעבירים להורים את הלינק הזה. שם יש הסבר, ומשלמים ₪${s.price} פעם אחת:\n${s.parentUrl}\n\n` +
    `ככה הדוכן נראה:\n${s.stallUrl}\n\n` +
    `יש שאלה? אפשר לענות לי כאן. לא רוצים עוד תזכורות? כותבים לי "לא".`
  );
}

/** אחרי כמה ימים אפשר להזכיר שוב, וכמה פעמים בסך הכול */
export const NUDGE_AGAIN_DAYS = 7;
export const NUDGE_MAX = 2;
