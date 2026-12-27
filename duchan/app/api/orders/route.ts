import { redactContacts } from "@/lib/public-text";
import { NextRequest, NextResponse, after } from "next/server";
import { createHash } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { normalizePhone } from "@/lib/phone";
import { safeOptionLabel } from "@/lib/product-options";
import type { OrderItem } from "@/lib/types";
import { formatPrice, sumPrices } from "@/lib/money";
import { applyDeals, currentDeal } from "@/lib/deals";
import { stockOfOption } from "@/lib/option-stock";
import { isSource } from "@/lib/stats";
import { isAway, awayLine } from "@/lib/away";
import { couponProblem, discountFor, normalizeCode, type Coupon } from "@/lib/coupons";
import { findCoupon } from "@/lib/coupons-server";
import { countdown, dropTime } from "@/lib/drop";
import { notifyStoreOrder } from "@/lib/store-notify";
import { missingInDb } from "@/lib/db-error";
import { isUuid } from "@/lib/uuid";

const BUSY = "משהו נתקע אצלנו וההזמנה לא נשלחה. הסל שמור, אפשר לנסות שוב בעוד רגע";

// POST /api/orders  { slug, items:[{productId, qty}], note?, buyerPhone? }
// המספר של הילדה לא יושב ב-HTML — הוא מוחזר מכאן, רק אחרי שההזמנה נוצרה.
// המלאי לא יורד כאן (הזמנות רפאים) — הוא יורד ב"שולם".

interface Body {
  slug?: string;
  items?: { productId: string; qty: number; option?: string }[];
  note?: string;
  buyerPhone?: string;
  buyerName?: string;
  /** מאיפה הגיע הקונה (lib/stats.ts), 0074 */
  source?: string;
  /** "זו מתנה" (0076) */
  isGift?: boolean;
  /** true = משלוח (ואז כתובת ועיר חובה), false = מסירה אישית */
  wantsShipping?: boolean;
  shipAddress?: string;
  shipCity?: string;
  /** הפירוק המובנה: רחוב, בניין/פרטי, קומה, דירה, קוד כניסה */
  shipDetails?: {
    street?: string;
    homeType?: string;
    floor?: string;
    apartment?: string;
    entryCode?: string;
  };
  payMethod?: string;
  /** קוד קופון. נבדק כאן מחדש — מה שהלקוח חישב לא נכנס להזמנה. */
  couponCode?: string;
  /** מזהה אקראי של השליחה הזו (0091): אותו מזהה פעמיים = אותה הזמנה */
  ref?: string;
  /** הסכום שהקונה רואה על המסך, בלי משלוח (ומה שכבר אישרו אחרי שינוי מחיר) */
  seenTotal?: number[];
}

