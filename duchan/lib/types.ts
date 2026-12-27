import type { Deal } from "@/lib/deals";
import type { ThemeKey } from "./themes";

export type StoreStatus = "active" | "paused" | "blocked";
export type OrderStatus = "sent" | "paid" | "delivered" | "cancelled";

export interface Store {
  id: string;
  owner_id: string | null;
  slug: string;
  display_name: string;
  emoji: string;
  tagline: string | null;
  theme: ThemeKey;
  cover_key: string | null;
  cover_preset: string | null; // קאבר מוכן. cover_key גובר עליו.
  avatar_key: string | null;
  contact_phone: string;
  parent_name: string | null;
  parent_phone: string | null;
  parent_email: string | null; // האימייל של החשבון (משמש למכסת 3 חנויות לאימייל)
  status: StoreStatus;
  claim_token: string | null;
  activated_at: string | null; // null = טיוטה. הלינק לא פומבי עד ההפעלה.
  payment_claimed_at: string | null;
  payment_method: string | null;
  payment_ref: string | null;
  payment_amount: number | null;
  // הצהרת הילדה שההורים יודעים ומאשרים. תנאי להצהרת תשלום (מיגרציה 0016).
  parent_consent_at: string | null;
  // payout_* = איך הקונה משלמת לילדה. אין לזה קשר ל-payment_* שלמעלה,
  // שהן התשלום החד-פעמי לדוכן על הקמת החנות.
  payout_bit: boolean;
  payout_paybox: boolean;
  payout_cash: boolean;
  payout_note: string | null;
  payout_link: string | null; // לינק ביט/פייבוקס. נאכף בטריגר (מיגרציה 0018).
  // מה שהחנות מספרת על עצמה, ואיך ההזמנה מגיעה אליה (מיגרציה 0019)
  about: string | null;
  /** טקסט חופשי ישן. לא מוצג ולא נכתב מאז 0070; העיר היא city_id */
  city: string | null;
  /** סמל יישוב מתוך localities (0070). השם: lib/localities.ts */
  city_id?: number | null;
  // גיל, לא תאריך לידה — פחות מזהה. לעולם לא בקריאה הפומבית (מיגרציה 0021)
  age: number | null;
  ships: boolean;
  shipping_note: string | null;
  shipping_price: number | null;
  /** איסוף עצמי (0082). null/true = יש, false = רק משלוח */
  /** מופיע בחיפוש דוכנים לפי שם (0085). null = כן, false = כיבו */
  searchable?: boolean | null;
  pickup?: boolean | null;
  /** איפה אוספים. לא יוצא בדף הציבורי */
  pickup_note?: string | null;
  order_intro: string | null;
  order_outro: string | null;
  promo_on: boolean;
  promo_title: string | null;
  promo_text: string | null;
  referred_by: string | null;
  referral_source: string | null;
  ref_clicks: number;
  ai_enabled: boolean | null;
  ai_credits: number | null;
  media_bytes: number;
  /** קטגוריות שהמוכרת הגדירה לחנות. null = עוד לא הוגדרו. */
  categories?: string[] | null;
  /** לינקים נפרדים לביט ולפייבוקס (0046) — יכולים להוביל לשני מספרים */
  payout_bit_link?: string | null;
  payout_paybox_link?: string | null;
  /** מספרי תשלום להעתקה (0047) — למשפחות בלי לינק */
  payout_bit_phone?: string | null;
  payout_paybox_phone?: string | null;
  /** הקונה יכולה לסגור את התשלום בשיחת וואטסאפ (0048) */
  payout_whatsapp?: boolean | null;
  /** סגנון ורקע (0050). null = בסיס. ראה lib/looks.ts */
  look?: string | null;
  bg_pattern?: string | null;
  bg_key?: string | null;
  /** עיצוב הקטגוריות (0052). ראה lib/category-style.ts */
  category_layout?: string | null;
  category_size?: string | null;
  category_meta?: unknown;
  /** 0053: כותרת חלק המומלצים, והאם להציג מוצרים שאזלו (null = להסתיר) */
  featured_title?: string | null;
  show_sold_out?: boolean | null;
  /** 0076: מצב חופשה (lib/away.ts) */
  away?: boolean | null;
  away_until?: string | null;
  /** 0089: מבצעי השבוע מופיעים בדוכן. null = עוד לא נגעו */
  week_on?: boolean | null;
  created_at: string;
}

