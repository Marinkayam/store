import "server-only";
import { cache } from "react";
import { supabaseAdmin } from "./supabase/admin";
import type { PublicStore, PublicProduct } from "./types";
import { bestSellerOf, soldProductIds } from "./badges";
import { publicCityName } from "@/lib/localities";
import { redactContacts } from "@/lib/public-text";
import { currentDeal } from "@/lib/deals";
import { missingInDb } from "@/lib/db-error";

/**
 * חנות שלא הופעלה עדיין היא "תצוגה מקדימה" ולא "סגורה": הלינק עובד, החברות
 * רואות חנות אמיתית עם המוצרים, ורק ההזמנה חסומה. זו הנקודה שבה היא מתאהבת
 * — קודם רואים משהו חי, ורק אחר כך מבקשים מההורה לשלם.
 */
export type PublicStoreResult =
  | {
      state: "live" | "preview";
      store: PublicStore;
      products: PublicProduct[];
      bestSellerId: string | null;
      soldIds: string[];
      /** יש בדוכן קופון חי — רק אז הקופה מציגה "יש לך קוד קופון?" */
      hasCoupons: boolean;
      /** "קונפטי לקונים" נקנה בחנות הקופה (0059) */
      buyerConfetti: boolean;
    }
  | { state: "closed" };

/**
 * הקריאה הפומבית היחידה של חנות. שרת בלבד, service role, שדות מפורשים —
 * contact_phone ו-parent_email לא יוצאים מכאן לעולם.
 */
/**
 * העמודות שהדף הפומבי קורא, בשתי רמות.
 *
 * הקוד עולה לאוויר לפני שהמיגרציה רצה על הדאטהבייס — זה הסדר הרגיל של
 * דיפלוי, לא תקלה. אבל PostgREST מחזיר שגיאה על עמודה שאינה קיימת, ושגיאה
 * כזו הפילה את *כל* דפי החנויות ל"החנות סגורה": שדה חדש אחד השבית את
 * המוצר כולו עבור כל הקונות.
 *
 * לכן יש BASE — העמודות שקיימות מאז ומתמיד — ו-EXTRA, מה שנוסף לאחרונה.
 * מנסים את המלא, ואם הוא נופל חוזרים לבסיס. חנות בלי לינק תשלום עדיפה
 * פי אלף על חנות סגורה.
 */
const STORE_BASE =
  "id, slug, display_name, emoji, tagline, theme, cover_key, avatar_key, status, activated_at";
const STORE_PREV = `${STORE_BASE}, cover_preset, payout_bit, payout_paybox, payout_cash, payout_note, payout_link, payout_bit_link, payout_paybox_link, payout_bit_phone, payout_paybox_phone, payout_whatsapp, about, city, ships, shipping_note, shipping_price, order_intro, order_outro, promo_on, promo_title, promo_text, categories`;
/* מה שנוסף אחרון יושב בשכבה משלו: אם המיגרציה שלו עוד לא רצה, נופלים
   ל-PREV ולא עד ל-BASE — אחרת עמודה חדשה אחת מעלימה את הקטגוריות,
   הלינקים לתשלום וכל השאר (וזה בדיוק מה שקרה עם 0047). */
const STORE_LOOKS = `${STORE_PREV}, look, bg_pattern, bg_key`;
const STORE_CATS = `${STORE_LOOKS}, category_layout, category_size, category_meta`;
const STORE_FULL = `${STORE_CATS}, featured_title, show_sold_out`;
/* 0070: העיר כמזהה מרשימת היישובים. אם המיגרציה עוד לא רצה נופלים ל-FULL,
   ו-publicCityName מציג את הטקסט הישן רק אם הוא שם של יישוב. */
const STORE_CITY = `${STORE_FULL}, city_id`;
/* 0076: מצב חופשה. אם המיגרציה עוד לא רצה, נופלים ל-CITY */
const STORE_AWAY = `${STORE_CITY}, away, away_until`;
/* 0082: איסוף עצמי. אם המיגרציה עוד לא רצה, נופלים ל-AWAY */
const STORE_PICKUP = `${STORE_AWAY}, pickup, pickup_note`;
/* 0089: מבצעי השבוע */
const STORE_WEEK = `${STORE_PICKUP}, week_on`;

const PRODUCT_BASE =
  "id, name, description, price, image_key, video_key, poster_key, track_stock, stock, sort_order, created_at";