export async function POST(req: NextRequest) {
  let body: Body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "בקשה לא תקינה" }, { status: 400 });
  }

  const { slug, items, note, buyerPhone, buyerName, wantsShipping, shipAddress, shipCity, shipDetails, payMethod, couponCode, source, isGift, ref, seenTotal } = body;
  if (!slug || !Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ error: "בקשה לא תקינה" }, { status: 400 });
  }
  // בקשה שנבנתה ביד (שדה שאינו טקסט, פריט ריק) מקבלת 400 ולא קורסת ל-500
  const optStr = (v: unknown) => v === undefined || v === null || typeof v === "string";
  if (
    typeof slug !== "string" ||
    !items.every((i) => i && typeof i === "object" && typeof i.productId === "string") ||
    ![note, buyerPhone, buyerName, shipAddress, shipCity, payMethod, couponCode].every(optStr) ||
    (shipDetails !== undefined && shipDetails !== null && typeof shipDetails !== "object")
  ) {
    return NextResponse.json({ error: "בקשה לא תקינה" }, { status: 400 });
  }
  const name = buyerName?.trim().replace(/\s+/g, " ").slice(0, 40) ?? "";

  const db = supabaseAdmin();

  const { data: store, error: storeErr } = await db
    .from("stores")
    .select("id, display_name, contact_phone, status, activated_at")
    .eq("slug", slug)
    .maybeSingle();

  // המסד לא ענה: לא אומרים לקונה "הדוכן סגור" כשהוא פתוח
  if (storeErr) return NextResponse.json({ error: BUSY }, { status: 503 });
  // חנות שלא הופעלה לא מקבלת הזמנות, גם אם מישהו הגיע ללינק
  if (!store || !store.activated_at || store.status !== "active") {
    return NextResponse.json({ error: "הדוכן סגור כרגע" }, { status: 404 });
  }

  /* אותה שליחה בפעם השנייה (0091). הראשונה כבר נקלטה והתשובה אבדה בדרך:
     מחזירים את אותה הזמנה, לפני בדיקות המלאי והקופון שהיא עצמה כבר שינתה. */
  const sendRef = isUuid(ref) ? ref : null;
  if (sendRef) {
    const { data: seen } = await db.from("order_refs").select("order_number, created_at").eq("ref", sendRef).eq("store_id", store.id).maybeSingle();
    if (seen) {
      const again = seen.order_number ? await sameOrder(db, store, seen.order_number as number) : null;
      if (again) return again;
      // נתפס ולא הושלם (השרת נפל באמצע): אחרי דקה משחררים, כדי שלא ייתקעו
      if (Date.now() - Date.parse(seen.created_at as string) > 60_000) await db.from("order_refs").delete().eq("ref", sendRef);
      else return NextResponse.json({ error: "ההזמנה עוד נשלחת. אפשר לבדוק שוב בעוד כמה שניות" }, { status: 409 });
    }
  }

  /* מצב חופשה (0076): קריאה נפרדת, כדי שדאטהבייס בלי העמודות לא יפיל הזמנות */
  {
    const { data: aw } = await db.from("stores").select("away, away_until").eq("id", store.id).maybeSingle();
    if (isAway(aw as { away?: boolean | null; away_until?: string | null } | null)) {
      return NextResponse.json({ error: `הדוכן בחופשה (${awayLine(aw as { away_until?: string | null })}). אפשר להזמין כשיחזרו` }, { status: 409 });
    }
  }

  // נשמר על ההזמנה עצמה (p_ip_hash) לצורך מעקב, לא לשם הגבלת קצב —
  // אין יותר תקרת הזמנות ליום.
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const ipHash = createHash("sha256").update(`duchan:${ip}`).digest("hex").slice(0, 32);

  // מאמתים מחירים ומלאי מול ה-DB. לעולם לא סומכים על הלקוח.
  const ids = items.map((i) => i.productId);
  type Row = {
    id: string; name: string; price: number; track_stock: boolean; stock: number;
    option_label: string | null; options: string[] | null;
    drop_at?: string | null; is_mystery?: boolean | null; deal?: unknown; option_stock?: unknown;
    in_week?: boolean | null; week_deal?: unknown;
  };
  const readProducts = (cols: string) =>
    db
      .from("products")
      .select(cols)
      .eq("store_id", store.id)
      .in("id", ids)
      .is("deleted_at", null)
      .or("is_visible.is.null,is_visible.eq.true"); // מוצר שהוסתר בחמ"ל לא ניתן להזמנה
  // דרופ ושקית הפתעה (0056). אם הקוד עלה לפני המיגרציה — בלי השדות האלה,
  // ולא הזמנה שנופלת (ראה ההסבר על p_buyer_phone למטה)
  // מבצעים (0064) בשכבה משלהם — עמודה חסרה מורידה רק את המבצע
  // מלאי לכל אפשרות (0065) בשכבה משלו, כמו המבצעים
  // מבצעי השבוע (0089) בשכבה משלהם, מאותה סיבה
  let { data: productRows, error: prodErr } = await readProducts(
    "id, name, price, track_stock, stock, option_label, options, drop_at, is_mystery, deal, option_stock, in_week, week_deal"
  );
  if (missingInDb(prodErr)) {
    console.error("[orders] product select (week) failed, falling back:", prodErr!.message);
    ({ data: productRows, error: prodErr } = await readProducts(
      "id, name, price, track_stock, stock, option_label, options, drop_at, is_mystery, deal, option_stock"
    ));
  }
  const { data: wk } = await db.from("stores").select("week_on").eq("id", store.id).maybeSingle();
  const weekOn = wk?.week_on === true;
  if (missingInDb(prodErr)) {
    console.error("[orders] product select (option_stock) failed, falling back:", prodErr!.message);
    ({ data: productRows, error: prodErr } = await readProducts(
      "id, name, price, track_stock, stock, option_label, options, drop_at, is_mystery, deal"
    ));
  }
  if (missingInDb(prodErr)) {
    console.error("[orders] product select (deal) failed, falling back:", prodErr!.message);
    ({ data: productRows, error: prodErr } = await readProducts(
      "id, name, price, track_stock, stock, option_label, options, drop_at, is_mystery"
    ));
  }
  if (missingInDb(prodErr)) {
    console.error("[orders] product select failed, falling back:", prodErr!.message);
    ({ data: productRows, error: prodErr } = await readProducts("id, name, price, track_stock, stock, option_label, options"));
  }
  // תקלה היא לא "אחד המוצרים כבר לא בדוכן"
  if (prodErr) return NextResponse.json({ error: BUSY }, { status: 503 });
  const products = (productRows ?? []) as unknown as Row[];
  const now = Date.now();

  const byId = new Map((products ?? []).map((p) => [p.id, p]));
  const snapshot: OrderItem[] = [];
  const dealIn: Parameters<typeof applyDeals>[0] = [];

  for (const item of items) {
    const qty = Math.floor(Number(item.qty));
    if (!Number.isFinite(qty) || qty < 1 || qty > 99) {
      return NextResponse.json({ error: "כמות לא תקינה" }, { status: 400 });
    }
    const p = byId.get(item.productId);
    if (!p) {
      return NextResponse.json({ error: "אחד המוצרים כבר לא בדוכן", field: "gone", productId: item.productId }, { status: 409 });
    }
    // דרופ שעוד לא נפתח: השרת הוא השעון הקובע, לא הטלפון של הקונה
    const opensAt = dropTime(p.drop_at);
    if (opensAt !== null && opensAt > now) {
      return NextResponse.json(
        { error: `"${p.name}" עוד לא נפתח להזמנות. ייפתח בעוד ${countdown(opensAt - now)}`, field: "drop", productId: p.id },
        { status: 409 }
      );
    }
    if (p.track_stock && p.stock < qty) {
      return NextResponse.json({ error: p.stock > 0 ? `נשארו רק ${p.stock} מ"${p.name}"` : `"${p.name}" אזל בדיוק עכשיו`, field: "stock", productId: p.id }, { status: 409 });
    }

    // הבחירה של הקונה מאומתת מול הרשימה ב-DB, כמו המחיר. אחרת אפשר לשלוח
    // כל טקסט והוא ייכנס להזמנה ולהודעת הוואטסאפ של הילדה.
    const choices = p.options ?? [];
    let option: string | undefined;
    if (choices.length > 0) {
      if (!item.option || !choices.includes(item.option)) {
        return NextResponse.json(
          { error: `צריך לבחור ${safeOptionLabel(p.option_label)} ל"${p.name}"` },
          { status: 400 }
        );
      }
      option = item.option;
    }

    // המזהה נשמר כדי שתגית "הכי נמכר" תוכל להיגזר מהזמנות אמיתיות.
    // השם לבדו נשבר ברגע שילדה משנה שם מוצר.
    const price = Number(p.price);
    snapshot.push({
      id: p.id, name: p.name, qty, price,
      ...(option ? { option } : {}),
      ...(p.is_mystery ? { mystery: true as const } : {}),
    });
    dealIn.push({ productId: p.id, price, qty, deal: currentDeal(p, weekOn) });
  }
  // מלאי על הסל כולו, לא שורה-שורה: ורוד ×2 וכחול ×2 מאותו מוצר הם 4
  // מהמלאי הכולל, וכל צבע מול המלאי שלו (0065)
  const byProduct = new Map<string, number>();
  const byOption = new Map<string, number>();
  for (const it of snapshot) {
    byProduct.set(it.id!, (byProduct.get(it.id!) ?? 0) + it.qty);
    if (it.option) byOption.set(`${it.id}\u0000${it.option}`, (byOption.get(`${it.id}\u0000${it.option}`) ?? 0) + it.qty);
  }
  for (const [id, want] of byProduct) {
    const p = byId.get(id)!;
    if (p.track_stock && p.stock < want) {
      return NextResponse.json({ error: p.stock > 0 ? `נשארו רק ${p.stock} מ"${p.name}"` : `"${p.name}" אזל בדיוק עכשיו`, field: "stock", productId: p.id }, { status: 409 });
    }
  }
  for (const [key, want] of byOption) {
    const [id, option] = key.split("\u0000");
    const p = byId.get(id)!;
    const left = p.track_stock ? stockOfOption(p.option_stock, option) : null;
    if (left !== null && left < want) {
      return NextResponse.json(
        { error: left === 0 ? `"${p.name}" ב${option} אזל` : `נשארו רק ${left} מ"${p.name}" ב${option}`, field: "stock", productId: id },
        { status: 409 }
      );
    }
  }

  // מבצעים: מחושבים כאן מה-DB, לכל מוצר על הכמות הכוללת שלו בסל (ורוד
  // אחד וכחול אחד = 2). השורה שומרת את הסכום ואת שם המבצע, כדי שההזמנה
  // תיראה אותו דבר גם אם המבצע ישתנה מחר — כמו המחיר (CLAUDE.md §3).
  const dealOut = applyDeals(dealIn);
  dealOut.forEach((d, i) => {
    if (d.saved > 0) snapshot[i] = { ...snapshot[i], deal: d.label!, line: d.line };
  });
  // באגורות שלמות: 10.90 × 3 בנקודה צפה זה 32.699999…
  const subtotal = sumPrices(dealOut.map((d) => d.line));

  // קופון: נבדק מחדש בשרת (קיים, פעיל, בתוקף, לא נוצל, מעל המינימום).
  // השימוש עצמו "נתפס" בתוך place_order, אטומית עם ההזמנה.
  const code = normalizeCode(couponCode);
  let coupon: Coupon | null = null;
  let discount = 0;
  if (code) {
    const data = await findCoupon(db, store.id, code);
    if (!data) {
      return NextResponse.json({ error: "הקוד הזה לא קיים בדוכן. אפשר לבדוק את האיות, או להמשיך בלי קוד", field: "coupon" }, { status: 400 });
    }
    const problem = couponProblem(data as Coupon, subtotal);
    if (problem) return NextResponse.json({ error: problem, field: "coupon" }, { status: 400 });
    coupon = data as Coupon;
    discount = discountFor(coupon, subtotal);
  }
  const total = sumPrices([subtotal, -discount]);
  /* המחיר השתנה בזמן שהסל היה פתוח: אומרים את הסכום החדש ומחכים לאישור */
  if (Array.isArray(seenTotal) && seenTotal.length && !seenTotal.some((t) => Math.abs(Number(t) - total) < 0.005)) {
    return NextResponse.json({ error: `המחיר השתנה בינתיים, ועכשיו זה ₪${formatPrice(total)}. מתאים? שולחים שוב`, field: "price", total }, { status: 409 });
  }

  // השם הוא מה שמאפשר לה לדעת מי הזמינה, ולכן הוא נדרש גם כאן ולא רק
  // בטופס — טופס אפשר לעקוף, את זה לא. הבדיקה יושבת אחרי אימות החנות
  // והמוצרים, כדי שדוכן סגור ימשיך לומר "סגור" ובחירה חסרה תמשיך לומר
  // מה חסר, במקום שהשם יבלע כל הודעה אחרת.
  if (name.length < 2) {
    return NextResponse.json(
      { error: "צריך לכתוב שם, כדי שבעלי הדוכן ידעו מי הזמין" },
      { status: 400 }
    );
  }

  // הטלפון הפך חובה (2026-09): ההזמנה כבר לא עוברת בוואטסאפ, ולכן בלי
  // מספר אין למוכרת שום דרך לחזור לקונה. מאומת בשרת ולא רק בטופס.
  const phone = normalizePhone(buyerPhone ?? "");
  if (!phone) {
    return NextResponse.json(
      { error: "צריך מספר טלפון תקין, כדי שבעלי הדוכן יוכלו לחזור אליכם" },
      { status: 400 }
    );
  }

  /* מה הדוכן באמת מציע. בקשה שנבנתה ביד לא שומרת כתובת מגורים בהזמנה
     לדוכן שלא שולח משלוחים, ולא אמצעי תשלום שהדוכן לא מקבל. קריאה נפרדת:
     אם העמודות חסרות — ההתנהגות הקודמת, לא הזמנה שנופלת. */
  const { data: prefs } = await db
    .from("stores")
    .select("ships, shipping_price, payout_bit, payout_paybox, payout_cash")
    .eq("id", store.id)
    .maybeSingle();
  const accepts = (m: string) =>
    !prefs || (m === "bit" ? !!prefs.payout_bit : m === "paybox" ? !!prefs.payout_paybox : !!prefs.payout_cash);

  // אמצעי תשלום — רק מהרשימה המוכרת ורק מה שהדוכן מקבל; ערך זר לא נכנס.
  const pay = ["bit", "paybox", "cash"].includes(payMethod ?? "") && accepts(payMethod!) ? payMethod! : null;

  /* איסוף עצמי (0082). קריאה נפרדת: מסד בלי העמודות = יש איסוף, כמו תמיד */
  const { data: pick } = await db.from("stores").select("pickup, pickup_note").eq("id", store.id).maybeSingle();
  if (prefs?.ships && pick?.pickup === false && wantsShipping !== true) {
    return NextResponse.json({ error: "בדוכן הזה יש רק משלוח. צריך למלא כתובת" }, { status: 400 });
  }

  // משלוח דורש כתובת מובנית. הכל של הקונה, נראה רק למוכרת.
  const ships = wantsShipping === true && (!prefs || !!prefs.ships);
  /* מחיר המשלוח של הרגע הזה (0078). נשמר על ההזמנה, ונכנס לסכום שהקונה משלמת */
  const shippingFee = ships && Number((prefs as { shipping_price?: number | string | null } | null)?.shipping_price) > 0
    ? Number((prefs as { shipping_price?: number | string | null }).shipping_price)
    : 0;
  const address = shipAddress?.trim().replace(/\s+/g, " ").slice(0, 200) ?? "";
  const city = shipCity?.trim().replace(/\s+/g, " ").slice(0, 40) ?? "";
  const clean = (v: unknown, max: number) =>
    typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "";
  const details = shipDetails
    ? {
        street: clean(shipDetails.street, 80),
        homeType: shipDetails.homeType === "building" ? "building" : "private",
        ...(shipDetails.homeType === "building"
          ? {
              floor: clean(shipDetails.floor, 6),
              apartment: clean(shipDetails.apartment, 6),
              ...(clean(shipDetails.entryCode, 12) ? { entryCode: clean(shipDetails.entryCode, 12) } : {}),
            }
          : {}),
      }
    : null;
  if (ships) {
    if (city.length < 2 || !details || details.street.length < 2) {
      return NextResponse.json(
        { error: "למשלוח צריך עיר ורחוב, כדי שהחבילה תדע לאן להגיע" },
        { status: 400 }
      );
    }
    if (details.homeType === "building" && (!details.floor || !details.apartment)) {
      return NextResponse.json(
        { error: "לבניין צריך גם קומה ומספר דירה" },
        { status: 400 }
      );
    }
  }

  // מספור + כתיבה בטרנזקציה אחת — שתי קונות בו-זמניות מקבלות מספרים שונים.
  //
  // p_buyer_phone נוסף במיגרציה 0020 ו-p_buyer_name ב-0029. אם הקוד עולה
  // לפני שהמיגרציה רצה על הדאטהבייס, ל-place_order אין פרמטר כזה
  // ו-PostgREST מחזיר "function not found" — וזה היה מפיל *כל* הזמנה בכל
  // חנות, בדיוק כמו התקלה עם payout_link. יורדים חתימה-חתימה עד שאחת
  // עוברת: עדיף הזמנה בלי שם הקונה מאשר בלי הזמנה.
  const base = {
    p_store: store.id,
    p_items: snapshot,
    p_total: total,
    p_note: note?.slice(0, 200) || null,
    p_ip_hash: ipHash,
  };
  const v8 = {
    ...base, p_buyer_phone: phone, p_buyer_name: name,
    p_ship_address: ships ? address : null, p_ship_city: ships ? city : null,
    p_pay_method: pay, p_wants_shipping: ships ? true : wantsShipping === undefined ? null : false,
  };
  const v9 = { ...v8, p_ship_details: ships ? details : null };
  // עם קופון אין ירידה לחתימות ישנות: הזמנה מוזלת בלי שהשימוש נספר היא
  // קופון שאפשר לממש בלי סוף. עדיף לומר שזה לא עבד.
  const attempts: Record<string, unknown>[] = coupon
    ? [{ ...v9, p_coupon_id: coupon.id, p_coupon_code: coupon.code, p_discount: discount, p_subtotal: subtotal }]
    : [
        v9,
        v8,
        { ...base, p_buyer_phone: phone, p_buyer_name: name },
        { ...base, p_buyer_phone: phone },
        base,
      ];

  /* תופסים את המזהה לפני הכתיבה: שתי שליחות באותה שנייה, רק אחת נכנסת.
     מסד בלי הטבלה = ההתנהגות הקודמת. */
  let held = false;
  if (sendRef) {
    const { error } = await db.from("order_refs").insert({ ref: sendRef, store_id: store.id });
    if (error?.code === "23505") return NextResponse.json({ error: "ההזמנה עוד נשלחת. אפשר לבדוק שוב בעוד כמה שניות" }, { status: 409 });
    held = !error;
  }
  const release = async () => {
    if (held) await db.from("order_refs").delete().eq("ref", sendRef!);
  };

  let orderNumber: number | null = null;
  let orderErr;
  for (const args of attempts) {
    ({ data: orderNumber, error: orderErr } = await db.rpc("place_order", args));
    if (!orderErr) break;
    console.error(
      `[orders] place_order(${Object.keys(args).length} args) failed, falling back:`,
      orderErr.message
    );
    // רק פונקציה בלי הפרמטר היא סיבה לנסות שוב. תקלה אחרת, וההזמנה אולי כבר נכנסה
    if (!missingInDb(orderErr)) break;
  }
  if (orderErr && /coupon_unavailable/.test(orderErr.message)) {
    await release();
    return NextResponse.json(
      { error: "הקוד נוצל עד הסוף ממש עכשיו. אפשר להזמין בלי הקוד", field: "coupon" },
      { status: 409 }
    );
  }
  if (orderErr || typeof orderNumber !== "number") {
    await release();
    return NextResponse.json({ error: BUSY }, { status: 500 });
  }

  // התראה לטלפון של הדוכן (0061) — אחרי שהקונה כבר קיבל/ה תשובה
  const placed = orderNumber;
  if (held) await db.from("order_refs").update({ order_number: placed }).eq("ref", sendRef!);

  /* מאיפה הגיעה ההזמנה (0074): טיקטוק, אינסטגרם, וואטסאפ... רק הקטגוריה.
     נפרד מ-place_order, כדי שדאטהבייס בלי העמודה לא יפיל הזמנה. */
  {
    const extra: Record<string, unknown> = {};
    if (isSource(source)) extra.source = source;
    if (isGift === true) extra.is_gift = true; // 0076
    if (Object.keys(extra).length) {
      after(async () => {
        const { error } = await db.from("orders").update(extra).eq("store_id", store.id).eq("order_number", placed);
        if (error) console.error("[orders] source/gift:", error.message);
      });
    }
  }
  /* מחיר המשלוח על ההזמנה (0078). נפרד משאר העדכונים, כדי שמסד בלי העמודה
     לא יפיל גם את המקור או המתנה */
  if (ships) {
    const { error } = await db.from("orders").update({ shipping_fee: shippingFee }).eq("store_id", store.id).eq("order_number", placed);
    if (error) console.error("[orders] shipping_fee:", error.message);
  }
  after(() =>
    notifyStoreOrder({
      storeId: store.id,
      orderNumber: placed,
      total: total + shippingFee,
      shipping: shippingFee > 0,
      itemCount: snapshot.reduce((n, i) => n + i.qty, 0),
    })
  );

  const payPhones = await payPhonesOf(db, store.id);

  return NextResponse.json({
    orderNumber,
    phone: store.contact_phone,
    payPhones,
    storeName: store.display_name,
    buyerName: name,
    items: snapshot,
    total,
    shippingFee,
    // המקום לאיסוף נמסר רק אחרי הזמנה, ורק למי שבחר איסוף
    pickupPlace: !ships && pick?.pickup_note ? redactContacts(String(pick.pickup_note)) : null,
    ...(coupon ? { subtotal, discount, couponCode: coupon.code } : {}),
  });
}