export interface Product {
  id: string;
  store_id: string;
  name: string;
  description: string | null;
  price: number;
  image_key: string | null;
  video_key: string | null;
  poster_key: string | null;
  /** עוד תמונות (0079), עד 4. הראשית נשארת image_key */
  extra_images?: string[] | null;
  track_stock: boolean;
  stock: number;
  sort_order: number;
  option_label: string | null; // "צבע" · "מידה" · null = אין אפשרויות
  options: string[] | null;
  category: string | null; // הישנה (0045) — נשמרת לתאימות
  categories?: string[] | null; // מוצר יכול לשבת בכמה קטגוריות (0046)
  badge: "rare" | "sale" | null; // תגית שהילדה בחרה. המחושבות נגזרות בקריאה.
  featured?: boolean | null; // מופיע בחלק "המומלצים" בראש הדוכן (0053)
  drop_at?: string | null; // דרופ: נפתח להזמנה בזמן הזה (0056). null = פתוח
  is_mystery?: boolean | null; // שקית הפתעה (0056)
  deal?: Deal | null; // מבצע: מחיר מבצע · 1+1 · כמות במחיר (0064). ראה lib/deals.ts
  option_stock?: Record<string, number> | null; // מלאי לכל אפשרות (0065). ראה lib/option-stock.ts
  in_week?: boolean | null; // ברשימה של מבצעי השבוע (0089)
  week_deal?: Deal | null; // המבצע לשבוע. חל רק כש-store.week_on (0089)
  is_visible: boolean | null; // null = מוצג
  deleted_at: string | null;
  created_at: string;
}

export type CancelReason = "changed" | "unpaid" | "sold_out" | "not_real" | "other";

export interface OrderItem {
  id?: string; // מזהה המוצר. נוסף ב-0014 לחישוב "הכי נמכר"; חסר בהזמנות ותיקות.
  name: string;
  qty: number;
  price: number;
  option?: string; // הבחירה של הקונה: "ורוד". נשמר ב-snapshot ההזמנה.
  mystery?: true; // שקית הפתעה (0056) — כדי שהמוכר/ת יזכרו להכין הפתעה
  deal?: string; // "2 ב-₪15" — המבצע שחל על השורה (0064)
  line?: number; // סכום השורה אחרי המבצע. חסר = price × qty (הזמנות ותיקות)
}

export interface Order {
  id: string;
  store_id: string;
  order_number: number;
  items: OrderItem[];
  total: number;
  buyer_note: string | null;
  owner_note: string | null;
  buyer_phone: string | null; // חובה מאז 2026-09; null רק בהזמנות ותיקות
  buyer_name: string | null;  // שם פרטי. מה שמקשר בין ההזמנה לשיחה בוואטסאפ
  /** שמירה מוגבלת בזמן (0071): מתי נסגרה, ומתי נמחקו הכתובת ופרטי הקונה */
  closed_at?: string | null;
  address_purged_at?: string | null;
  pii_purged_at?: string | null;
  ship_address: string | null; // הנוסח המלא של הכתובת. נראה רק למוכרת.
  ship_city: string | null;
  /** הפירוק: street, homeType (building|private), floor, apartment, entryCode */
  ship_details?: {
    street?: string;
    homeType?: "building" | "private";
    floor?: string;
    apartment?: string;
    entryCode?: string;
  } | null;
  pay_method: string | null;   // bit / paybox / cash
  /** קופון שהוחל (0054). total = subtotal - discount */
  coupon_code?: string | null;
  discount?: number | string | null;
  subtotal?: number | string | null;
  wants_shipping: boolean | null;
  /** 0073: למה בוטלה, ומתי הורידו ממנה כמות או מוצר */
  cancel_reason?: CancelReason | null;
  edited_at?: string | null;
  /** 0076: הקונה סימן "זו מתנה" */
  is_gift?: boolean | null;
  /** מחיר המשלוח ברגע ההזמנה (0078). לגבייה: total + shipping_fee */
  shipping_fee?: number | string | null;
  status: OrderStatus;
  created_at: string;
}