const PRODUCT_PREV = `${PRODUCT_BASE}, option_label, options, badge, category, categories`;
const PRODUCT_FEAT = `${PRODUCT_PREV}, featured`;
const PRODUCT_DROPS = `${PRODUCT_FEAT}, drop_at, is_mystery`; // דרופ ושקית הפתעה (0056)
const PRODUCT_DEALS = `${PRODUCT_DROPS}, deal`; // מבצעים (0064)
const PRODUCT_FULL = `${PRODUCT_DEALS}, option_stock`; // מלאי לכל אפשרות (0065)
const PRODUCT_PHOTOS = `${PRODUCT_FULL}, extra_images`; // עוד תמונות (0079)
const PRODUCT_WEEK = `${PRODUCT_PHOTOS}, in_week, week_deal`; // מבצעי השבוע (0089)

/** הטקסטים החופשיים של הדוכן, בלי פרטי קשר. רק שדות שקיימים בשורה. */
const TEXT_FIELDS = [
  "display_name", "tagline", "about", "promo_title", "promo_text", "shipping_note",
  "order_intro", "order_outro", "payout_note", "featured_title",
] as const;
function publicTexts(row: Record<string, unknown>): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (const k of TEXT_FIELDS) {
    const v = row[k];
    if (typeof v !== "string") continue;
    const clean = redactContacts(v);
    out[k] = k === "display_name" ? clean || "דוכן" : clean || null;
  }
  return out;
}

/* המסד לא ענה: מנסים עוד פעם אחת, ואז מציגים את מה שנטען לאחרונה (עד 10
   דקות). עדיף דוכן של לפני רגע על פני מסך תקלה. נשמר בזיכרון של השרת ונקרא
   רק בתקלה, אז ביום רגיל הדוכן תמיד עדכני. הזמנה נבדקת בכל מקרה מול המסד. */
const lastGood = new Map<string, { at: number; r: PublicStoreResult }>();
const KEEP = 10 * 60_000;

export const getPublicStore = cache(async (slug: string): Promise<PublicStoreResult> => {
  for (let i = 0; ; i++) {
    try {
      const r = await readPublicStore(slug);
      lastGood.delete(slug);
      lastGood.set(slug, { at: Date.now(), r });
      if (lastGood.size > 200) lastGood.delete(lastGood.keys().next().value!);
      return r;
    } catch (e) {
      if (i === 0) {
        await new Promise((done) => setTimeout(done, 400));
        continue;
      }
      const old = lastGood.get(slug);
      if (old && Date.now() - old.at < KEEP) return old.r;
      throw e;
    }
  }
});

