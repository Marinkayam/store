import { formatPrice } from "./money";
/**
 * איך הקונה משלמת לילדה.
 *
 * חשוב להבדיל בין שני סוגי הכסף במערכת, כי הם לא נוגעים זה בזה:
 *   • התשלום לדוכן   — ₪200 חד-פעמי על הקמת החנות, למנהלת. `lib/pricing.ts`.
 *   • הכסף של הילדה  — מה שקונה משלמת לה על מוצר. הקובץ הזה.
 *
 * אנחנו לא מסלקים ולא מתווכים: הפונקציות כאן רק מנסחות לקונה איך לשלם,
 * והסיכום בפועל נעשה בוואטסאפ בין הצדדים. אין עמלה ואין גישה לכסף.
 */

export type PayMethod = "bit" | "paybox" | "cash";

export interface PayoutPrefs {
  payout_bit: boolean;
  payout_paybox: boolean;
  payout_cash: boolean;
  payout_note: string | null;
  /** הלינק הישן, מלפני הפיצול — עדיין מכובד כשאין עמודה חדשה */
  payout_link?: string | null;
  /** לינק ביט ולינק פייבוקס נפרדים (0046) — יכולים להוביל לשני
      מספרי טלפון שונים, למשל אבא ואח. */
  payout_bit_link?: string | null;
  payout_paybox_link?: string | null;
  /** מספרי תשלום (0047) — למשפחות שאין להן לינק. הקונה מעתיקה
      את המספר ומעבירה באפליקציה. */
  payout_bit_phone?: string | null;
  payout_paybox_phone?: string | null;
}