/** מה שדף החנות הפומבי מקבל. שדות מפורשים בלבד — בלי טלפונים ובלי פרטי הורה. */
export interface PublicStore {
  slug: string;
  display_name: string;
  emoji: string;
  tagline: string | null;
  theme: ThemeKey;
  cover_key: string | null;
  cover_preset: string | null;
  avatar_key: string | null;
  // שמות אמצעי תשלום בלבד — אין כאן מספר טלפון ואין פרטי חשבון
  payout_bit: boolean;
  payout_paybox: boolean;
  payout_cash: boolean;
  payout_note: string | null;
  payout_link: string | null;
  payout_bit_link?: string | null;
  payout_paybox_link?: string | null;
  /** בדף הפומבי תמיד null — המספר מגיע רק אחרי הזמנה (has_* אומרים אם קיים) */
  payout_bit_phone?: string | null;
  payout_paybox_phone?: string | null;
  has_bit_phone?: boolean;
  has_paybox_phone?: boolean;
  payout_whatsapp?: boolean | null;
  look?: string | null;
  bg_pattern?: string | null;
  bg_key?: string | null;
  category_layout?: string | null;
  category_size?: string | null;
  category_meta?: unknown;
  featured_title?: string | null;
  show_sold_out?: boolean | null;
  /** 0076: מצב חופשה (lib/away.ts) */
  away?: boolean | null;
  away_until?: string | null;
  about: string | null;
  city: string | null;
  ships: boolean;
  shipping_note: string | null;
  shipping_price: number | null;
  /** יש איסוף עצמי (0082). דוכן בלי משלוח תמיד עם איסוף */
  pickup: boolean;
  /** נכתב מקום לאיסוף. המקום עצמו חוזר רק אחרי ההזמנה (/api/orders) */
  pickup_place: boolean;
  // נוסחי הפתיחה והסיום של הודעת ההזמנה שמגיעה אליה בוואטסאפ
  order_intro: string | null;
  order_outro: string | null;
  promo_on: boolean;
  promo_title: string | null;
  promo_text: string | null;
  /** קטגוריות שהמוכרת הגדירה. הסדר הוא סדר הצ'יפים בדף. */
  categories: string[] | null;
}

export interface PublicProduct {
  id: string;
  name: string;
  description: string | null;
  price: number;
  image_key: string | null;
  video_key: string | null;
  poster_key: string | null;
  /** עוד תמונות (0079) */
  extra_images?: string[] | null;
  track_stock: boolean;
  stock: number;
  sort_order: number;
  option_label: string | null;
  options: string[] | null;
  category: string | null;
  categories?: string[] | null;
  badge: "rare" | "sale" | null;
  featured?: boolean | null;
  drop_at?: string | null; // דרופ — נפתח להזמנה בזמן הזה (0056)
  is_mystery?: boolean | null; // שקית הפתעה (0056)
  deal?: Deal | null; // המבצע שחל עכשיו, כולל מבצעי השבוע (lib/deals.ts, currentDeal)
  in_week?: boolean | null; // מופיע בחלק "מבצעי השבוע" (0089). תמיד false כשהם כבויים
  option_stock?: Record<string, number> | null; // מלאי לכל אפשרות (0065)
  created_at: string; // דרוש לתגית "חדש"
}