/* מספרי ביט/פייבוקס שהדוכן בחר — רק אחרי שההזמנה נקלטה. בדף הפומבי הם לא
   מופיעים (lib/store-public.ts). קריאה נפרדת, כדי שדוכן בלי העמודות האלה
   לא יפיל את ההזמנה. */
async function payPhonesOf(db: SupabaseClient, storeId: string) {
  const { data } = await db.from("stores").select("payout_bit_phone, payout_paybox_phone").eq("id", storeId).maybeSingle();
  const one = (v: unknown) => {
    const d = typeof v === "string" ? v.replace(/\D/g, "") : "";
    return /^05\d{8}$/.test(d) ? d : null;
  };
  return { bit: one(data?.payout_bit_phone), paybox: one(data?.payout_paybox_phone) };
}

/** ההזמנה שכבר נקלטה, באותו מבנה של תשובה רגילה */
async function sameOrder(db: SupabaseClient, store: { id: string; display_name: string; contact_phone: string | null }, orderNumber: number) {
  const { data: o } = await db.from("orders").select("*").eq("store_id", store.id).eq("order_number", orderNumber).maybeSingle();
  if (!o) return null;
  const { data: pick } = await db.from("stores").select("pickup_note").eq("id", store.id).maybeSingle();
  return NextResponse.json({
    orderNumber,
    phone: store.contact_phone,
    payPhones: await payPhonesOf(db, store.id),
    storeName: store.display_name,
    buyerName: o.buyer_name,
    items: o.items,
    total: Number(o.total),
    shippingFee: Number(o.shipping_fee ?? 0),
    pickupPlace: !o.wants_shipping && pick?.pickup_note ? redactContacts(String(pick.pickup_note)) : null,
    ...(o.coupon_code ? { subtotal: Number(o.subtotal), discount: Number(o.discount), couponCode: o.coupon_code } : {}),
  });
}