/** מספר נייד ישראלי לתשלום — ספרות בלבד אחרי ניקוי. */
export function isPayPhone(raw: string): boolean {
  return /^05\d{8}$/.test(raw.replace(/\D/g, ""));
}
/** 0501234567 → 050-1234567, להצגה נוחה להעתקה ידנית. */
export function formatPayPhone(raw: string): string {
  const d = raw.replace(/\D/g, "");
  return d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3)}` : raw;
}

/**
 * היעד לתשלום באמצעי נתון: לינק אם יש (פותח את האפליקציה ישר על
 * ההעברה), אחרת מספר טלפון (הקונה מעתיקה ומעבירה בעצמה). null =
 * אין לחנות דרך תשלום דיגיטלית לאמצעי הזה.
 */
export type PayTarget =
  | { kind: "link"; url: string; label: string; method: PayMethod }
  | { kind: "phone"; phone: string; label: string; method: PayMethod };

export function payoutTarget(p: PayoutPrefs, method?: PayMethod | null): PayTarget | null {
  const link = payoutLink(p, method);
  if (link) return { kind: "link", ...link };
  const m = method ?? null;
  const pick = (mm: PayMethod): PayTarget | null => {
    const phone = (mm === "bit" ? p.payout_bit_phone : p.payout_paybox_phone)?.replace(/\D/g, "") ?? "";
    if (!/^05\d{8}$/.test(phone)) return null;
    return { kind: "phone", phone, label: mm === "bit" ? "תשלום בביט" : "תשלום בפייבוקס", method: mm };
  };
  if (m) return m === "cash" ? null : pick(m);
  return pick("bit") ?? pick("paybox");
}

/** רק ביט ופייבוקס. אותן רשימות בדיוק כמו בטריגר (0018 → 0044 → 0046).
    payboxapp.page.link נוסף אחרי תלונה מהשטח: זה הפורמט שאפליקציית
    פייבוקס באמת מעתיקה ללוח, והוא נדחה — אז אף ילדה לא הצליחה לשמור. */
const BIT_HOSTS = /^https:\/\/([a-z0-9-]+\.)*bitpay\.co\.il(\/|$)/i;
const PAYBOX_HOSTS = /^https:\/\/([a-z0-9-]+\.)*(paybox\.co\.il|payboxapp\.com|payboxapp\.page\.link)(\/|$)/i;

export function isBitLink(url: string): boolean {
  return BIT_HOSTS.test(url.trim());
}
export function isPayboxLink(url: string): boolean {
  return PAYBOX_HOSTS.test(url.trim());
}
export function isPayoutLink(url: string): boolean {
  return isBitLink(url) || isPayboxLink(url);
}

/**
 * הלינק כפי שמותר להציג אותו לקונה, ואיך לקרוא לו.
 *
 * הבדיקה חוזרת גם כאן ולא רק בשמירה: שורה שנכתבה לפני הטריגר, או ידנית
 * מהדאטהבייס, לא תהפוך לקישור יוצא בדף פומבי.
 */
export function payoutLink(
  p: PayoutPrefs,
  method?: PayMethod | null
): { url: string; label: string; method: PayMethod } | null {
  /* מאז 0046 יש לינק לכל אמצעי — הם יכולים להוביל לשני מספרים שונים.
     הלינק הישן (payout_link) עדיין מכובד לחנות שלא עודכנה, לפי הסוג
     שנגזר מהכתובת שלו. */
  const legacy = p.payout_link?.trim();
  const bitUrl =
    p.payout_bit_link?.trim() || (legacy && isBitLink(legacy) ? legacy : "");
  const payboxUrl =
    p.payout_paybox_link?.trim() || (legacy && isPayboxLink(legacy) ? legacy : "");

  const pick = (m: PayMethod): { url: string; label: string; method: PayMethod } | null => {
    if (m === "bit" && bitUrl && isBitLink(bitUrl))
      return { url: bitUrl, label: "תשלום בביט", method: "bit" };
    if (m === "paybox" && payboxUrl && isPayboxLink(payboxUrl))
      return { url: payboxUrl, label: "תשלום בפייבוקס", method: "paybox" };
    return null;
  };

  if (method) return method === "cash" ? null : pick(method);
  // בלי אמצעי מבוקש — הלינק הראשון שקיים (לתצוגה כללית)
  return pick("bit") ?? pick("paybox");
}

/** אמצעי התשלום שהחנות מקבלת, כרשימה שאפשר לבחור ממנה. */
export function payMethods(p: PayoutPrefs): { key: PayMethod; label: string }[] {
  const out: { key: PayMethod; label: string }[] = [];
  if (p.payout_bit) out.push({ key: "bit", label: "ביט" });
  if (p.payout_paybox) out.push({ key: "paybox", label: "פייבוקס" });
  if (p.payout_cash) out.push({ key: "cash", label: "מזומן" });
  return out;
}

/** שמות אמצעי התשלום שהחנות מקבלת. בטוח להצגה ב-HTML — אין כאן מספרים. */
export function payoutLabels(p: PayoutPrefs): string[] {
  const out: string[] = [];
  if (p.payout_bit) out.push("ביט");
  if (p.payout_paybox) out.push("פייבוקס");
  if (p.payout_cash) out.push("מזומן");
  return out;
}

/** "ביט, מזומן" · מחרוזת ריקה כשלא נבחר כלום (אז פשוט לא מציגים שורה) */
export function payoutSummary(p: PayoutPrefs): string {
  return payoutLabels(p).join(", ");
}

/**
 * שורת התשלום בהודעת ההזמנה: "בחרתי לשלם בביט".
 *
 * שלוש גרסאות היו כאן, וזו הנכונה:
 *   "אשלם בביט"          — הבטחה, ובשלב הזה עוד לא שילמו.
 *   "מקבלים תשלום בביט / פייבוקס" — מה שהדוכן מקבל, כלומר משהו שבעלת
 *                          הדוכן כבר יודעת. לא הוסיף לה כלום.
 *   "בחרתי לשלם בביט"    — עובדה על *הבחירה* של הקונה, וזה בדיוק מה
 *                          שהיא צריכה כדי לדעת למה לצפות.
 *
 * ריק כשאין אמצעי תשלום מסומן — אז גם אין מה לבחור.
 */
export function payoutLine(p: PayoutPrefs, chosen?: PayMethod | null): string {
  const label = payMethods(p).find((m) => m.key === chosen)?.label;
  if (label) return `בחרתי לשלם ב${label}`;
  // לא נבחר כלום (או שהאמצעי כבר לא מסומן) — נופלים למה שהדוכן מקבל
  const labels = payoutLabels(p);
  return labels.length ? `אפשר לשלם ב: ${labels.join(" / ")}` : "";
}

/**
 * שורת הלינק בהודעת ההזמנה: "לינק לתשלום: https://...".
 *
 * ההחלטה המקורית הייתה להציג את הלינק רק במסך ולא בהודעה, כדי שהודעה
 * שמועברת הלאה לא תגרור אותו איתה. מרינה ביקשה את ההפך (2026-08):
 * שהקישור יגיע לקונה מיד עם ההזמנה, בלי שהילדה תצטרך לשלוח אותו
 * בחזרה. הסיכון ממילא נמוך — הלינק כבר פומבי בדף הדוכן עצמו.
 *
 * הגבול שנשאר: הלינק נכנס רק כשהוא תואם את מה שהקונה בחרה (או כשלא
 * בחרה כלום). קונה שבחרה מזומן, או פייבוקס כשהלינק הוא ביט, לא
 * מקבלת קישור שלא רלוונטי לה. הטלפון של הילדה לא נכנס להודעה לעולם.
 */
export function paymentLinkLine(p: PayoutPrefs, chosen?: PayMethod | null): string {
  const target = payoutTarget(p, chosen ?? undefined);
  if (!target) return "";
  if (target.kind === "link") return `לינק לתשלום: ${target.url}`;
  return `${target.label} למספר: ${formatPayPhone(target.phone)}`;
}

/**
 * הסכום בהודעה ובמסך: בלי משלוח, המשלוח, וביחד. מוכרת, 12.2026: "שיהיה רשום
 * בלי משלוח 40 ואז עם משלוח 70, כי כל פעם אני מתבלבלת".
 */
export function totalLines(total: number, shipFee: number): string {
  return shipFee > 0
    ? `בלי משלוח: ₪${formatPrice(total)}\nמשלוח: ₪${formatPrice(shipFee)}\nסה"כ כולל משלוח: ₪${formatPrice(total + shipFee)}`
    : `סה"כ: ₪${formatPrice(total)}`;
}

/**
 * שורת המסירה: "בחרתי לקבל במשלוח". המחיר לא חוזר כאן: הוא בפירוט הסכום.
 *
 * גם כאן זו בחירה של הקונה הזו ולא הגדרה של הדוכן. כשהדוכן לא מציע
 * משלוח בכלל אין שורה — לא הייתה בחירה.
 */
export function deliveryLine(
  opts: { ships: boolean; wantsShipping: boolean; note?: string | null; price?: number | null; place?: string | null }
): string {
  const place = opts.place?.trim();
  if (!opts.ships && !place) return "";
  if (!opts.ships || !opts.wantsShipping) return `בחרתי איסוף עצמי${place ? `: ${place}` : ""}`;
  return ["בחרתי לקבל במשלוח", opts.note?.trim(), opts.price ? "" : "מחיר המשלוח בתיאום"].filter(Boolean).join(" · ");
}
