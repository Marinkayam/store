/**
 * סטיקרים של דוכן (מרינה, 12.2026: "בא לי חבילת סטיקרים"). הקבצים ב-public/stickers,
 * 512×512 WebP שקוף, אותם קבצים כמו בחבילה ב-social/stickers.
 *
 * לינק לחבילה שלמה (וואטסאפ דרך אפליקציית סטיקרים, או טלגרם t.me/addstickers/...)
 * נכנס במשתני סביבה כשהחבילה נוצרת. עד אז הכפתור של "כל החבילה" לא מופיע.
 */
export const STICKERS: { file: string; label: string }[] = [
  { file: "01-ding", label: "דינג! הזמנה חדשה" },
  { file: "03-paid", label: "שולם" },
  { file: "13-packed", label: "ארזתי לך!" },
  { file: "14-ready", label: "ההזמנה שלך מוכנה!" },
  { file: "04-shipping", label: "המשלוח בדרך" },
  { file: "07-thanks", label: "תודה שקנית!" },
  { file: "06-open", label: "הדוכן שלי פתוח!" },
  { file: "09-new", label: "חדש בדוכן" },
  { file: "08-sale", label: "מבצע!" },
  { file: "02-sold", label: "נמכר!" },
  { file: "05-soldout", label: "אזל! עוד מעט חוזר" },
  { file: "11-first", label: "מכירה ראשונה!" },
  { file: "10-profit", label: "כל הרווח שלי" },
  { file: "12-logo", label: "דוכן duchan.app" },
];

export const STICKER_PACKS = {
  whatsapp: process.env.NEXT_PUBLIC_STICKERS_WHATSAPP_URL || "",
  telegram: process.env.NEXT_PUBLIC_STICKERS_TELEGRAM_URL || "",
};