async function readPublicStore(slug: string): Promise<PublicStoreResult> {
  const db = supabaseAdmin();

  const readStore = (cols: string) =>
    db.from("stores").select(cols).eq("slug", slug).maybeSingle();

  // מהמלא לבסיס, שכבה אחרי שכבה: עמודה שעוד לא קיימת מורידה רק את מה
  // שנוסף אחריה, לא את כל מה שנוסף מאז ומעולם
  let store: unknown = null;
  let storeRead = false;
  for (const cols of [STORE_WEEK, STORE_PICKUP, STORE_AWAY, STORE_CITY, STORE_FULL, STORE_CATS, STORE_LOOKS, STORE_PREV, STORE_BASE]) {
    const { data, error } = await readStore(cols);
    if (!error) {
      storeRead = true;
      store = data;
      break;
    }
    // רואים את זה בלוגים של השרת, ובינתיים החנות ממשיכה לעבוד
    console.error("[store] select failed, falling back:", error.message);
    if (!missingInDb(error)) break;
  }

  /* המסד לא ענה. לא "הדוכן סגור": הקונים היו רואים דוכן פתוח כסגור. */
  if (!storeRead) throw new Error("store-unavailable");
  if (!store) return { state: "closed" };
  const row = store as unknown as Record<string, unknown> & {
    id: string;
    status: string;
    activated_at: string | null;
  };

  // חנות מושבתת מהחמ"ל סגורה בכל מצב — גם לפני פרסום
  if (row.status !== "active") return { state: "closed" };

  const readProducts = (cols: string) =>
    db
      .from("products")
      .select(cols)
      .eq("store_id", row.id)
      .is("deleted_at", null)
      .or("is_visible.is.null,is_visible.eq.true") // null = מוצג (שורות ותיקות)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

  // כמו החנות: שכבה-שכבה, כדי שעמודה חדשה שחסרה לא תמחק אפשרויות וקטגוריות
  let products: unknown[] | null = null;
  for (const cols of [PRODUCT_WEEK, PRODUCT_PHOTOS, PRODUCT_FULL, PRODUCT_DEALS, PRODUCT_DROPS, PRODUCT_FEAT, PRODUCT_PREV, PRODUCT_BASE]) {
    const { data, error: prodErr } = await readProducts(cols);
    if (!prodErr) {
      products = data;
      break;
    }
    console.error("[store] product select failed, falling back:", prodErr.message);
    if (!missingInDb(prodErr)) break;
  }
  if (!products) throw new Error("products-unavailable");

  // "הכי נמכר" נגזר מהזמנות ששולמו בלבד — ראה ההסבר ב-lib/badges.ts
  const { data: sold } = await db
    .from("orders")
    .select("items")
    .eq("store_id", row.id)
    .in("status", ["paid", "delivered"]);

  // רק אם יש: שדה קופון בדוכן בלי קופונים שולח קונות לחפש קוד שלא קיים.
  // הקודים עצמם לא יוצאים מכאן — רק כן/לא.
  const { data: liveCoupon, error: couponErr } = await db
    .from("coupons")
    .select("id")
    .eq("store_id", row.id)
    .eq("active", true)
    .is("deleted_at", null)
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .limit(1);
  const hasCoupons = !couponErr && (liveCoupon?.length ?? 0) > 0;

  // קישוט מחנות הקופה שהקונים רואים. טבלה שעוד לא קיימת = בלי קונפטי, בשקט.
  const { data: confettiRow, error: confettiErr } = await db
    .from("kupa_purchases")
    .select("item_key")
    .eq("store_id", row.id)
    .eq("item_key", "confetti")
    .maybeSingle();
  const buyerConfetti = !confettiErr && !!confettiRow;

  /* פרטי קשר (טלפון, מייל, קישור) לא יוצאים בטקסט ציבורי — ראה lib/public-text.ts.
     המסד לא משתנה; רק מה שנשלח לדף הציבורי. */
  /* מבצעי השבוע (0089): הדף מקבל רק את המבצע שחל עכשיו. מבצע שהוכן וכבוי לא יוצא מכאן. */
  const weekOn = row.week_on === true;
  const list = ((products ?? []) as unknown as (PublicProduct & { week_deal?: unknown })[]).map(({ week_deal, ...p }) => ({
    ...p,
    deal: currentDeal({ ...p, week_deal }, weekOn),
    in_week: weekOn && p.in_week === true,
    name: redactContacts(p.name) || "מוצר",
    description: redactContacts(p.description),
  }));
  const bestSellerId = bestSellerOf(sold ?? [], list);
  const soldIds = soldProductIds(sold ?? [], list);

  /* מספרי ביט/פייבוקס לא יוצאים בדף הפומבי (גם לא בקוד שלו) — רק האם
     קיים מספר תקין. המספר עצמו חוזר מהשרת אחרי שליחת הזמנה
     (/api/orders → payPhones), כמו מספר הוואטסאפ של הדוכן. */
  const validPayPhone = (v: unknown) => typeof v === "string" && /^05\d{8}$/.test(v.replace(/\D/g, ""));
  const hasBitPhone = validPayPhone(row.payout_bit_phone);
  const hasPayboxPhone = validPayPhone(row.payout_paybox_phone);
  const {
    id: _id,
    status: _status,
    activated_at: activatedAt,
    payout_bit_phone: _bitPhone,
    payout_paybox_phone: _payboxPhone,
    city_id: cityId,
    pickup: pickupRaw,
    week_on: _weekOn,
    pickup_note: pickupNote, // המקום לא יוצא בדף הציבורי, רק אחרי הזמנה
    ...rest
  } = row;
  // ברירות מחדל לשדות שאולי לא חזרו: הדף חייב לעבוד גם בלעדיהם
  const pub = {
    cover_preset: null,
    payout_bit: false,
    payout_paybox: false,
    payout_cash: false,
    payout_note: null,
    payout_link: null,
    payout_bit_link: null,
    payout_paybox_link: null,
    payout_whatsapp: false,
    about: null,
    ships: false,
    shipping_note: null,
    shipping_price: null,
    order_intro: null,
    order_outro: null,
    promo_on: false,
    promo_title: null,
    promo_text: null,
    categories: null,
    look: null,
    bg_pattern: null,
    bg_key: null,
    category_layout: null,
    category_size: null,
    category_meta: null,
    featured_title: null,
    show_sold_out: null,
    away: null,
    away_until: null,
    ...rest,
    /* העיר בדוכן הציבורי היא תמיד שם מרשימת היישובים, אף פעם לא הטקסט
       החופשי כמו שהוא: בשדה הישן הצטברו גם מספר טלפון וקישור (0070). */
    city: publicCityName(cityId as number | null | undefined, rest.city as string | null | undefined),
    ...publicTexts(rest),
    payout_bit_phone: null,
    payout_paybox_phone: null,
    has_bit_phone: hasBitPhone,
    has_paybox_phone: hasPayboxPhone,
    pickup: !rest.ships || pickupRaw !== false,
    pickup_place: typeof pickupNote === "string" && !!pickupNote.trim(),
  } as unknown as PublicStore;

  return {
    state: activatedAt ? "live" : "preview",
    store: pub,
    products: list,
    bestSellerId,
    soldIds,
    hasCoupons,
    buyerConfetti,
  };
}
